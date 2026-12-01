import {useState} from "react";
import {Hand} from "lucide-react";
import {sendMeToo} from "./api.js";
import {buzz, deviceId, joinedIds, rememberJoined} from "./meToo.js";
import {isOpen} from "./ui.js";

/** "Me too (+1)" on an open public report. Each device counts once. */
export default function MeTooButton({issue, onChange, compact = false}) {
  const [joined, setJoined] = useState(() => joinedIds().has(issue.id));
  const [count, setCount] = useState(issue.me_too || 0);
  const [busy, setBusy] = useState(false);
  if (typeof issue.id !== "number" || !isOpen(issue)) return count ? <span className="me-too-count">+{count}</span> : null;

  async function join() {
    setBusy(true);
    try {
      const r = await sendMeToo(issue.id, deviceId());
      setCount(r.count); setJoined(true); rememberJoined(issue.id); buzz([10, 40, 10]);
      onChange?.(issue.id, r);
    } catch { /* the button stays available; nothing was counted */ }
    finally { setBusy(false); }
  }

  return (
    <button type="button" className={`me-too ${joined ? "joined" : ""} ${compact ? "compact" : ""}`} onClick={join} disabled={busy || joined}
      aria-pressed={joined} aria-label={joined ? `You also see this problem. ${count} in total.` : `I see this problem too. ${count} so far.`}>
      <Hand size={14} aria-hidden="true"/><span>{joined ? "You too" : "Me too"}</span>{count > 0 && <b>{count}</b>}
    </button>
  );
}
