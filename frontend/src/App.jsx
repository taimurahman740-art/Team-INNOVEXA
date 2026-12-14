import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {Activity, AlertTriangle, BellRing, ChevronDown, ChevronRight, ChevronUp, RotateCcw, Languages, Monitor, Moon, Sun, Camera, House, Info, Map as MapIcon, ChartColumn, Bell, ClipboardList, FileText, Inbox, KeyRound, LayoutDashboard, ListChecks, LogIn, LogOut, Menu, Plus, RefreshCw, Repeat, Search, ShieldAlert, ShieldCheck, Siren, UserCheck, Users, WifiOff, X} from "lucide-react";
import {API_BASE, getIssueTracking, getIssues, patchStatus, patchStatusWithPhoto} from "./api.js";
import CampusMap from "./CampusMap.jsx";
import MeTooButton from "./MeToo.jsx";
import {enableNotify, notify, notifyState, notifySupported} from "./notify.js";
import Staff from "./Staff.jsx";
import TrackIssue from "./TrackIssue.jsx";
import SystemOverview from "./SystemOverview.jsx";
import ReportDialog from "./ReportDialog.jsx";
import {MyReports, Notifications} from "./MyReports.jsx";
import {useStaffSession} from "./staffSession.js";
import {LANGUAGES, LANG_KEY, initialLang, startTranslator} from "./i18n.js";
import {THEMES, applyTheme, initialTheme} from "./theme.js";
import {CategoryTag, EmptyState, Metric, PriorityBadge, SkeletonRows, StatusBadge, Toast} from "./components.jsx";
import {formatDate, isOpen, timeAgo} from "./ui.js";
import {loadMyReports, markAllSeen, mergeTracking, rememberReport, saveMyReports, unreadUpdates} from "./myReports.js";

const demo = [
 {id:"demo1",title:"Air conditioner leaking",description:"Water is dripping near the classroom entrance.",category:"HVAC",priority:"Medium",status:"In Progress",location:"ICT 1관, Room 204",building:"ICT 1관",department:"HVAC Maintenance",created_at:new Date().toISOString()},
 {id:"demo2",title:"Exposed electrical wire",description:"A wire appears exposed near a hallway wall.",category:"Electrical",priority:"High",status:"Submitted",location:"Library, Floor 1",building:"Library",department:"Electrical Maintenance",created_at:new Date().toISOString()},
 {id:"demo3",title:"Overflowing waste bin",description:"The waste bin needs collection.",category:"Cleaning",priority:"Low",status:"Resolved",location:"Student Union",building:"Student Union",department:"Cleaning Services",created_at:new Date().toISOString()}
];

// view -> [page title, subtitle, staff section]
const VIEWS = {
 overview: ["Overview", "Facility issues reported across campus and their current status."],
 myreports: ["My reports", "Follow the reports you submitted from this device."],
 map: ["Campus map", "Open reports in each Tongmyong University building."],
 tracking: ["Track a report", "Check progress with the tracking code you received."],
 notifications: ["Notifications", "Updates on your reports."],
 system: ["System overview", "Architecture, the eight approved features and AI results."],
 "staff-signin": ["Staff sign in", "Maintenance staff and administrators.", "dashboard"],
 "staff-dashboard": ["Staff dashboard", "Your department's work at a glance.", "dashboard"],
 "staff-assigned": ["Assigned tasks", "Reports assigned to you.", "assigned"],
 "staff-tasks": ["All issues", "Every report routed to your department.", "tasks"],
 "admin-overview": ["Admin overview", "Campus-wide facility conditions.", "overview"],
 "admin-reports": ["All reports", "Search, assign and update any report.", "reports"],
 "admin-analytics": ["Analytics", "Trends, categories, buildings and response performance.", "analytics"],
 "admin-recurring": ["Recurring problems", "Repeated issues by category, building and location.", "recurring"],
 "admin-escalations": ["Escalations", "Response targets, overdue reports and alerts.", "escalations"],
 "admin-team": ["Staff management", "Create accounts and manage access.", "team"],
 account: ["Account", "Your staff account.", "account"],
};
const NOTIFIED_KEY = "innovexa-staff-notified";
const REPORTS_PAGE = 5; // rows of "All campus reports" shown at first, and added by each "See more"
// Pages for students and other reporters; hidden from signed-in staff and admins.
const STUDENT_VIEWS = ["overview", "myreports", "tracking", "notifications"];
const SECTION_VIEW = {dashboard: "staff-dashboard", assigned: "staff-assigned", tasks: "staff-tasks", overview: "admin-overview", reports: "admin-reports", analytics: "admin-analytics", recurring: "admin-recurring", escalations: "admin-escalations", team: "admin-team", account: "account"};
const FILTERS = [["all", "All"], ["open", "Open"], ["resolved", "Resolved"]];

export default function App() {
     const [isOnline, setIsOnline] = useState(navigator.onLine);
     const [connectionMessage, setConnectionMessage] = useState("");


 useEffect(() => {
  let active = true;
  let wasOnline = navigator.onLine;

  // Any answer counts as online. Google is checked first; if a network blocks it,
  // the app's own server is asked before the app reports being offline.
  const reachable = async url => {
   try { await fetch(url, { method: "GET", mode: "no-cors", cache: "no-store" }); return true; }
   catch { return false; }
  };

  const checkConnection = async () => {
   try {
    if (!(await reachable("https://www.google.com/generate_204")) && !(await reachable(`${API_BASE}/health`))) throw new Error("offline");

    if (active) {
     setIsOnline(true);
     if (!wasOnline) {
      setConnectionMessage("Internet connection restored.");
      // The "restored" note is good news; it fades after a few seconds.
      setTimeout(() => { if (active) setConnectionMessage(m => (m === "Internet connection restored." ? "" : m)); }, 5000);
     }
     wasOnline = true;
    }
   } catch {
    if (active) {
     setIsOnline(false);
     setConnectionMessage("You are offline. Check your internet connection.");
     wasOnline = false;
    }
   }
  };

  const handleOnline = () => checkConnection();
  const handleOffline = () => checkConnection();

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  checkConnection();
  const interval = setInterval(checkConnection, 10000);

  return () => {
   active = false;
   clearInterval(interval);
   window.removeEventListener("online", handleOnline);
   window.removeEventListener("offline", handleOffline);
  };
 }, []);

 const [issues,setIssues]=useState(demo),[live,setLive]=useState(false),[loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("Demo mode: connect the backend to save reports.");
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[modal,setModal]=useState(false);
 // All campus reports: the newest few first; "See more" shows the next batch.
 const [shown,setShown]=useState(REPORTS_PAGE);
 useEffect(()=>setShown(REPORTS_PAGE),[query,filter]);
 const [reportOpts,setReportOpts]=useState({}),[mapKey,setMapKey]=useState(0),[notifyPerm,setNotifyPerm]=useState(notifyState);
 const openReport=(opts={})=>{setReportOpts(opts);setModal(true);setMobileNavOpen(false);};
 const [view,setView]=useState("overview"),[mobileNavOpen,setMobileNavOpen]=useState(false),[bellOpen,setBellOpen]=useState(false),[profileOpen,setProfileOpen]=useState(false);
 const [trackCode,setTrackCode]=useState(""),[toast,setToast]=useState("");
 const [mine,setMine]=useState(loadMyReports),[mineLoading,setMineLoading]=useState(false);
 const closeToast=useCallback(()=>setToast(""),[]);
 const bellRef=useRef(null);
 // Korean / English. The translator rewrites interface text in the page; the choice is remembered on this device.
 const [lang,setLang]=useState(initialLang);
 useEffect(()=>{try{localStorage.setItem(LANG_KEY,lang);}catch{/* storage unavailable */} return startTranslator(lang);},[lang]);
 const [theme,setTheme]=useState(initialTheme);
 useEffect(()=>applyTheme(theme),[theme]);

 async function update(id,status,token,note,photo){const item=await (photo?patchStatusWithPhoto(id,status,token,note,photo):patchStatus(id,status,token,note));setIssues(old=>old.map(i=>i.id===id?item:i));setToast(`Report #${id} updated to ${status}.`);return item;}
 const publicRefresh=useRef(null); // set below; lets staff actions reload the public list
 const session=useStaffSession({issues,onUpdate:update,onPublicChange:()=>publicRefresh.current?.()});
 const staffUser=session.user,isAdmin=staffUser?.role==="admin";

 const loadingIssues=useRef(false);
 const refresh=useCallback(async()=>{
  if(loadingIssues.current)return; // one request at a time while the server wakes up
  loadingIssues.current=true;
  try{setIssues(await getIssues());setLive(true);setMapKey(k=>k+1);setNotice("Connected: reports are loaded from the database.");}
  catch{setLive(false);setNotice("The campus server is waking up or unreachable. Sample records are shown until it answers; the app keeps trying.");}
  finally{setLoading(false);loadingIssues.current=false;}
 },[]);
 publicRefresh.current=refresh;
 useEffect(()=>{refresh();},[refresh]);
 // The free server can take about a minute to wake up. Until it answers, try again
 // every 15 seconds (for up to 5 minutes) instead of staying on sample records.
 useEffect(()=>{
  if(live)return undefined;
  let attempts=0;
  const timer=setInterval(()=>{attempts+=1;if(attempts>20){clearInterval(timer);return;}refresh();},15000);
  return()=>clearInterval(timer);
 },[live,refresh]);

 const refreshMine=useCallback(async()=>{
  const list=loadMyReports();
  if(!list.length)return;
  setMineLoading(true);
  const settled=await Promise.allSettled(list.map(r=>Promise.resolve().then(()=>getIssueTracking(r.code))));
  const results={};settled.forEach((r,k)=>{if(r.status==="fulfilled"&&r.value)results[list[k].code]=r.value;});
  const merged=mergeTracking(list,results);saveMyReports(merged);setMine(merged);setMineLoading(false);
  // A status that changed since the last check becomes a phone notification (when allowed).
  merged.forEach((r,k)=>{const before=list[k].last_status;if(before&&r.last_status&&before!==r.last_status)notify(`Your report "${r.title}" is now ${r.last_status}.`,r.code,undefined,`/?track=${encodeURIComponent(r.code)}`);});
 },[]);
 // Check your own reports every 2 minutes while the app is open, so updates arrive without a reload.
 useEffect(()=>{if(!live)return undefined;const t=setInterval(()=>{if(loadMyReports().some(r=>!["Resolved","Closed"].includes(r.last_status)))refreshMine();},120000);return()=>clearInterval(t);},[live,refreshMine]);
 const turnOnNotify=async()=>setNotifyPerm(await enableNotify());
 useEffect(()=>{if(live)refreshMine();},[live,refreshMine]);
 useEffect(()=>{if(["myreports","notifications"].includes(view)&&live)refreshMine();},[view,live,refreshMine]);
 useEffect(()=>{if(!bellOpen)return undefined;const close=e=>{if(!bellRef.current?.contains(e.target))setBellOpen(false);};document.addEventListener("mousedown",close);return()=>document.removeEventListener("mousedown",close);},[bellOpen]);
 // Leaving a staff page after sign-out goes back to the public overview.
 // Staff and admins have their own dashboards: student pages send them there.
 useEffect(()=>{if(!staffUser&&VIEWS[view]?.[2]&&view!=="staff-signin")setView("staff-signin");if(staffUser&&(view==="staff-signin"||STUDENT_VIEWS.includes(view)))setView(isAdmin?"admin-overview":"staff-dashboard");},[staffUser,isAdmin,view]);

 const filtered=useMemo(()=>issues
  .filter(i=>filter==="all"||(filter==="open"?isOpen(i):!isOpen(i)))
  .filter(i=>[i.title,i.description,i.category,i.location,i.status,i.department].filter(Boolean).join(" ").toLowerCase().includes(query.toLowerCase())),[issues,query,filter]);
 const open=issues.filter(isOpen).length;
 const processing=issues.filter(i=>i.status==="In Progress").length;
 const resolved=issues.length-open;
 const recent=[...issues].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,5);
 const unread=unreadUpdates(mine);
 // Signed-in staff see open escalation alerts under the bell; students see updates on their reports.
 // A "Still broken" alert leaves the bell once the report is resolved again.
 const staffAlerts=staffUser?(session.escalations||[]).filter(e=>!e.acknowledged_at&&!(e.kind==="reopened"&&!["Submitted","In Progress"].includes(e.issue_status))):[];
 // Check for new alerts every 30 s while staff are signed in, and when the app comes back to the screen.
 const pollRef=useRef(null);pollRef.current=session.pollAlerts;
 useEffect(()=>{if(!staffUser)return undefined;const poll=()=>pollRef.current?.();const t=setInterval(poll,30000);const onShow=()=>{if(document.visibilityState==="visible")poll();};document.addEventListener("visibilitychange",onShow);return()=>{clearInterval(t);document.removeEventListener("visibilitychange",onShow);};},[staffUser]);
 // Phone or browser notification, once per alert, when a reporter says a task is not fixed.
 useEffect(()=>{
  if(!staffUser)return;
  let told=[];try{told=JSON.parse(localStorage.getItem(NOTIFIED_KEY)||"[]");}catch{/* storage unavailable */}
  const fresh=staffAlerts.filter(e=>e.kind==="reopened"&&!told.includes(e.id));
  if(!fresh.length)return;
  fresh.slice(0,3).forEach(e=>notify("A task is not fixed. The reporter says it is still broken.",`reopened-${e.id}`,`#${e.issue_id} ${e.issue_title}`,`/?report=${e.issue_id}`));
  try{localStorage.setItem(NOTIFIED_KEY,JSON.stringify([...told,...fresh.map(e=>e.id)].slice(-200)));}catch{/* storage unavailable */}
 },[staffUser,staffAlerts.map(e=>e.id).join(",")]);
 const bellCount=staffUser?staffAlerts.length:unread.length;

 function saved(item){
  setIssues(old=>[item,...old.filter(i=>typeof i.id==="number")]);setLive(true);
  setNotice("Connected: reports are loaded from the database.");
  setMine(rememberReport(item));
 }
 const go=v=>{setView(v);setMobileNavOpen(false);setBellOpen(false);setProfileOpen(false);};
 // Open one report's details (staff) from a bell alert or a tapped notification.
 const showReport=id=>{session.openIssue(id);go(isAdmin?"admin-reports":"staff-tasks");};
 // A tapped notification brings a link: /?report=26 (staff) or /?track=INX-... (reporter).
 // If staff are not signed in yet, the report opens once they are.
 const [pendingReport,setPendingReport]=useState(null);
 const openFromUrl=url=>{
  let q;try{q=new URL(url,window.location.origin).searchParams;}catch{return;}
  const code=q.get("track"),report=Number(q.get("report"));
  if(code){setTrackCode(code.toUpperCase());setModal(false);go("tracking");}
  else if(report>0){if(staffUser)showReport(report);else{setPendingReport(report);go("staff-signin");}}
 };
 const openRef=useRef(openFromUrl);openRef.current=openFromUrl;
 useEffect(()=>{
  const fromApp=e=>openRef.current(e.detail);
  const fromWorker=e=>{if(e.data?.type==="innovexa-open")openRef.current(e.data.url);};
  window.addEventListener("innovexa-open",fromApp);navigator.serviceWorker?.addEventListener?.("message",fromWorker);
  // Opened fresh from a notification: read the link once, then tidy the address bar.
  if(/[?&](report|track)=/.test(window.location.search)){openRef.current(window.location.href);window.history.replaceState(null,"",window.location.pathname);}
  return()=>{window.removeEventListener("innovexa-open",fromApp);navigator.serviceWorker?.removeEventListener?.("message",fromWorker);};
 },[]);
 useEffect(()=>{if(staffUser&&pendingReport){showReport(pendingReport);setPendingReport(null);}},[staffUser,pendingReport]);
 const track=code=>{setTrackCode(code);setModal(false);go("tracking");};
 const markRead=()=>{const m=markAllSeen(mine);saveMyReports(m);setMine(m);};
 const meTooChanged=(id,r)=>setIssues(old=>old.map(i=>i.id===id?{...i,me_too:r.count,priority:r.priority}:i));
 const navItem=(v,Icon,label,badge)=><button key={v} className={`nav-link ${view===v?"active":""}`} aria-current={view===v?"page":undefined} onClick={()=>go(v)}><Icon size={18} aria-hidden="true"/><span>{label}</span>{badge?<span className="nav-badge">{badge}</span>:null}</button>;
 const [title,sub,section]=VIEWS[view]||VIEWS.overview;
 const staffView=!!section;

 return <div className="app">
  <aside className="sidebar">
   <div className="sidebar-top">
    <div className="brand"><div className="brand-mark"><Activity size={20} aria-hidden="true"/></div><div><strong>INNOVEXA</strong><span>Smart Campus</span></div></div>
    <button className="mobile-menu-toggle" type="button" aria-expanded={mobileNavOpen} aria-controls="mobile-workspace-nav" onClick={()=>setMobileNavOpen(o=>!o)}>{mobileNavOpen?<X size={18}/>:<Menu size={18}/>}<span>Menu</span></button>
   </div>
   <nav className={`nav ${mobileNavOpen?"open":""}`} id="mobile-workspace-nav" aria-label="Workspace navigation">
    {/* Student pages (overview, reporting, my reports, tracking, notifications) are hidden once staff sign in. */}
    <div className="nav-group"><span className="nav-heading">Campus</span>
     {!staffUser&&navItem("overview",LayoutDashboard,"Overview")}
     {navItem("map",MapIcon,"Campus map")}
     {!staffUser&&<>
      <button className="nav-link" onClick={()=>openReport()}><Plus size={18} aria-hidden="true"/><span>Report an issue</span></button>
      {navItem("myreports",FileText,"My reports",mine.length||null)}
      {navItem("tracking",Search,"Track a report")}
      {navItem("notifications",Bell,"Notifications",unread.length||null)}
     </>}
    </div>
    {staffUser?<div className="nav-group"><span className="nav-heading">Maintenance</span>
     {navItem("staff-dashboard",ClipboardList,"Staff dashboard")}
     {navItem("staff-assigned",UserCheck,"Assigned tasks")}
     {navItem("staff-tasks",ListChecks,isAdmin?"Department queue":"All issues")}
    </div>:<div className="nav-group"><span className="nav-heading">Staff</span>{navItem("staff-signin",LogIn,"Staff sign in")}</div>}
    <div className="nav-group"><span className="nav-heading">About</span>{navItem("system",Info,"System overview")}</div>
    {isAdmin&&<div className="nav-group"><span className="nav-heading">Administration</span>
     {navItem("admin-overview",ShieldCheck,"Admin overview")}
     {navItem("admin-reports",Inbox,"All reports")}
     {navItem("admin-analytics",ChartColumn,"Analytics")}
     {navItem("admin-recurring",Repeat,"Recurring problems")}
     {navItem("admin-escalations",Siren,"Escalations")}
     {navItem("admin-team",Users,"Staff management")}
    </div>}
   </nav>
   <div className="sidebar-foot">
    <div className="safety-note"><ShieldAlert size={18} aria-hidden="true"/><p>For immediate danger, contact campus security or emergency services. This system is not an emergency service.</p></div>
    <div className="team-chip"><span className="team-avatar">IX</span><div><b>Team INNOVEXA</b><span>Tongmyong University</span></div></div>
   </div>
  </aside>

  <main className="main">
   <header className="page-head">
    <div className="page-title"><h1>{title}</h1><p>{sub}</p></div>
    <div className="page-actions">
     {/* Language menu: each language named in its own script, so anyone can find theirs. */}
     <label className="lang-select" translate="no" title="Language / 언어 / 语言 / भाषा / ভাষা / Ngôn ngữ">
      <Languages size={15} aria-hidden="true"/>
      <select value={lang} onChange={e=>setLang(e.target.value)} aria-label="Language / 언어 / 语言 / भाषा / ভাষা / Ngôn ngữ">
       {LANGUAGES.map(([code,name])=><option key={code} value={code} lang={code}>{name}</option>)}
      </select>
     </label>
     {/* Appearance: Auto follows the phone or computer; Light and Dark stay fixed. */}
     <label className="lang-select theme-select" title="Appearance">
      {theme==="dark"?<Moon size={15} aria-hidden="true"/>:theme==="light"?<Sun size={15} aria-hidden="true"/>:<Monitor size={15} aria-hidden="true"/>}
      <select value={theme} onChange={e=>setTheme(e.target.value)} aria-label="Appearance">
       {THEMES.map(t=><option key={t} value={t}>{{auto:"Auto",light:"Light",dark:"Dark"}[t]}</option>)}
      </select>
     </label>
     {/* Connected: just a green light (name on hover and for screen readers). Otherwise the words say what is wrong. */}
     {live&&!loading
      ?<span className="conn-light" role="status" title="Backend connected" aria-label="Backend connected"><i aria-hidden="true"/></span>
      :<span className={`conn-pill ${loading?"checking":""}`}><i aria-hidden="true"/>{loading?"Connecting…":"Demo mode"}</span>}
     <div className="popover-anchor" ref={bellRef}>
      <button className="icon-btn bell" aria-label={`Notifications${bellCount?`, ${bellCount} new`:""}`} aria-expanded={bellOpen} onClick={()=>setBellOpen(o=>!o)}><Bell size={19}/>{bellCount>0&&<span className="bell-count">{bellCount}</span>}</button>
      {bellOpen&&<div className="popover" role="dialog" aria-label="Notifications">
       {staffUser?<>
        <div className="popover-head"><strong>Escalation alerts</strong></div>
        {notifySupported()&&notifyPerm==="default"&&<div className="notify-card compact"><BellRing size={16} aria-hidden="true"/><div><strong>Get a notification when a task comes back not fixed</strong></div><button className="btn btn-primary btn-sm" onClick={turnOnNotify}>Turn on</button></div>}
        {staffAlerts.length?<ul className="alert-list compact">{staffAlerts.slice(0,5).map(e=><li key={e.id} className={e.kind==="reopened"?"alert-reopened":""}><button type="button" className="alert-open" onClick={()=>showReport(e.issue_id)} aria-label={`Open report #${e.issue_id}`}>{e.kind==="reopened"?<RotateCcw size={16} aria-hidden="true"/>:<Siren size={16} aria-hidden="true"/>}<div><strong>#{e.issue_id} {e.issue_title}</strong>{e.kind==="reopened"&&<em className="alert-kind">Not fixed</em>}<span>{e.reason}</span></div><ChevronRight size={16} aria-hidden="true" className="alert-go"/></button></li>)}</ul>
        :<p className="muted popover-empty">No open escalation alerts.</p>}
        <button className="btn btn-secondary btn-sm btn-block" onClick={()=>{setBellOpen(false);go(isAdmin?"admin-escalations":staffAlerts.some(e=>e.kind==="reopened")?"staff-tasks":"staff-dashboard");}}>{isAdmin?"Open escalations":staffAlerts.some(e=>e.kind==="reopened")?"Open tasks":"Open dashboard"}</button>
       </>:<>
        <div className="popover-head"><strong>Notifications</strong>{unread.length>0&&<button className="btn btn-ghost btn-sm" onClick={markRead}>Mark all as read</button>}</div>
        <Notifications compact reports={mine} onTrack={track}/>
        <button className="btn btn-secondary btn-sm btn-block" onClick={()=>go("notifications")}>View all</button>
       </>}
      </div>}
     </div>
     {staffUser?<div className="popover-anchor">
      <button className="profile-chip" aria-expanded={profileOpen} onClick={()=>setProfileOpen(o=>!o)}><span className="avatar" aria-hidden="true">{staffUser.full_name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase()}</span><span className="profile-text"><b>{staffUser.full_name}</b><span>{isAdmin?"Administrator":staffUser.department}</span></span></button>
      {profileOpen&&<div className="popover popover-menu" role="menu">
       <button role="menuitem" className="menu-item" onClick={()=>go("account")}><KeyRound size={16}/>Account</button>
       <button role="menuitem" className="menu-item" onClick={()=>{setProfileOpen(false);session.signOut();go("overview");}}><LogOut size={16}/>Sign out</button>
      </div>}
     </div>:!staffView&&<button className="btn btn-ghost btn-sm hide-sm" onClick={()=>go("staff-signin")}><LogIn size={16}/>Staff sign in</button>}
     {!staffUser&&<button className="btn btn-primary" onClick={()=>openReport()}><Plus size={16}/>Report issue</button>}
    </div>
   </header>

   {connectionMessage&&<div className={`banner ${isOnline?"banner-ok":"banner-error"}`} role={isOnline?"status":"alert"}>{!isOnline&&<WifiOff size={16} aria-hidden="true"/>}{connectionMessage}</div>}
   {!loading&&!live&&<div className="banner banner-warn" role="status">{!live&&<AlertTriangle size={16} aria-hidden="true"/>}{notice}</div>}

   <div className="view-anim" key={view}>
   {staffView?<Staff issues={issues} live={live} onUpdate={update} session={session} section={section} onSectionChange={k=>go(SECTION_VIEW[k]||"staff-dashboard")}/>
   :view==="tracking"?<TrackIssue initialCode={trackCode}/>
   :view==="myreports"?<MyReports reports={mine} loading={mineLoading&&!mine.some(r=>r.last_status)} onRefresh={refreshMine} onTrack={track} onReport={()=>openReport()}/>
   :view==="notifications"?<>
    {notifySupported()&&<div className={`notify-card ${notifyPerm}`}><BellRing size={18} aria-hidden="true"/><div>
     <strong>{notifyPerm==="granted"?"Notifications are on for this device":notifyPerm==="denied"?"Notifications are blocked":"Get a notification when your report changes"}</strong>
     <span>{notifyPerm==="denied"?"Allow notifications for this site in your browser settings to turn them on.":"Updates arrive while INNOVEXA is open or running in the background on this device."}</span></div>
     {notifyPerm==="default"&&<button className="btn btn-primary btn-sm" onClick={turnOnNotify}>Turn on</button>}</div>}
    <Notifications reports={mine} onMarkRead={markRead} onTrack={track}/></>
   :view==="map"?<CampusMap standalone live={live} lang={lang} refreshKey={mapKey} onReportHere={staffUser?undefined:b=>openReport({building:b})}/>
   :view==="system"?<SystemOverview onOpen={v=>{if(v==="report"){openReport();return;}const needsStaff=v.startsWith("staff-")||v.startsWith("admin-");go(needsStaff&&!staffUser?"staff-signin":needsStaff&&v.startsWith("admin-")&&!isAdmin?"staff-dashboard":v);}}/>
   :<>
    <section className="welcome">
     <div><h2>Spotted something broken or unsafe?</h2><p>Report it with a photo or a short description. INNOVEXA routes it to the right maintenance team, and you can follow it with a tracking code.</p></div>
     <div className="welcome-actions"><button className="btn btn-secondary" onClick={()=>go("tracking")}><Search size={16}/>Track a report</button><button className="btn btn-secondary" onClick={()=>go("myreports")}><FileText size={16}/>My reports{mine.length?` (${mine.length})`:""}</button></div>
    </section>
    <section className="metrics" aria-label="Report summary">
     <Metric label="Total reports" value={issues.length} note="All visible records"/>
     <Metric label="Open" value={open} note="Awaiting resolution"/>
     <Metric label="Being processed" value={processing} note="Work in progress"/>
     <Metric label="Resolved" value={resolved} note="Resolved or closed"/>
    </section>
    <CampusMap compact live={live} lang={lang} refreshKey={mapKey} onReportHere={staffUser?undefined:b=>openReport({building:b})}/>
    <section className="panel">
     <div className="panel-head"><div><h2>Recent activity</h2><p>The latest reports on campus.</p></div></div>
     {loading?<SkeletonRows rows={3}/>:recent.length===0?<p className="chart-empty">No reports yet.</p>:
     <ul className="item-list">{recent.map(i=><li key={`recent-${i.id}`}><div><strong className="recent-title">{i.title}</strong><span>{i.department||"Being assigned"}</span></div><MeTooButton compact issue={i} onChange={meTooChanged}/><span className="item-side"><StatusBadge status={i.status}/><span className="cell-sub">{typeof i.id==="number"?timeAgo(i.created_at):"Demo"}</span></span></li>)}</ul>}
    </section>
    <section className="panel">
     <div className="panel-head">
      <div><h2>All campus reports</h2><p>Locations, photos and descriptions are visible to authorised staff only.</p></div>
      <button className="btn btn-secondary btn-sm" onClick={()=>{setLoading(true);refresh();}}><RefreshCw size={14}/>Refresh</button>
     </div>
     <div className="toolbar">
      <div className="search"><Search size={16} aria-hidden="true"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by title, category or department" aria-label="Search reports"/></div>
      <div className="segmented" role="group" aria-label="Filter by status">{FILTERS.map(([k,l])=><button key={k} className={filter===k?"active":""} aria-pressed={filter===k} onClick={()=>setFilter(k)}>{l}</button>)}</div>
      <span className="toolbar-count">{filtered.length} {filtered.length===1?"report":"reports"}</span>
     </div>
     {loading?<SkeletonRows rows={5}/>
     :filtered.length===0?(issues.length===0
       ?<EmptyState icon={Inbox} title="No reports yet" action={<button className="btn btn-primary" onClick={()=>openReport()}><Plus size={16}/>Create a report</button>}>When someone reports a facility issue, it appears here with its status.</EmptyState>
       :<EmptyState icon={Search} title="No reports match these filters" action={<button className="btn btn-secondary" onClick={()=>{setQuery("");setFilter("all");}}>Clear filters</button>}>Try a different search term or status.</EmptyState>)
     :<div className="table-wrap"><table className="table reports-table">
      <thead><tr><th scope="col">Report</th><th scope="col">Department</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">Reported</th></tr></thead>
      <tbody>{filtered.slice(0,shown).map(i=><tr key={i.id}>
       <td data-label="Report"><div className="cell-title"><h3>{i.title}</h3><CategoryTag category={i.category}/></div></td>
       <td data-label="Department">{i.department||"Being assigned"}</td>
       <td data-label="Priority"><PriorityBadge priority={i.priority}/></td>
       <td data-label="Status"><div className="status-cell"><StatusBadge status={i.status}/><MeTooButton compact issue={i} onChange={meTooChanged}/></div></td>
       <td data-label="Reported"><span className="cell-date">{typeof i.id==="number"?formatDate(i.created_at):"Demo record"}</span><span className="cell-sub">{typeof i.id==="number"?timeAgo(i.created_at):""}</span></td>
      </tr>)}</tbody>
     </table></div>}
     {!loading&&filtered.length>REPORTS_PAGE&&<div className="see-more">
      <span className="see-more-count" translate="no">{Math.min(shown,filtered.length)} / {filtered.length}</span>
      {shown<filtered.length
       ?<button className="btn btn-secondary btn-sm" onClick={()=>setShown(n=>n+REPORTS_PAGE*2)}><ChevronDown size={16} aria-hidden="true"/>See more</button>
       :<button className="btn btn-ghost btn-sm" onClick={()=>setShown(REPORTS_PAGE)}><ChevronUp size={16} aria-hidden="true"/>Show less</button>}
     </div>}
    </section>
   </>}
   </div>
   <footer className="footer">INNOVEXA Smart Campus Facility and Issue Management System<span>Tongmyong University capstone prototype</span></footer>
  </main>
  {modal&&<ReportDialog onClose={()=>setModal(false)} onSaved={saved} onTrack={track} initialBuilding={reportOpts.building||""} startWithCamera={!!reportOpts.camera}/>}
  {/* Phones: a native-style tab bar with the camera in the middle. */}
  {/* Staff and admins: their own tab bar (no reporting camera). */}
  {!modal&&!mobileNavOpen&&staffUser&&<nav className="tabbar tabbar-staff" aria-label="Quick navigation">
   {isAdmin?<>
    <button className={view==="admin-overview"?"active":""} aria-current={view==="admin-overview"?"page":undefined} onClick={()=>go("admin-overview")}><ShieldCheck size={21} aria-hidden="true"/><span>Overview</span></button>
    <button className={view==="admin-reports"?"active":""} aria-current={view==="admin-reports"?"page":undefined} onClick={()=>go("admin-reports")}><Inbox size={21} aria-hidden="true"/><span>Reports</span></button>
    <button className={view==="map"?"active":""} aria-current={view==="map"?"page":undefined} onClick={()=>go("map")}><MapIcon size={21} aria-hidden="true"/><span>Map</span></button>
    <button className={view==="admin-escalations"?"active":""} aria-current={view==="admin-escalations"?"page":undefined} onClick={()=>go("admin-escalations")}><Siren size={21} aria-hidden="true"/><span>Alerts</span>{staffAlerts.length>0&&<i className="tabbar-badge">{staffAlerts.length}</i>}</button>
   </>:<>
    <button className={view==="staff-dashboard"?"active":""} aria-current={view==="staff-dashboard"?"page":undefined} onClick={()=>go("staff-dashboard")}><ClipboardList size={21} aria-hidden="true"/><span>Dashboard</span></button>
    <button className={view==="staff-tasks"?"active":""} aria-current={view==="staff-tasks"?"page":undefined} onClick={()=>go("staff-tasks")}><ListChecks size={21} aria-hidden="true"/><span>Tasks</span>{staffAlerts.length>0&&<i className="tabbar-badge">{staffAlerts.length}</i>}</button>
    <button className={view==="staff-assigned"?"active":""} aria-current={view==="staff-assigned"?"page":undefined} onClick={()=>go("staff-assigned")}><UserCheck size={21} aria-hidden="true"/><span>Assigned</span></button>
    <button className={view==="map"?"active":""} aria-current={view==="map"?"page":undefined} onClick={()=>go("map")}><MapIcon size={21} aria-hidden="true"/><span>Map</span></button>
   </>}
  </nav>}
  {!modal&&!mobileNavOpen&&!staffUser&&<nav className="tabbar" aria-label="Quick navigation">
   <button className={view==="overview"?"active":""} aria-current={view==="overview"?"page":undefined} onClick={()=>go("overview")}><House size={21} aria-hidden="true"/><span>Home</span></button>
   <button className={view==="map"?"active":""} aria-current={view==="map"?"page":undefined} onClick={()=>go("map")}><MapIcon size={21} aria-hidden="true"/><span>Map</span></button>
   <button className="tabbar-camera" onClick={()=>openReport({camera:true})} aria-label="Report with camera"><span><Camera size={26} aria-hidden="true"/></span></button>
   <button className={view==="myreports"?"active":""} aria-current={view==="myreports"?"page":undefined} onClick={()=>go("myreports")}><FileText size={21} aria-hidden="true"/><span>My reports</span></button>
   <button className={view==="notifications"?"active":""} aria-current={view==="notifications"?"page":undefined} onClick={()=>go("notifications")}><Bell size={21} aria-hidden="true"/><span>Alerts</span>{unread.length>0&&<i className="tabbar-badge">{unread.length}</i>}</button>
  </nav>}
  <Toast message={toast} onClose={closeToast}/>
 </div>;
}
