"use client";

import { useState, type RefObject } from "react";
import { Check, Users } from "lucide-react";
import { normalizeTravelerCount } from "@/lib/intake";

export function TravelerCount({ value, headingRef, onConfirm }: {
  value?: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onConfirm: (value: string) => void;
}) {
  const existingCount = value?.match(/^(\d+) travelers$/)?.[1];
  const [step, setStep] = useState<"party" | "count">("party");
  const [selection, setSelection] = useState(existingCount && Number(existingCount) <= 20 ? existingCount : existingCount ? "other" : "2");
  const [custom, setCustom] = useState(existingCount ?? "");
  const normalized = normalizeTravelerCount(selection === "other" ? custom : selection);
  const validGroup = normalized && normalized !== "Solo trip";

  function changeStep(next: "party" | "count") {
    setStep(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  return <div className="traveler-picker">
    <h2 ref={headingRef} tabIndex={-1}>{step === "party" ? "Is this a solo trip or a group trip?" : "How many people are coming?"}</h2>
    {step === "party" ? <div className="answer-choices" aria-label="Travel party">
      <button type="button" onClick={() => onConfirm("Solo trip")}>Solo trip</button>
      <button type="button" onClick={() => changeStep("count")}><Users size={15} /> Group trip</button>
    </div> : <form onSubmit={(event) => {
    event.preventDefault();
    if (validGroup) onConfirm(normalized);
  }}>
    <button className="subtle-button" type="button" onClick={() => changeStep("party")}>← Back to solo or group</button>
    <label htmlFor="traveler-count">Total travelers, including you</label>
    <select id="traveler-count" value={selection} onChange={(event) => setSelection(event.target.value)} aria-describedby="traveler-help">
      {Array.from({ length: 19 }, (_, index) => index + 2).map((count) => <option key={count} value={count}>{count} travelers</option>)}
      <option value="other">Other number…</option>
    </select>
    {selection === "other" && <label className="custom-travelers" htmlFor="custom-travelers">Enter your group size<input id="custom-travelers" type="number" min="2" step="1" required value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="e.g. 25" /></label>}
    <p className="micro-copy" id="traveler-help">Count yourself too. Scroll to choose a number, or select “Other number” for any larger group.</p>
    <button className="subtle-button undecided-travelers" type="button" onClick={() => onConfirm("Group — count undecided")}>Group size not decided yet</button>
    <button className="timing-confirm" type="submit" disabled={!validGroup}>Continue{validGroup ? ` · ${normalized}` : ""} <Check size={15} /></button>
    </form>}
  </div>;
}
