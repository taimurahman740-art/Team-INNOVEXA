const PRODUCTION_API = "https://innovexa-api-lfjx.onrender.com";
// In `npm run dev` the default is the local backend, so a missing .env never writes to production.
const configuredBase = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:8000" : PRODUCTION_API)).replace(/\/$/, "");
const BASE = /^https?:\/\//i.test(configuredBase) ? configuredBase : `https://${configuredBase}`;
const TIMEOUT_MS = 60_000; // free hosting can take a while to wake up

// FastAPI sends `detail` as a string for HTTPException but as a list of {msg, loc} for validation errors.
function errorMessage(text, status) {
  try {
    const detail = JSON.parse(text).detail;
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail) && detail.length) return detail.map(d => d?.msg || "Invalid input").join("; ");
  } catch {}
  return text || `Request failed (${status})`;
}

async function request(path, options = {}) {
  const {token, ...rest} = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...rest,
      signal: controller.signal,
      headers: {
        ...(rest.body ? {"Content-Type": "application/json"} : {}), // no preflight-forcing header on plain GETs
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
        ...(rest.headers || {}),
      },
    });
  } catch (err) {
    const error = new Error(err?.name === "AbortError"
      ? "The server took too long to respond. Please try again."
      : "Cannot reach the campus server. Check your internet connection and try again.");
    error.network = true; // no answer from the server (offline, asleep or blocked)
    throw error;
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const error = new Error(errorMessage(await response.text(), response.status));
    error.status = response.status; // the server answered, so its message is meaningful
    throw error;
  }
  return response.json();
}

export const API_BASE = BASE;
export const getIssues = () => request("/issues");
export const postIssue = (issue) => request("/issues", {method:"POST",body:JSON.stringify(issue)});
export const classifyImage = (image_data) => request("/issues/image-classification", {method:"POST",body:JSON.stringify({image_data})});
// Photos only when asked (the tracking page). Background status checks leave them out:
// every photo read from the database counts against its monthly transfer allowance.
export const getIssueTracking = (code, {photos = false} = {}) => request(`/issues/track/${encodeURIComponent(code)}${photos ? "?photos=true" : ""}`);
export const getIssuePhotos = (id, token) => request(`/issues/${id}/photos`, {token});
export const sendFixFeedback = (code, fixed, note) => request(`/issues/track/${encodeURIComponent(code)}/feedback`, {method:"POST", body:JSON.stringify({fixed, ...(note ? {note} : {})})});
export const getStaffSetupStatus = () => request("/issues/staff/setup-status");
export const bootstrapStaffAdmin = (account) => request("/issues/staff/bootstrap",{method:"POST",body:JSON.stringify(account)});
export const loginStaff = (email,password) => request("/issues/staff/login",{method:"POST",body:JSON.stringify({email,password})});
export const getStaffIssues = (token) => request("/issues/staff",{token});
export const getStaffUsers = (token) => request("/issues/staff/users",{token});
export const createStaffUser = (account,token) => request("/issues/staff/users",{method:"POST",token,body:JSON.stringify(account)});
// resolution_note is optional; it is only sent when given, so plain status changes keep the old request body.
export const patchStatus = (id,status,token,resolution_note) => request(`/issues/${id}/status`,{method:"PATCH",token,body:JSON.stringify(resolution_note===undefined?{status}:{status,resolution_note})});
export const assignIssue = (id,staff_user_id,token) => request(`/issues/${id}/assignment`,{method:"PATCH",token,body:JSON.stringify({staff_user_id})});
export const getIssueHistory = (id,token) => request(`/issues/${id}/history`,{token});
export const changeStaffPassword = (current_password,new_password,token) => request("/issues/staff/me/password",{method:"PATCH",token,body:JSON.stringify({current_password,new_password})});
export const setStaffActive = (id,is_active,token) => request(`/issues/staff/users/${id}/active`,{method:"PATCH",token,body:JSON.stringify({is_active})});
export const resetStaffPassword = (id,new_password,token) => request(`/issues/staff/users/${id}/reset-password`,{method:"POST",token,body:JSON.stringify({new_password})});
export const deleteStaffUser = (id,token) => request(`/issues/staff/users/${id}`,{method:"DELETE",token});
export const reviewDuplicate = (id,decision,duplicate_of,token) => request(`/issues/${id}/duplicate-review`,{method:"PATCH",token,body:JSON.stringify({decision,duplicate_of:duplicate_of??null})});
export const getResponseTargets = token => request("/issues/response-targets",{token});
export const updateResponseTargets = (targets,token) => request("/issues/response-targets",{method:"PATCH",token,body:JSON.stringify({targets})});
export const getEscalations = token => request("/issues/escalations",{token});
export const acknowledgeEscalation = (id,token) => request(`/issues/escalations/${id}/acknowledge`,{method:"POST",token});
export const runEscalationCheck = token => request("/issues/escalations/check",{method:"POST",token});
export const rerouteIssue = (id,category,reason,token) => request(`/issues/${id}/category`,{method:"PATCH",token,body:JSON.stringify({category,reason:reason||null})});
export const getHiddenIssues = token => request("/issues/hidden",{token});
export const setIssueHidden = (id,hidden,reason,token) => request(`/issues/${id}/visibility`,{method:"PATCH",token,body:JSON.stringify({hidden,reason:reason||null})});
export const deleteIssue = (id,token) => request(`/issues/${id}`,{method:"DELETE",token});
export const confirmPriority = (id,priority,token) => request(`/issues/${id}/priority`,{method:"PATCH",token,body:JSON.stringify({priority})});
export const getPriorityModel = token => request("/issues/priority-model",{token});
export const retrainPriorityModel = token => request("/issues/priority-model/retrain",{method:"POST",token});
export const getResponseTimes = (token) => request("/issues/analytics/response-times",{token});
export const getCampusMap = () => request("/issues/campus-map");
export const sendMeToo = (id, device_id) => request(`/issues/${id}/me-too`, {method:"POST", body:JSON.stringify({device_id})});
// The repair photo is optional and only sent when given.
export const patchStatusWithPhoto = (id,status,token,resolution_note,resolution_image) => request(`/issues/${id}/status`,{method:"PATCH",token,body:JSON.stringify({status,...(resolution_note!==undefined?{resolution_note}:{}),...(resolution_image?{resolution_image}:{})})});
