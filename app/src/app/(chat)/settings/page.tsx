"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { Separator } from "@/components/ui/separator";
import {
  deleteSkill,
  forget,
  getSystemPrompt,
  listMemories,
  listSkills,
  saveSkill,
  setSystemPrompt,
  type Skill,
} from "@/lib/memory";
import { SKILL_LIBRARY } from "@/lib/skill-library";

const button =
  "rounded-full border border-black/15 px-4 py-2 text-sm font-medium text-black transition-colors hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:text-zinc-50 dark:hover:bg-white/10";
const primary =
  "rounded-full bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-black dark:hover:bg-white";
const field =
  "w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-black outline-none placeholder:text-zinc-400 focus:border-black/30 dark:border-white/15 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-white/35";
const heading = "text-sm font-semibold text-black dark:text-zinc-50";
const muted = "text-sm text-zinc-500 dark:text-zinc-400";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold text-black dark:text-zinc-50">{title}</h2>
        <p className={`mt-0.5 ${muted}`}>{description}</p>
      </div>
      {children}
    </section>
  );
}

function SystemPrompt() {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["system-prompt"], queryFn: getSystemPrompt });
  const [draft, setDraft] = useState<string | null>(null);

  // Null draft means untouched, so a slow load cannot overwrite what is being
  // typed and Save stays off until there is a change to save. Saving clears it.
  const value = draft ?? data ?? "";

  const save = useMutation({
    mutationFn: () => setSystemPrompt(value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-prompt"] });
      setDraft(null);
    },
  });

  return (
    <Section
      title="Custom instructions"
      description="Added to the assistant's own instructions in every conversation."
    >
      <textarea
        rows={6}
        value={value}
        maxLength={4000}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Answer in British English. Never apologise. Show the code before explaining it."
        className={`${field} resize-y leading-6`}
      />
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={primary}
          disabled={save.isPending || draft === null}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : "Save"}
        </button>
        {draft !== null && (
          <button type="button" className={muted} onClick={() => setDraft(null)}>
            Discard
          </button>
        )}
        {save.error && (
          <p className="text-sm text-red-600 dark:text-red-400">
            {(save.error as Error).message}
          </p>
        )}
      </div>
    </Section>
  );
}

function Memories() {
  const queryClient = useQueryClient();
  const { data: memories, isPending } = useQuery({
    queryKey: ["memories"],
    queryFn: listMemories,
  });

  const remove = useMutation({
    mutationFn: forget,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["memories"] }),
  });

  return (
    <Section
      title="Memory"
      description="What the assistant has picked up about you. Delete anything that is wrong or that you would rather it forgot."
    >
      {isPending ? null : memories?.length ? (
        <ul className="flex flex-col gap-2">
          {memories.map((memory) => (
            <li
              key={memory.id}
              className="flex items-start gap-3 rounded-xl border border-black/10 px-3.5 py-2.5 dark:border-white/15"
            >
              <span className="flex-1 text-sm text-black dark:text-zinc-50">
                {memory.fact}
              </span>
              <span className={`shrink-0 text-xs ${muted}`}>
                {new Date(memory.created_at).toLocaleDateString()}
              </span>
              <button
                type="button"
                aria-label={`Forget: ${memory.fact}`}
                onClick={() => remove.mutate(memory.id)}
                className="shrink-0 text-zinc-400 transition-colors hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={muted}>
          Nothing yet. The assistant adds to this as you talk to it.
        </p>
      )}
    </Section>
  );
}

const BLANK = { name: "", description: "", instructions: "" };

function SkillForm({
  initial,
  onDone,
}: {
  initial: Partial<Skill>;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ ...BLANK, ...initial });

  const save = useMutation({
    mutationFn: () =>
      saveSkill({
        id: initial.id,
        name: form.name.trim(),
        description: form.description.trim(),
        instructions: form.instructions.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["skills"] });
      onDone();
    },
  });

  const ready = form.name.trim() && form.description.trim() && form.instructions.trim();

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-black/10 p-4 dark:border-white/15">
      <label className="flex flex-col gap-1.5">
        <span className={heading}>Name</span>
        <input
          className={field}
          value={form.name}
          maxLength={60}
          placeholder="Code review"
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className={heading}>When to use it</span>
        <input
          className={field}
          value={form.description}
          maxLength={200}
          placeholder="Reviewing a diff for bugs and risk."
          onChange={(event) => setForm({ ...form, description: event.target.value })}
        />
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          This is what the assistant reads to decide the skill applies, so write
          it as the kind of request rather than as a feature.
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className={heading}>Instructions</span>
        <textarea
          rows={8}
          className={`${field} resize-y leading-6`}
          value={form.instructions}
          maxLength={8000}
          placeholder="Paste a skill you already have, or write the instructions here."
          onChange={(event) => setForm({ ...form, instructions: event.target.value })}
        />
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className={primary}
          disabled={!ready || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? "Saving…" : initial.id ? "Save changes" : "Add skill"}
        </button>
        <button type="button" className={button} onClick={onDone}>
          Cancel
        </button>
        {save.error && (
          <p className="text-sm text-red-600 dark:text-red-400">
            {(save.error as Error).message}
          </p>
        )}
      </div>
    </div>
  );
}

function Skills() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<Skill> | null>(null);
  const { data: skills, isPending } = useQuery({
    queryKey: ["skills"],
    queryFn: listSkills,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["skills"] });
  const remove = useMutation({ mutationFn: deleteSkill, onSuccess: refresh });
  const add = useMutation({ mutationFn: saveSkill, onSuccess: refresh });

  const owned = new Set(skills?.map((skill) => skill.name));
  const available = SKILL_LIBRARY.filter((skill) => !owned.has(skill.name));

  return (
    <Section
      title="Skills"
      description="Instructions the assistant follows when a task calls for them. Type / in the composer to pick one, or leave it to choose."
    >
      {isPending ? null : skills?.length ? (
        <ul className="flex flex-col gap-2">
          {skills.map((skill) => (
            <li
              key={skill.id}
              className="flex items-start gap-3 rounded-xl border border-black/10 px-3.5 py-2.5 dark:border-white/15"
            >
              <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-zinc-400" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium text-black dark:text-zinc-50">
                  {skill.name}
                </span>
                <span className={muted}>{skill.description}</span>
              </span>
              <button
                type="button"
                aria-label={`Edit ${skill.name}`}
                onClick={() => setEditing(skill)}
                className="shrink-0 text-zinc-400 transition-colors hover:text-black dark:hover:text-zinc-50"
              >
                <Pencil aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${skill.name}`}
                onClick={() => remove.mutate(skill.id)}
                className="shrink-0 text-zinc-400 transition-colors hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={muted}>No skills yet. Add one below, or start from the library.</p>
      )}

      {editing ? (
        <SkillForm initial={editing} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className={`${button} w-fit`} onClick={() => setEditing({})}>
          <span className="flex items-center gap-2">
            <Plus aria-hidden className="size-4" />
            New skill
          </span>
        </button>
      )}

      {available.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          <h3 className={heading}>From the library</h3>
          <ul className="flex flex-col gap-2">
            {available.map((skill) => (
              <li
                key={skill.name}
                className="flex items-center gap-3 rounded-xl border border-dashed border-black/15 px-3.5 py-2.5 dark:border-white/20"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium text-black dark:text-zinc-50">
                    {skill.name}
                  </span>
                  <span className={muted}>{skill.description}</span>
                </span>
                <button
                  type="button"
                  className={`${button} shrink-0`}
                  disabled={add.isPending}
                  onClick={() => add.mutate(skill)}
                >
                  Add
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

export default function SettingsPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-10">
        <h1 className="text-2xl font-semibold text-black dark:text-zinc-50">
          Settings
        </h1>
        <SystemPrompt />
        <Separator />
        <Memories />
        <Separator />
        <Skills />
      </div>
    </div>
  );
}
