"use client";

import { useState } from "react";
import { Check, Users } from "lucide-react";
import { normalizeTravelerCount } from "@/lib/demo-intake";

export function TravelerCount({ onConfirm }: { onConfirm: (value: string) => void }) {
  const [selection, setSelection] = useState("1");
  const [custom, setCustom] = useState("");
  const normalized = normalizeTravelerCount(selection === "other" ? custom : selection);

  return <form className="traveler-picker" onSubmit={(event) => {
    event.preventDefault();
    if (normalized) onConfirm(normalized);
  }}>
    <label htmlFor="traveler-count"><Users size={16} /> Number of travelers</label>
    <select id="traveler-count" value={selection} onChange={(event) => setSelection(event.target.value)} aria-describedby="traveler-help">
      {Array.from({ length: 20 }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count === 1 ? "1 — Solo trip" : `${count} travelers`}</option>)}
      <option value="other">Other number…</option>
    </select>
    {selection === "other" && <label className="custom-travelers" htmlFor="custom-travelers">Enter your group size<input id="custom-travelers" type="number" min="1" step="1" required value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="e.g. 25" /></label>}
    <p className="micro-copy" id="traveler-help">Count yourself too. Scroll to choose a number, or select “Other number” for any larger group.</p>
    <button className="timing-confirm" type="submit" disabled={!normalized}>Continue{normalized ? ` · ${normalized}` : ""} <Check size={15} /></button>
    <button className="subtle-button undecided-travelers" type="button" onClick={() => onConfirm("Group — count undecided")}>Group size not decided yet</button>
  </form>;
}
