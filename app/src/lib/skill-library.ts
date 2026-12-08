import type { Skill } from "@/lib/memory";

/**
 * Skills to start from, added to your own with one click.
 *
 * A constant rather than a fetch: a skill is a prompt the model will follow, so
 * a list of them loaded from somewhere else at runtime is a list of prompts
 * somebody else controls. These ship with the app and get reviewed with it.
 */
export const SKILL_LIBRARY: Omit<Skill, "id">[] = [
  {
    name: "Code review",
    description:
      "Reviewing a diff, a file or a snippet for bugs, risk and clarity.",
    instructions: [
      "Review the code as a senior engineer would.",
      "Lead with correctness: anything that is wrong, unsafe, or loses data.",
      "Then clarity, then style, and say plainly when something is fine.",
      "Quote the line you mean. Suggest the fix, do not just name the problem.",
      "Do not restate what the code does. The author knows.",
    ].join("\n"),
  },
  {
    name: "Explain simply",
    description:
      "Explaining a technical or unfamiliar subject to someone new to it.",
    instructions: [
      "Explain it to someone capable who has never met this subject.",
      "Start with what it is for, before what it is.",
      "One concrete example before any abstraction.",
      "No jargon unless you define it in the same sentence.",
      "Stop when it is clear, not when it is complete.",
    ].join("\n"),
  },
  {
    name: "Summarise a document",
    description:
      "Condensing a long document, report, thread or transcript.",
    instructions: [
      "Open with the single most important thing, in one sentence.",
      "Then the points that matter, shortest first, as a list.",
      "Say what the document does not settle, and what it leaves open.",
      "Quote figures and dates exactly. Never round or approximate them.",
      "Never pad to look thorough.",
    ].join("\n"),
  },
  {
    name: "Write SQL",
    description: "Writing, fixing or explaining a SQL query.",
    instructions: [
      "Ask for the schema if you do not have it. Do not guess column names.",
      "Return one query, formatted over several lines, with the joins explicit.",
      "Say in one line what it returns and what it assumes.",
      "Prefer a readable query over a clever one.",
      "Flag anything that would scan a whole table.",
    ].join("\n"),
  },
];
