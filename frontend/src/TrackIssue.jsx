import {useEffect, useState} from "react";
import {Camera, Check, ClipboardCheck, Hammer, Inbox, RotateCcw, Search, ThumbsDown, ThumbsUp, UserCheck, Users} from "lucide-react";
import {getIssueTracking, sendFixFeedback} from "./api.js";
import {CategoryTag, PriorityBadge, StatusBadge} from "./components.jsx";
import {formatDate, formatDateTime, responseTimes} from "./ui.js";

// Parcel-style progress: received, someone has it, being repaired, fixed.
const STEPS = [
  ["received", "Received", Inbox],
  ["assigned", "Assigned", UserCheck],
  ["repairing", "Being repaired", Hammer],
  ["fixed", "Fixed", ClipboardCheck],
];

function stage(r) {
  if (r.status === "Resolved" || r.status === "Closed") return 3;
  if (r.status === "In Progress") return 2;
  return r.assigned ? 1 : 0;
}

const firstTime = (history, statuses) => history.find(h => statuses.includes(h.new_status))?.changed_at;

function headline(r, at) {
  if (r.status === "Closed" && r.fix_feedback?.result === "fixed") return ["Fixed", "You confirmed the problem is fixed."];
  if (at === 3) return ["Fixed", "Staff marked this report as resolved."];
  if (r.fix_feedback?.result === "broken") return ["Reopened", "You said it is still broken. The maintenance team has been told."];
  if (at === 2) return ["Being repaired", `${r.department || "The maintenance team"} is working on it.`];
  if (at === 1) return ["Assigned", `A member of ${r.department || "the maintenance team"} has this report.`];
  return ["Received", `Sent to ${r.department || "the maintenance team"}.`];
}

function Progress({r}) {
  const at = stage(r);
  const times = [r.created_at, null, firstTime(r.history, ["In Progress"]), firstTime(r.history, ["Resolved", "Closed"])];
  return (
    <ol className="parcel-steps" aria-label="Report progress" style={{"--p": at / (STEPS.length - 1)}}>
      {STEPS.map(([key, label, Icon], k) => (
        <li key={key} className={k < at ? "done" : k === at ? "current" : ""} aria-current={k === at ? "step" : undefined}>
          <span className="parcel-dot">{k < at || (k === at && k === 3) ? <Check size={15} aria-hidden="true"/> : <Icon size={15} aria-hidden="true"/>}</span>
          <span className="parcel-label">{label}</span>
          {k <= at && times[k] && <span className="parcel-time">{formatDateTime(times[k])}</span>}
        </li>
      ))}
    </ol>
  );
}

function expected(r) {
  if (!r.expected_hours) return null;
  const due = new Date(new Date(r.created_at).getTime() + r.expected_hours * 3600_000);
  const hours = Math.max(1, Math.round(r.expected_hours));
  const late = due.getTime() < Date.now();
  const [scope, count] = (r.expected_basis || "").split(":");
  return {due, hours, late, scope, count};
}

function BeforeAfter({r}) {
  if (!r.photo && !r.resolution_image) return null;
  const fixed = r.status === "Resolved" || r.status === "Closed";
  return (
    <section className="before-after" aria-label="Before and after photos">
      <figure>
        {r.photo ? <img src={r.photo} alt="Your photo of the problem"/> : <div className="photo-empty">No photo was sent with the report</div>}
        <figcaption>Before</figcaption>
      </figure>
      <figure className="after">
        {r.resolution_image ? <img src={r.resolution_image} alt="Photo of the finished repair"/>
          : <div className="photo-empty"><Camera size={20} aria-hidden="true"/>{fixed ? "No repair photo was added" : "The repair photo appears here when staff finish"}</div>}
        <figcaption>After</figcaption>
      </figure>
    </section>
  );
}

// "Is it really fixed?": asked once staff mark the report resolved. Yes closes it; Still broken reopens it.
function FixFeedback({r, onAnswered}) {
  const [step, setStep] = useState("ask");   // ask | note | sending | done
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  if (r.status === "Closed" && r.fix_feedback?.result === "fixed") {
    return <p className="fix-feedback-done"><ThumbsUp size={16} aria-hidden="true"/>Thank you for confirming. This report is closed.</p>;
  }
  if (r.status === "In Progress" && r.fix_feedback?.result === "broken") {
    return <p className="fix-feedback-done reopened"><RotateCcw size={16} aria-hidden="true"/>Reopened. The team has been told it is still broken.</p>;
  }
  if (r.status !== "Resolved") return null;
  async function answer(fixed) {
    setStep("sending"); setError("");
    try { await sendFixFeedback(r.tracking_code, fixed, fixed ? undefined : note.trim() || undefined); setStep("done"); onAnswered(); }
    catch (err) { setError(err.message || "Could not send your answer. Try again."); setStep(fixed ? "ask" : "note"); }
  }
  return (
    <section className="fix-feedback" aria-label="Is it really fixed?">
      <h3>Is it really fixed?</h3>
      <p>Staff marked this report as resolved. Please check and tell us.</p>
      {step === "note" ? (
        <div className="fix-feedback-note">
          <label htmlFor="fix-note">What is still wrong? <span className="optional">optional</span></label>
          <textarea id="fix-note" rows={2} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. The light still flickers at night"/>
          <div className="fix-feedback-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setStep("ask")}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={() => answer(false)}><RotateCcw size={16} aria-hidden="true"/>Reopen report</button>
          </div>
        </div>
      ) : (
        <div className="fix-feedback-actions">
          <button type="button" className="btn btn-success" disabled={step === "sending"} onClick={() => answer(true)}><ThumbsUp size={16} aria-hidden="true"/>Yes, fixed</button>
          <button type="button" className="btn btn-secondary" disabled={step === "sending"} onClick={() => setStep("note")}><ThumbsDown size={16} aria-hidden="true"/>Still broken</button>
        </div>
      )}
      {error && <p className="inline-error" role="alert">{error}</p>}
    </section>
  );
}

export default function TrackIssue({initialCode = ""}) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookup(value = code) {
    const normalized = value.trim().toUpperCase();
    if (!normalized) { setError("Enter the tracking code you received after submitting your report."); setResult(null); return; }
    setBusy(true); setError(""); setResult(null);
    try { setResult(await getIssueTracking(normalized, {photos: true})); }
    catch (err) { setError(err.message || "Could not find this report. Check the tracking code and try again."); }
    finally { setBusy(false); }
  }

  useEffect(() => { if (initialCode) { setCode(initialCode); lookup(initialCode); } }, [initialCode]);
  const times = result ? responseTimes(result.created_at, result.history) : null;
  const at = result ? stage(result) : 0;
  const [head, line] = result ? headline(result, at) : [];
  const eta = result && at < 3 ? expected(result) : null;

  return (
    <div className="track-layout">
      <section className="panel track-search">
        <div className="panel-head"><div><h2>Find your report</h2><p>Your code starts with INX- and was shown after you submitted.</p></div></div>
        <form className="tracking-form" onSubmit={e => { e.preventDefault(); lookup(); }}>
          <input aria-label="Report tracking code" value={code} onChange={e => setCode(e.target.value)} placeholder="INX-A1B2C3D4E5F6" autoComplete="off" spellCheck="false"/>
          <button className="btn btn-primary" disabled={busy}><Search size={16}/>{busy ? "Searching…" : "Track report"}</button>
        </form>
        {error && <p className="inline-error" role="alert">{error}</p>}
        {busy && <div className="skeleton-line" aria-hidden="true"/>}
      </section>

      {result && <section className="panel tracking-result">
        <div className={`parcel-hero stage-${at}`}>
          <div>
            <span className="code-label" translate="no">{result.tracking_code}</span>
            <h2>{head}</h2>
            <p>{line}</p>
          </div>
          <StatusBadge status={result.status}/>
        </div>
        <Progress r={result}/>
        <FixFeedback r={result} onAnswered={() => getIssueTracking(result.tracking_code, {photos: true}).then(setResult).catch(() => {})}/>
        {eta && <div className={`eta ${eta.late ? "eta-late" : ""}`}>
          <strong>{eta.late ? "Taking longer than usual" : `Usually fixed in about ${eta.hours} h`}</strong>
          <span>{eta.late ? `Similar reports were usually fixed in about ${eta.hours} h. Staff can see it is still open.` : `Expected around ${formatDateTime(eta.due)}`}</span>
          <small>Median of {eta.count} similar resolved reports ({eta.scope}). An estimate, not a promise.</small>
        </div>}
        {result.me_too > 0 && <p className="me-too-line"><Users size={15} aria-hidden="true"/>{result.me_too === 1 ? "1 other person also reported seeing this." : `${result.me_too} other people also reported seeing this.`}</p>}
        <BeforeAfter r={result}/>
        <h3 className="section-title">{result.title}</h3>
        <dl className="detail-grid">
          <div><dt>Category</dt><dd><CategoryTag category={result.category}/></dd></div>
          <div><dt>Department</dt><dd>{result.department || "Being assigned"}</dd></div>
          <div><dt>Priority</dt><dd><PriorityBadge priority={result.priority}/></dd></div>
          <div><dt>Reported</dt><dd>{formatDate(result.created_at)}</dd></div>
          {times.response && <div><dt>Work started after</dt><dd>{times.response}</dd></div>}
          {times.resolution && <div><dt>Resolved after</dt><dd>{times.resolution}</dd></div>}
        </dl>
        <h3 className="section-title">Status history</h3>
        <ol className="timeline" aria-label="Report progress timeline">
          {result.history.map((event, index) => (
            <li key={`${event.changed_at}-${index}`} className={index === result.history.length - 1 ? "latest" : ""}>
              <strong>{event.new_status}</strong>
              <span>{formatDateTime(event.changed_at)}</span>
            </li>
          ))}
        </ol>
      </section>}
    </div>
  );
}
