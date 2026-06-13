"use client";

import { useState } from "react";

export type ChatTurn = { role: "user" | "system"; text: string };

type Props = {
  history: ChatTurn[];
  onEdit: (instruction: string) => void;
  busy: boolean;
  disabled: boolean;
};

const QUICK_EDITS = [
  "Make it rotate faster",
  "Add a blue rim light",
  "Slow the animation",
  "Make the colors warmer",
];

/** The edit loop: send (current code + instruction) back to Claude and re-render. */
export default function ChatEdit({ history, onEdit, busy, disabled }: Props) {
  const [text, setText] = useState("");

  function submit() {
    const t = text.trim();
    if (t && !busy && !disabled) {
      onEdit(t);
      setText("");
    }
  }

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex-1 space-y-2 overflow-auto rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-sm">
        {history.length === 0 ? (
          <p className="text-zinc-500">
            {disabled
              ? "Generate a scene first, then ask for edits here."
              : "Ask for tweaks — “make it rotate”, “add a blue rim light”, “slow the animation”."}
          </p>
        ) : (
          history.map((turn, i) => (
            <div
              key={i}
              className={
                turn.role === "user" ? "text-zinc-200" : "text-zinc-500 italic"
              }
            >
              <span className="mr-1 text-xs uppercase text-zinc-600">
                {turn.role === "user" ? "you" : "•"}
              </span>
              {turn.text}
            </div>
          ))
        )}
      </div>

      {!disabled && (
        <div className="flex flex-wrap gap-2">
          {QUICK_EDITS.map((q) => (
            <button
              key={q}
              onClick={() => !busy && onEdit(q)}
              disabled={busy}
              className="rounded-full border border-zinc-700 px-3 py-1 text-xs text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 disabled:opacity-40"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          disabled={disabled || busy}
          placeholder="Describe an edit…"
          className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-zinc-500 disabled:opacity-40"
        />
        <button
          onClick={submit}
          disabled={disabled || busy || !text.trim()}
          className="rounded-lg bg-zinc-700 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-600 disabled:opacity-40"
        >
          {busy ? "…" : "Send"}
        </button>
      </div>
    </div>
  );
}
