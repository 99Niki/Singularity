"use client";

import { useState } from "react";
import { Check, Users } from "lucide-react";
import { normalizeTravelerCount } from "@/lib/intake";

export function TravelerCount({ value, onConfirm }: { value?: string; onConfirm: (value: string) => void }) {
  const existingCount = value?.match(/^(\d+) travelers$/)?.[1];
  const [mode, setMode] = useState<"solo" | "group" | null>(value === "Solo trip" ? "solo" : value ? "group" : null);
  const [selection, setSelection] = useState(existingCount && Number(existingCount) <= 20 ? existingCount : existingCount ? "other" : "2");
  const [custom, setCustom] = useState(existingCount ?? "");
  const normalized = normalizeTravelerCount(selection === "other" ? custom : selection);
  const validGroup = normalized && normalized !== "Solo trip";

  return <form className="traveler-picker" onSubmit={(event) => {
    event.preventDefault();
    if (mode === "solo") onConfirm("Solo trip");
    else if (validGroup) onConfirm(normalized);
  }}>
    <div className="timing-modes" aria-label="Travel party">
      <button type="button" aria-pressed={mode === "solo"} onClick={() => setMode("solo")}>Solo trip</button>
      <button type="button" aria-pressed={mode === "group"} onClick={() => setMode("group")}><Users size={15} /> Group trip</button>
    </div>
    {mode === "group" && <>
    <label htmlFor="traveler-count">How many people are coming, including you?</label>
    <select id="traveler-count" value={selection} onChange={(event) => setSelection(event.target.value)} aria-describedby="traveler-help">
      {Array.from({ length: 19 }, (_, index) => index + 2).map((count) => <option key={count} value={count}>{count} travelers</option>)}
      <option value="other">Other number…</option>
    </select>
    {selection === "other" && <label className="custom-travelers" htmlFor="custom-travelers">Enter your group size<input id="custom-travelers" type="number" min="2" step="1" required value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="e.g. 25" /></label>}
    <p className="micro-copy" id="traveler-help">Count yourself too. Scroll to choose a number, or select “Other number” for any larger group.</p>
    <button className="subtle-button undecided-travelers" type="button" onClick={() => onConfirm("Group — count undecided")}>Group size not decided yet</button>
    </>}
    <button className="timing-confirm" type="submit" disabled={!mode || (mode === "group" && !validGroup)}>Continue{mode === "solo" ? " · Solo trip" : mode === "group" && validGroup ? ` · ${normalized}` : ""} <Check size={15} /></button>
  </form>;
}
