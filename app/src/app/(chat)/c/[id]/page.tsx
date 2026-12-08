import { Suspense } from "react";
import { Conversation } from "./conversation";

// The chat reads the conversation id from the URL, which a prerender does not
// have, so the whole view streams in behind a boundary.
export default function ConversationPage() {
  return (
    <Suspense fallback={null}>
      <Conversation />
    </Suspense>
  );
}
