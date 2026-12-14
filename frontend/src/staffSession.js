import {useCallback, useEffect, useRef, useState} from "react";
import {
  acknowledgeEscalation, assignIssue, confirmPriority, rerouteIssue, getHiddenIssues, setIssueHidden, getPriorityModel, retrainPriorityModel, bootstrapStaffAdmin, changeStaffPassword, createStaffUser, getEscalations, getIssueHistory, getResponseTargets, getResponseTimes, runEscalationCheck, updateResponseTargets,
  getStaffIssues, getStaffSetupStatus, reviewDuplicate, getStaffUsers, deleteIssue, loginStaff, resetStaffPassword, setStaffActive, deleteStaffUser,
} from "./api.js";

// The signed-in session survives a page reload in this tab only (sessionStorage is
// cleared when the tab closes). Tokens still expire on the server after 8 hours.
const SESSION_KEY = "innovexa-staff-session";
const storeSession = value => { try { value ? sessionStorage.setItem(SESSION_KEY, JSON.stringify(value)) : sessionStorage.removeItem(SESSION_KEY); } catch { /* storage unavailable */ } };
const storedSession = () => { try { const v = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); return v?.access_token && v?.user ? v : null; } catch { return null; } };

/**
 * Staff sign-in and protected data. Lives in App so the sidebar can follow the
 * signed-in role; Staff.jsx creates its own when rendered on its own (tests).
 */
export function useStaffSession({issues = [], onUpdate, onPublicChange, enabled = true} = {}) {
  const [setupAvailable, setSetupAvailable] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [bootstrapMode, setBootstrapMode] = useState(false);
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [staffIssues, setStaffIssues] = useState(issues);
  const [staffUsers, setStaffUsers] = useState([]);
  const [hiddenIssues, setHiddenIssues] = useState([]);
  const [timings, setTimings] = useState(null);
  const [targets, setTargets] = useState([]), [escalations, setEscalations] = useState([]);
  const knownAlerts = useRef(new Set());
  const [priorityModel, setPriorityModel] = useState(null);
  const [history, setHistory] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    Promise.resolve().then(() => getStaffSetupStatus())
      .then(r => { setSetupAvailable(!!r?.setup_available); setBootstrapMode(!!r?.setup_available); })
      .catch(() => setError("Could not check staff account setup."))
      .finally(() => setAuthReady(true));
    const saved = storedSession();
    if (saved) loadSessionRef.current(saved).catch(err => { storeSession(null); if (err?.status === 401) setSuccess("Your session has expired. Please sign in again."); });
  }, [enabled]);

  function loadPriorityModel(accessToken) {
    Promise.resolve().then(() => getPriorityModel(accessToken)).then(r => setPriorityModel(r || null)).catch(() => setPriorityModel(null));
  }
  async function confirmPriorityOf(id, priority) {
    try {
      const item = await confirmPriority(id, priority, token);
      setStaffIssues(old => old.map(x => (x.id === id ? item : x)));
      setSuccess(`Report #${id} priority confirmed as ${priority}.`); setError("");
    } catch (err) { failed(err, "Could not save the priority."); }
  }
  /** Move a misrouted report to the right category and department. */
  async function rerouteOf(id, category, reason) {
    try {
      const item = await rerouteIssue(id, category, reason, token);
      // Staff only see their own department, so a report moved elsewhere leaves their list.
      setStaffIssues(old => (user?.role === "admin" || item.department === user?.department)
        ? old.map(x => (x.id === id ? item : x))
        : old.filter(x => x.id !== id));
      setSuccess(`Report #${id} moved to ${item.department}.`); setError("");
      return true;
    } catch (err) { failed(err, "Could not move the report."); return false; }
  }
  /** Admins hide a test or spam report from every list and statistic, or show it again. */
  async function setHiddenOf(id, hidden, reason) {
    try {
      const item = await setIssueHidden(id, hidden, reason, token);
      if (hidden) { setStaffIssues(old => old.filter(x => x.id !== id)); setHiddenIssues(old => [item, ...old.filter(x => x.id !== id)]); }
      else { setHiddenIssues(old => old.filter(x => x.id !== id)); setStaffIssues(old => [item, ...old.filter(x => x.id !== id)]); }
      setSuccess(hidden ? `Report #${id} hidden. It no longer appears in lists or statistics.` : `Report #${id} is visible again.`); setError("");
      onPublicChange?.();
      return true;
    } catch (err) { failed(err, hidden ? "Could not hide the report." : "Could not show the report again."); return false; }
  }
  /** Admins permanently delete a report (with its photos, history and alerts) to free database space. */
  async function deleteReport(id) {
    try {
      await deleteIssue(id, token);
      setStaffIssues(old => old.filter(x => x.id !== id)); setHiddenIssues(old => old.filter(x => x.id !== id));
      setEscalations(old => old.filter(e => e.issue_id !== id));
      setSuccess(`Report #${id} deleted.`); setError("");
      onPublicChange?.();
      return true;
    } catch (err) { failed(err, "Could not delete the report."); return false; }
  }
  async function retrainModel() {
    try {
      const r = await retrainPriorityModel(token);
      setPriorityModel(r);
      setSuccess(`Priority model retrained on ${r.training_rows} reports (${r.confirmed_rows} confirmed by staff).`); setError("");
    } catch (err) { failed(err, "Could not retrain the priority model."); }
  }
  function loadEscalationData(accessToken) {
    loadPriorityModel(accessToken);
    Promise.resolve().then(() => getResponseTargets(accessToken)).then(r => setTargets(Array.isArray(r) ? r : [])).catch(() => setTargets([]));
    Promise.resolve().then(() => getEscalations(accessToken)).then(r => setEscalations(Array.isArray(r) ? r : [])).catch(() => setEscalations([]));
  }
  // Which report's details to open next (from a bell alert or a tapped notification); n changes every time.
  const [focus, setFocus] = useState(null);
  const openIssue = id => setFocus(f => ({id: Number(id), n: (f?.n || 0) + 1}));

  // Called every 30 s while signed in: new alerts reach the bell without pressing Refresh.
  // When a reporter reopens a report ("Still broken"), the task list is reloaded too, so the badge shows.
  async function pollAlerts() {
    if (!token) return;
    try {
      const list = await getEscalations(token);
      if (!Array.isArray(list)) return;
      const fresh = list.some(e => e.kind === "reopened" && !knownAlerts.current.has(e.id));
      knownAlerts.current = new Set(list.map(e => e.id));
      setEscalations(list);
      if (fresh) setStaffIssues(await getStaffIssues(token));
    } catch { /* offline or waking up: the next check tries again */ }
  }
  async function acknowledge(id) {
    try {
      const row = await acknowledgeEscalation(id, token);
      setEscalations(old => old.map(e => (e.id === id ? row : e))); setError("");
    } catch (err) { failed(err, "Could not acknowledge the escalation."); }
  }
  async function checkNow() {
    try {
      const r = await runEscalationCheck(token);
      setSuccess(r?.created ? `${r.created} new ${r.created === 1 ? "escalation" : "escalations"} raised.` : "Check complete. No new overdue reports to escalate.");
      loadEscalationData(token);
    } catch (err) { failed(err, "Could not run the escalation check."); }
  }
  async function saveTargets(list) {
    try {
      setTargets(await updateResponseTargets(list, token));
      setSuccess("Response targets saved."); setError("");
      loadEscalationData(token);
      return true;
    } catch (err) { failed(err, "Could not save response targets."); return false; }
  }
  function loadTimings(accessToken) {
    Promise.resolve().then(() => getResponseTimes(accessToken)).then(r => setTimings(r || null)).catch(() => setTimings(null));
  }

  async function loadSession(session) {
    const records = await getStaffIssues(session.access_token);
    const members = session.user.role === "admin" ? await getStaffUsers(session.access_token) : [];
    storeSession(session);
    setToken(session.access_token); setUser(session.user); setStaffIssues(records); setStaffUsers(members); setError("");
    loadEscalationData(session.access_token);
    if (session.user.role === "admin") { loadTimings(session.access_token); loadHidden(session.access_token); }
  }

  /** Admins: reports hidden as tests or spam (kept, so they can be shown again). */
  async function loadHidden(t = token) {
    try { setHiddenIssues((await getHiddenIssues(t)) || []); } catch { setHiddenIssues([]); }
  }

  async function signIn({email, password, bootstrapKey, fullName}) {
    setBusy(true); setError(""); setSuccess("");
    try {
      const session = bootstrapMode
        ? await bootstrapStaffAdmin({bootstrap_key: bootstrapKey, email, full_name: fullName, password, department: "Campus Administration"})
        : await loginStaff(email, password);
      await loadSession(session);
      return true;
    } catch (err) { setError(err.message || "Staff sign-in failed."); return false; }
    finally { setBusy(false); }
  }

  const signOut = useCallback((notice = "") => {
    storeSession(null);
    setToken(""); setUser(null); setStaffUsers([]); setHiddenIssues([]); setStaffIssues(issues); setHistory({}); setTimings(null); setTargets([]); setEscalations([]);
    setSetupAvailable(false); setBootstrapMode(false); setError(""); setSuccess(notice);
  }, [issues]);

  // An expired or revoked session (HTTP 401) signs the person out instead of leaving
  // a signed-in screen where every action fails.
  function failed(err, fallback) {
    if (err?.status === 401) { signOut("Your session has expired. Please sign in again."); return; }
    setError(err?.message || fallback);
  }

  async function refresh() {
    try {
      setStaffIssues(await getStaffIssues(token)); setError("");
      if (user?.role === "admin") { loadTimings(token); loadHidden(token); }
      loadEscalationData(token);
    } catch (err) { failed(err, "Could not refresh tasks."); }
  }

  async function changeStatus(id, status, note, photo) {
    try {
      const item = await (photo ? onUpdate(id, status, token, note, photo) : onUpdate(id, status, token, note));
      setStaffIssues(old => old.map(x => (x.id === id ? item : x)));
      setHistory(old => ({...old, [id]: undefined}));
      setError(""); // the app shows a toast for status changes, so no second banner here
      return true;
    } catch (err) { failed(err, "Could not update report."); return false; }
  }

  async function reviewDuplicateOf(id, decision, duplicateOf) {
    try {
      const item = await reviewDuplicate(id, decision, duplicateOf, token);
      setStaffIssues(old => old.map(x => (x.id === id ? item : x)));
      setSuccess(decision === "duplicate" ? `Report #${id} marked as a duplicate of #${duplicateOf}.` : `Report #${id} marked as not a duplicate.`);
      setError("");
    } catch (err) { failed(err, "Could not save the duplicate review."); }
  }
  async function assign(id, value) {
    try {
      const item = await assignIssue(id, value ? Number(value) : null, token);
      setStaffIssues(old => old.map(x => (x.id === id ? item : x)));
      setSuccess("Task assignment saved.");
    } catch (err) { failed(err, "Could not assign task."); }
  }

  async function loadHistory(id) {
    if (history[id]) return;
    try { const rows = await getIssueHistory(id, token); setHistory(old => ({...old, [id]: rows})); }
    catch (err) { failed(err, "Could not load history."); }
  }

  async function addStaff(account) {
    setBusy(true); setError(""); setSuccess("");
    try { await createStaffUser(account, token); setStaffUsers(await getStaffUsers(token)); setSuccess("Staff account created."); return true; }
    catch (err) { failed(err, "Could not create account."); return false; }
    finally { setBusy(false); }
  }

  async function updateAccountActive(member) {
    try {
      await setStaffActive(member.id, !member.is_active, token); setStaffUsers(await getStaffUsers(token));
      setSuccess(`Account ${member.is_active ? "deactivated" : "activated"}.`); setError("");
    } catch (err) { failed(err, "Could not update account."); }
  }

  // Permanent. Their assigned reports become unassigned, so the task lists are reloaded too.
  async function deleteAccount(member) {
    try {
      await deleteStaffUser(member.id, token);
      const [users, list] = await Promise.all([getStaffUsers(token), getStaffIssues(token)]);
      setStaffUsers(users); setStaffIssues(list);
      setSuccess("Account deleted."); setError(""); return true;
    } catch (err) { failed(err, "Could not delete account."); return false; }
  }

  async function resetPassword(member, value) {
    if (value.length < 12) { setError("Password must be at least 12 characters."); return false; }
    try {
      await resetStaffPassword(member.id, value, token);
      if (member.id === user.id) { signOut("Your password was reset. Please sign in again."); return true; }
      setSuccess(`Password reset for ${member.full_name}.`); setError(""); return true;
    } catch (err) { failed(err, "Could not reset password."); return false; }
  }

  async function updateOwnPassword(current, next) {
    setBusy(true); setError(""); setSuccess("");
    try { await changeStaffPassword(current, next, token); signOut("Your password was changed. Please sign in again."); return true; }
    catch (err) { failed(err, "Could not change password."); return false; }
    finally { setBusy(false); }
  }

  const loadSessionRef = useRef(loadSession);
  loadSessionRef.current = loadSession;
  // While signed in, reload the task list every minute so new reports and escalations appear.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!token) return undefined;
    const timer = setInterval(() => { if (document.visibilityState !== "hidden") refreshRef.current(); }, 60_000);
    return () => clearInterval(timer);
  }, [token]);

  return {
    setupAvailable, authReady, bootstrapMode, setBootstrapMode, token, user, staffIssues, staffUsers, timings, history, targets, escalations, acknowledge, checkNow, saveTargets, priorityModel, confirmPriorityOf, hiddenIssues, setHiddenOf, rerouteOf, retrainModel,
    error, setError, success, setSuccess, busy,
    signIn, signOut, refresh, pollAlerts, focus, openIssue, changeStatus, assign, reviewDuplicateOf, loadHistory, addStaff, updateAccountActive, deleteAccount, deleteReport, resetPassword, updateOwnPassword,
  };
}
