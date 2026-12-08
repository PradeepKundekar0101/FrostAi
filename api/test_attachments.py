"""The parts that branch: key ownership, and what each file type becomes."""

import base64
import io

import pytest

from attachments import (
    MAX_TEXT_CHARS,
    blocks_for,
    key_for,
    owned_by,
    safe_name,
)

USER = "11111111-1111-1111-1111-111111111111"


def test_key_carries_its_owner():
    key = key_for(USER, "notes.txt")
    assert owned_by(key, USER)
    assert not owned_by(key, "22222222-2222-2222-2222-222222222222")


def test_another_users_prefix_is_not_owned():
    # The check is what stands in for a database lookup, so a near miss must
    # not pass: a user id that merely starts the same is a different user.
    assert not owned_by(f"u/{USER}extra/x/f.txt", USER)
    assert not owned_by("u/../x/f.txt", USER)


@pytest.mark.parametrize(
    "raw, expected",
    [
        ("../../etc/passwd", "passwd"),
        ("a b;c.txt", "a_b_c.txt"),
        ("", "file"),
        ("/", "file"),
    ],
)
def test_safe_name_cannot_escape_its_prefix(raw, expected):
    assert safe_name(raw) == expected


def test_image_becomes_a_base64_image_block():
    blocks = blocks_for("cat.png", "image/png", b"\x89PNG\r\n")
    assert blocks[0]["type"] == "image"
    assert blocks[0]["source"]["media_type"] == "image/png"
    assert base64.standard_b64decode(blocks[0]["source"]["data"]) == b"\x89PNG\r\n"


def test_pdf_becomes_a_document_block():
    blocks = blocks_for("report.pdf", "application/pdf", b"%PDF-1.7")
    assert blocks[0]["type"] == "document"
    assert blocks[0]["title"] == "report.pdf"


@pytest.mark.parametrize("mime", ["audio/mpeg", "video/mp4"])
def test_audio_and_video_say_they_cannot_be_read(mime):
    text = blocks_for("clip", mime, b"\x00\x01")[0]["text"]
    assert "cannot read" in text
    assert "clip" in text


def test_text_is_wrapped_with_its_filename():
    blocks = blocks_for("app.log", "text/plain", b"boot ok\nwarn: disk")
    assert blocks[0]["text"] == '<file name="app.log">\nboot ok\nwarn: disk\n</file>'


def test_unlabelled_text_still_goes_in_as_text():
    # Browsers hand over octet-stream for plenty of readable files.
    blocks = blocks_for("notes", "application/octet-stream", b"hello")
    assert "hello" in blocks[0]["text"]


def test_bytes_that_are_not_text_are_described_instead():
    blocks = blocks_for("x.bin", "application/octet-stream", b"\xff\xfe\x00\x01")
    assert "cannot read" in blocks[0]["text"] or "not a format" in blocks[0]["text"]


def test_long_text_is_truncated_and_says_so():
    blocks = blocks_for("big.log", "text/plain", b"x" * (MAX_TEXT_CHARS + 500))
    assert "[truncated]" in blocks[0]["text"]
    assert len(blocks[0]["text"]) < MAX_TEXT_CHARS + 200


def test_spreadsheet_is_converted_to_csv():
    from openpyxl import Workbook

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Q1"
    sheet.append(["region", "revenue"])
    sheet.append(["north", 120])
    buffer = io.BytesIO()
    workbook.save(buffer)

    text = blocks_for(
        "sales.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer.getvalue(),
    )[0]["text"]
    assert "# sheet: Q1" in text
    assert "region,revenue" in text
    assert "north,120" in text


def test_a_broken_spreadsheet_does_not_raise():
    blocks = blocks_for(
        "broken.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        b"not a zip",
    )
    assert "could not be read" in blocks[0]["text"]
