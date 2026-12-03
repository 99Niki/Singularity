"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Compass, Plus, Send, Sparkles } from "lucide-react";
import { parseTripRequest, questions, type Preferences } from "@/lib/intake";
import { TripTiming } from "./trip-timing";
import { TravelerCount } from "./traveler-count";
import { LiveGeneration, type ReadyDraft } from "./live-generation";
import { LivePlanEditor } from "./live-plan";

const destinations = [
  { name: "New York", caption: "Big city. Little discoveries.", image: "photo-1518391846015-55a9cc003b25", className: "new-york" },
  { name: "San Francisco", caption: "Take the scenic route.", image: "photo-1501594907352-04cda38ebc29", className: "san-francisco" },
  { name: "Los Angeles", caption: "A little sunshine goes a long way.", image: "photo-1534190760961-74e8c1c5c3da", className: "los-angeles" },
];

export function TripWorkspace() {
  const [request, setRequest] = useState("");
  const [answer, setAnswer] = useState("");
  const [preferences, setPreferences] = useState<Preferences>({});
  const [started, setStarted] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [draft, setDraft] = useState<ReadyDraft | null>(null);
  const [activePlan, setActivePlan] = useState<ReadyDraft | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const questionRef = useRef<HTMLHeadingElement>(null);
  const history = questions.filter((item) => preferences[item.key]);
  const question = editingKey ? questions.find((item) => item.key === editingKey) : questions.find((item) => !preferences[item.key]);
  const complete = started && !question;
  const isTimingQuestion = question?.key === "length" || question?.key === "dates";
  const onReady = useCallback((next: ReadyDraft) => setDraft(next), []);

  function start(text: string) {
    if (!text.trim()) return;
    setRequest(text.trim());
    setPreferences(parseTripRequest(text));
    setStarted(true);
    setEditingKey(null);
    setAnswer("");
    setDraft(null); setActivePlan(null);
    requestAnimationFrame(() => { panelRef.current?.focus(); panelRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }); });
  }

  function respond(value: string) {
    if (!question || !value.trim()) return;
    const normalized = value.trim();
    savePreferences({ [question.key]: normalized });
  }

  function savePreferences(update: Preferences) {
    setPreferences((current) => {
      const next = { ...current, ...update };
      if ("dates" in update && !update.startDate) {
        delete next.startDate;
        delete next.endDate;
      }
      return next;
    });
    setEditingKey(null);
    setDraft(null);
    setAnswer("");
    requestAnimationFrame(() => questionRef.current?.focus());
  }

  function editAnswer(key: string) {
    setEditingKey(key);
    setAnswer(preferences[key] ?? "");
    requestAnimationFrame(() => {
      questionRef.current?.focus();
      questionRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }

  function reset() {
    if (started && !window.confirm("Start a new trip? This will clear the conversation and any itinerary edits.")) return;
    setStarted(false); setEditing(false); setEditingKey(null); setRequest(""); setPreferences({}); setAnswer(""); setShowHistory(false); setDraft(null); setActivePlan(null);
  }

  return <div className="travel-app">
    <header className="site-header"><Link className="wordmark" href="/" aria-label="Singularity home"><span><Sparkles size={20} /></span>singularity<span className="brand-period">.</span></Link><div className="header-right"><span className="demo-badge">Live local prototype</span><button className="new-trip" onClick={reset}><Plus size={16} /> New trip</button></div></header>
    <main className="travel-main">
      {activePlan && <div hidden={!editing}><LivePlanEditor key={activePlan.plan.id} draft={activePlan} active={editing} onBack={() => { setEditing(false); requestAnimationFrame(() => panelRef.current?.focus()); }} /></div>}
      <div hidden={editing}>
        <section className={`landing-hero ${started ? "has-conversation" : ""}`}>
          <div className="hero-sticker" aria-hidden="true">a little less planning,<br /><strong>a lot more living.</strong> ✳</div>
          <span className="eyebrow"><span className="green-dot" /> YOUR NEXT “LET’S GO” STARTS HERE</span>
          <h1>Somewhere new.<br /><span>Something you.</span><span className="heading-sparkle" aria-hidden="true">✳</span></h1>
          <p className="hero-description">Big adventures. Little discoveries. Tell us what you’re dreaming of,<br className="desktop-break" /> and let’s make a little room for it.</p>
          {!started ? <div className="chat-entry">
            <form onSubmit={(event) => { event.preventDefault(); start(request); }}>
              <label className="input-label" htmlFor="trip-request"><Sparkles size={17} /> Where shall we begin?</label>
              <textarea id="trip-request" ref={inputRef} value={request} maxLength={2000} onChange={(event) => setRequest(event.target.value)} placeholder="Help me plan a 3 day trip from Chicago to New York…" rows={2} />
              <div className="composer-footer"><span>No perfect plans needed. Just an idea.</span><button className="send-button" disabled={!request.trim()} type="submit" aria-label="Start planning"><ArrowRight size={21} /></button></div>
            </form>
            <div className="prompt-chips"><span>A little inspiration:</span>{["3 days in New York", "A relaxed solo trip to San Francisco"].map((prompt) => <button key={prompt} onClick={() => start(prompt)}>{prompt} <ArrowUpRight size={12} /></button>)}</div>
          </div> : <section className="conversation-window" ref={panelRef} tabIndex={-1} aria-label="Trip planning conversation">
            <div className="conversation-heading"><span className="assistant-symbol"><Sparkles size={18} /></span><div><strong>Your little trip, taking shape.</strong><small>Quick-choice intake · real AI itinerary generation</small></div><span className="question-count">{complete ? <Check size={18} /> : `${questions.filter((item) => preferences[item.key]).length}/${questions.length}`}</span></div>
            <div className="request-bubble">{request}</div>
            {history.length > 0 && <><button className="history-toggle" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>{showHistory ? "Hide" : "View"} previous answers ({history.length})</button>{showHistory && <div className="answer-history">{history.map((entry) => <div key={entry.key}><p>{entry.title}</p><strong>{preferences[entry.key]}</strong><button className="preference-edit" onClick={() => editAnswer(entry.key)} aria-label={`Edit: ${entry.title}`}>Edit</button></div>)}</div>}</>}
            <div className="question-content" aria-live="polite" aria-atomic="true">
              {question ? <>
                <span className="eyebrow">LET’S MAKE IT FEEL LIKE YOU</span>
                {question.key !== "travelers" && <h2 ref={questionRef} tabIndex={-1}>{isTimingQuestion ? "When’s your little escape?" : question.title}</h2>}
                {editingKey && <button className="subtle-button" onClick={() => {
                  setEditingKey(null);
                  setAnswer("");
                  requestAnimationFrame(() => questionRef.current?.focus());
                }}>Cancel edit · keep previous answer</button>}
                {isTimingQuestion ? <TripTiming key={question.key} preferences={preferences} onConfirm={savePreferences} /> : question.key === "travelers" ? <TravelerCount key={preferences.travelers ?? "new"} value={preferences.travelers} headingRef={questionRef} onConfirm={respond} /> : <>
                <div className="answer-choices">{question.choices.map((choice) => <button key={choice} onClick={() => respond(choice)}>{choice}</button>)}</div>
                <form className="answer-form" onSubmit={(event) => { event.preventDefault(); respond(answer); }}>
                  <label className="sr-only" htmlFor="custom-answer">Your answer</label>
                  <input key={question.key} id="custom-answer" required value={answer} maxLength={500} onChange={(event) => setAnswer(event.target.value)} placeholder="Or tell us in your own words…" />
                  <button className="send-button" disabled={!answer.trim()} aria-label="Send answer"><Send size={17} /></button>
                </form>
                <p className="micro-copy">Simple matching skips recognized details. Answers are saved for the live planner; review them before generation.</p>
                </>}
              </> : <>
                <span className="eyebrow">LET’S BRING IT TO LIFE</span><h2 ref={questionRef} tabIndex={-1}>Your preferences are all here.</h2>
                <details className="preferences-summary"><summary>Review your preferences</summary><dl>{questions.map((item) => <div key={item.key}><dt>{item.title}</dt><dd>{preferences[item.key]}</dd><button className="preference-edit" onClick={() => editAnswer(item.key)} aria-label={`Edit: ${item.title}`}>Edit</button></div>)}</dl></details>
                {activePlan && <p className="micro-copy">Preference changes apply to your next draft. Your current plan and manual edits stay unchanged until you confirm a replacement.</p>}
                <LiveGeneration preferences={preferences} draft={draft} onReady={onReady} onOpen={() => {
                  if (!draft) return;
                  if (activePlan && activePlan.plan.id !== draft.plan.id && !window.confirm("Replace your current plan and manual edits with this new draft?")) return;
                  setActivePlan(draft); setEditing(true);
                  requestAnimationFrame(() => { document.getElementById("plan-title")?.focus(); window.scrollTo({ top: 0 }); });
                }} />
                {activePlan && <button className="subtle-button" onClick={() => setEditing(true)}>Return to my current plan →</button>}
              </>}
            </div>
          </section>}
          <p className="demo-note">Real place data. AI-estimated plans. Local prototype · nothing saved after refresh.</p>
        </section>
        <section className="destination-section" aria-labelledby="destination-heading">
          <div className="destination-heading"><div><span className="eyebrow">FOLLOW YOUR CURIOSITY</span><h2 id="destination-heading">Where’s your next little escape?</h2></div><span>One city. So many possibilities. <Compass size={18} /></span></div>
          <div className="destination-grid">{destinations.map((destination) => <button key={destination.name} className={`destination-card ${destination.className}`} onClick={() => { if (started) { panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; } setRequest(`Help me plan a 3 day trip to ${destination.name}`); inputRef.current?.focus(); inputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }} aria-label={started ? `Continue current trip conversation; ${destination.name} inspiration photo` : `Plan a trip to ${destination.name}`}><span className="destination-photo" style={{ backgroundImage: `url(https://images.unsplash.com/${destination.image}?auto=format&fit=crop&w=900&q=80)` }} /><span className="destination-caption"><span><strong>{destination.name}</strong><small>{destination.caption}</small></span><span className="card-arrow"><ArrowUpRight size={20} /></span></span></button>)}</div>
          <p className="supported-cities">Start with a city and country. Coverage depends on mapped places and routes; availability is never guaranteed.</p>
        </section>
        <section className="little-promise"><Sparkles size={23} /><p>A plan that leaves room <em>for you.</em></p><span>Your pace. Your people. Your kind of good day.</span></section>
      </div>
    </main>
    <footer className="site-footer"><span>Less planning. More being there.</span><span>Made for your next “let’s go.” ✳</span></footer>
  </div>;
}
