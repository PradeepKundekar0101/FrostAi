"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/brand";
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
  "flex h-10 items-center rounded-control border border-line-warm bg-surface px-4 text-[14px] font-medium text-ink transition-colors hover:bg-surface-container disabled:opacity-50";
const primary = "btn-ink flex h-10 items-center rounded-control px-4 text-[14px] font-medium";
const field =
  "w-full rounded-control border border-line-warm bg-surface px-4 py-3 text-[15px] text-ink outline-none placeholder:text-faint focus:border-faint";
const heading = "text-[14px] font-medium text-ink";
const muted = "text-[14px] text-subtle";
// One row in a list of memories or skills.
const row = "flex items-start gap-3 rounded-chip border border-line bg-surface px-4 py-3";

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
    <section className="flex flex-col gap-4 rounded-card border border-line bg-surface-dim p-6 md:p-8">
      <div>
        <h2 className="text-[22px] tracking-[-0.02em] text-ink">{title}</h2>
        <p className="mt-1.5 max-w-[560px] text-[15px] leading-[1.6] text-body">{description}</p>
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
          <p className="text-[14px] text-red-600 dark:text-red-400">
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
              className={row}
            >
              <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-sky" />
              <span className="flex-1 text-[14.5px] text-ink">
                {memory.fact}
              </span>
              <span className="mt-0.5 shrink-0 text-[12.5px] text-faint">
                {new Date(memory.created_at).toLocaleDateString()}
              </span>
              <button
                type="button"
                aria-label={`Forget: ${memory.fact}`}
                onClick={() => remove.mutate(memory.id)}
                className="shrink-0 text-faint transition-colors hover:text-red-600 dark:hover:text-red-400"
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
    <div className="flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5">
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
        <span className="text-[12.5px] text-subtle">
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
          <p className="text-[14px] text-red-600 dark:text-red-400">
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
              className={row}
            >
              <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-grass" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14.5px] font-medium text-ink">
                  {skill.name}
                </span>
                <span className={muted}>{skill.description}</span>
              </span>
              <button
                type="button"
                aria-label={`Edit ${skill.name}`}
                onClick={() => setEditing(skill)}
                className="shrink-0 text-faint transition-colors hover:text-ink"
              >
                <Pencil aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${skill.name}`}
                onClick={() => remove.mutate(skill.id)}
                className="shrink-0 text-faint transition-colors hover:text-red-600 dark:hover:text-red-400"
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
                className="flex items-center gap-3 rounded-chip border border-dashed border-line-warm px-4 py-3"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[14.5px] font-medium text-ink">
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-12">
        <div className="mb-6 flex flex-col gap-4">
          <Badge>Settings</Badge>
          <h1 className="text-[36px] leading-[1.1] font-normal tracking-[-0.03em] text-ink md:text-[44px]">
            Make it yours
          </h1>
        </div>
        <SystemPrompt />
        <Memories />
        <Skills />
      </div>
    </div>
  );
}
