"""Uploaded files: where their bytes live, and how Claude is shown them.

The bucket is reached through boto3's standard environment variables, so the
only difference between local MinIO and production S3 is S3_ENDPOINT_URL and
where the credentials come from.
"""

import base64
import csv
import io
import os
import re
import uuid
from functools import lru_cache
from typing import Any

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

BUCKET = os.environ.get("S3_BUCKET", "")
ENDPOINT_URL = os.environ.get("S3_ENDPOINT_URL") or None

# Anthropic rejects a request body over 32 MB, so a larger file could never be
# shown to the model anyway.
MAX_UPLOAD_BYTES = 32 * 1024 * 1024
# Everything attached to one request, together.
MAX_REQUEST_BYTES = 48 * 1024 * 1024
# Text is cheap to send but not free; past this a log is excerpted.
MAX_TEXT_CHARS = 200_000
MAX_SHEET_ROWS = 2_000

# The four Anthropic accepts as images.
IMAGE_TYPES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
SHEET_TYPES = {
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
}


@lru_cache
def client():
    return boto3.client(
        "s3",
        endpoint_url=ENDPOINT_URL,
        region_name=os.environ.get("S3_REGION", "us-east-1"),
        # MinIO only implements the current signature version.
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )


_bucket_ready = False


def ensure_bucket() -> None:
    """Create the bucket on first use, local only.

    S3_ENDPOINT_URL is only set when pointing at something like MinIO on this
    machine. A production bucket belongs to whoever owns the infrastructure,
    and those credentials should not be able to create one.
    """
    global _bucket_ready
    if _bucket_ready or not ENDPOINT_URL:
        return
    try:
        client().head_bucket(Bucket=BUCKET)
    except ClientError:
        client().create_bucket(Bucket=BUCKET)
    _bucket_ready = True


def safe_name(filename: str) -> str:
    """A filename that cannot climb out of its prefix or blow up a key."""
    name = re.sub(r"[^A-Za-z0-9._-]", "_", filename.strip().split("/")[-1])
    return (name or "file")[:120]


def key_for(user_id: str, filename: str) -> str:
    # The key carries its owner, so a request can be authorized against the
    # caller's token alone, with no database lookup.
    return f"u/{user_id}/{uuid.uuid4()}/{safe_name(filename)}"


def owned_by(key: str, user_id: str) -> bool:
    return key.startswith(f"u/{user_id}/")


def presign_upload(user_id: str, filename: str, content_type: str) -> dict[str, Any]:
    """A short-lived form the browser can POST its file to directly.

    A presigned POST rather than a PUT because only POST can carry a
    content-length condition, and an upload the server never sees is an upload
    the server cannot size-check afterwards.
    """
    ensure_bucket()
    key = key_for(user_id, filename)
    post = client().generate_presigned_post(
        Bucket=BUCKET,
        Key=key,
        Fields={"Content-Type": content_type},
        Conditions=[
            {"Content-Type": content_type},
            ["content-length-range", 1, MAX_UPLOAD_BYTES],
        ],
        ExpiresIn=600,
    )
    return {"key": key, "url": post["url"], "fields": post["fields"]}


def presign_download(key: str) -> str:
    return client().generate_presigned_url(
        "get_object", Params={"Bucket": BUCKET, "Key": key}, ExpiresIn=3600
    )


def fetch(key: str) -> bytes:
    return client().get_object(Bucket=BUCKET, Key=key)["Body"].read()


def _excerpt(text: str) -> str:
    if len(text) <= MAX_TEXT_CHARS:
        return text
    return text[:MAX_TEXT_CHARS] + "\n\n[truncated]"


def _sheet_to_csv(data: bytes) -> str:
    """Spreadsheets as CSV, because no model reads xlsx directly."""
    from openpyxl import load_workbook

    workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    out = io.StringIO()
    writer = csv.writer(out)
    for sheet in workbook.worksheets:
        out.write(f"# sheet: {sheet.title}\n")
        for row_number, row in enumerate(sheet.iter_rows(values_only=True)):
            if row_number >= MAX_SHEET_ROWS:
                out.write("# [more rows truncated]\n")
                break
            writer.writerow(["" if cell is None else cell for cell in row])
        out.write("\n")
    workbook.close()
    return out.getvalue()


def _pdf_to_text(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    return "\n\n".join(page.extract_text() or "" for page in reader.pages)


def text_for_index(name: str, mime: str, data: bytes) -> str | None:
    """The plain text of a file, or None when there is nothing to search.

    Separate from blocks_for because the model and the index want different
    things from the same bytes: Claude reads a PDF natively, while the index
    needs characters it can chunk and embed. A scanned PDF yields nothing here
    and is simply not searchable until something transcribes it.
    """
    if mime in IMAGE_TYPES or mime.startswith(("audio/", "video/")):
        return None

    try:
        if mime == "application/pdf":
            return _pdf_to_text(data)
        if mime in SHEET_TYPES:
            return _sheet_to_csv(data)
        return data.decode("utf-8")
    except Exception:
        # A file the model cannot read is not an error worth failing an upload
        # over; it just does not end up in the index.
        return None


def blocks_for(name: str, mime: str, data: bytes) -> list[dict[str, Any]]:
    """The content blocks that show one uploaded file to the model.

    Anything the model cannot read still gets a block saying it exists, so it
    can tell the user that rather than ignore a file they just attached.
    """
    if mime in IMAGE_TYPES:
        return [
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": mime,
                    "data": base64.standard_b64encode(data).decode(),
                },
            }
        ]

    if mime == "application/pdf":
        return [
            {
                "type": "document",
                "source": {
                    "type": "base64",
                    "media_type": "application/pdf",
                    "data": base64.standard_b64encode(data).decode(),
                },
                "title": name,
            }
        ]

    if mime.startswith(("audio/", "video/")):
        kind = "Audio" if mime.startswith("audio/") else "Video"
        return [
            {
                "type": "text",
                "text": (
                    f'[The user attached "{name}" ({mime}). {kind} is stored but '
                    f"this model cannot read it, so say so if they ask about its "
                    f"contents.]"
                ),
            }
        ]

    if mime in SHEET_TYPES:
        try:
            return [
                {"type": "text", "text": f"<file name=\"{name}\">\n{_excerpt(_sheet_to_csv(data))}\n</file>"}
            ]
        except Exception:
            return [
                {
                    "type": "text",
                    "text": f'[The user attached "{name}", which could not be read as a spreadsheet.]',
                }
            ]

    # Anything else is worth a try as text: logs, CSV, JSON, source code and
    # the many types a browser labels with something unhelpful.
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return [
            {
                "type": "text",
                "text": f'[The user attached "{name}" ({mime}), which is not a format this model can read.]',
            }
        ]
    return [{"type": "text", "text": f'<file name="{name}">\n{_excerpt(text)}\n</file>'}]
