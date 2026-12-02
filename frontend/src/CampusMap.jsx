import {useEffect, useMemo, useRef, useState} from "react";
import {MapPin, Plus, X} from "lucide-react";
import {getCampusMap} from "./api.js";
import {BUILDINGS, LANDMARKS, PHOTO_POS, PHOTO_SIZE, PLACES, ROADS, buildingName} from "./campusMap.js";
import {K, SCENE, roofHeight} from "./campus3d.js";
import {categoryName} from "./ui.js";

const ALL = {...BUILDINGS, ...PLACES};

// ---- A little 3D: see campus3d.js for the building models.
const TOP = 90;   // room above the map for the tallest building and its pin
const HILL = "M0 0H1000V118C930 128 880 70 800 70C720 70 690 22 600 20C520 18 470 46 400 64C300 92 210 150 150 230C110 290 60 360 0 380Z";

/** The official Tongmyong University campus map, unchanged, with report pins on its numbered buildings. */
function PhotoMap({counts, selected, pick, lang}) {
  const [W, H] = PHOTO_SIZE;
  const at = ([x, y]) => ({left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`});
  return (
    <div className="photo-map">
      <img src="/campus-map.jpg" alt="Official illustrated campus map of Tongmyong University with numbered buildings" width={W} height={H} draggable="false"/>
      {Object.entries(PHOTO_POS).map(([id, pos]) => {
        const n = Number(id), b = counts[n];
        return (
          <button key={id} type="button" className={`photo-spot ${pos[1] < 120 ? "below" : ""} ${b ? `has ${tone(b)}` : ""} ${selected === n ? "selected" : ""}`} style={at(pos)}
            onClick={() => pick(n)} aria-label={b ? `${buildingName(n, lang)}: ${b.open} open` : buildingName(n, lang)}>
            {b && <span className="photo-pin"><b>{b.open}</b></span>}
          </button>
        );
      })}
      <p className="photo-credit">Campus map © Tongmyong University</p>
    </div>
  );
}

function tone(b) {
  if (!b) return "calm";
  if (b.high > 0) return "hot";
  return b.in_progress === b.open ? "working" : "open";
}

/** Tongmyong campus with a pin on every building that has open reports. Counts only. */
function useNarrow() {
  const query = "(max-width: 760px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const m = window.matchMedia?.(query); if (!m) return undefined;
    const on = () => setNarrow(m.matches); m.addEventListener?.("change", on); return () => m.removeEventListener?.("change", on);
  }, []);
  return narrow;
}

export default function CampusMap({live, lang, compact = false, standalone = false, refreshKey = 0, onReportHere}) {
  const narrow = useNarrow();
  const pinScale = narrow ? 1.5 : 1.2;
  const canvas = useRef(null);
  // On a phone the map is wider than the screen; start in the middle of campus and swipe sideways.
  useEffect(() => { const c = canvas.current; if (narrow && c) c.scrollLeft = (c.scrollWidth - c.clientWidth) / 2; }, [narrow]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(null);
  // The official illustrated campus map by default; the 3D model is the second view.
  const [view, setView] = useState("photo");

  useEffect(() => {
    if (!live) return;
    let active = true;
    getCampusMap().then(d => { if (active) { setData(d); setError(false); } }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [live, refreshKey]);

  const counts = useMemo(() => Object.fromEntries((data?.buildings || []).map(b => [b.id, b])), [data]);
  const ranked = useMemo(() => [...(data?.buildings || [])].sort((a, b) => b.open - a.open || b.high - a.high), [data]);
  const totalMapped = ranked.reduce((n, b) => n + b.open, 0);
  const pick = id => setSelected(s => (s === id ? null : id));
  const info = selected ? counts[selected] : null;

  return (
    <section className={`panel campus-map ${compact ? "campus-map-compact" : ""}`} aria-labelledby="campus-map-title">
      <div className="panel-head">
        <div className={standalone ? "visually-hidden" : ""}><h2 id="campus-map-title">Campus map</h2><p>Open reports in each Tongmyong University building.</p></div>
        <div className="map-tools">
        <div className="segmented map-switch" role="group" aria-label="Map style">
          <button type="button" className={view === "photo" ? "active" : ""} aria-pressed={view === "photo"} onClick={() => setView("photo")}>Campus map</button>
          <button type="button" className={view === "3d" ? "active" : ""} aria-pressed={view === "3d"} onClick={() => setView("3d")}>3D</button>
        </div>
        <ul className="map-legend" aria-label="Map legend">
          <li><i className="pin-dot open"/>Open</li>
          <li><i className="pin-dot working"/>Being repaired</li>
          <li><i className="pin-dot hot"/>High priority</li>
        </ul>
        </div>
      </div>
      <div className="map-body">
        <div className="map-canvas" ref={canvas}>
          {view === "photo" ? <PhotoMap counts={counts} selected={selected} pick={pick} lang={lang}/> :
          <svg viewBox={`20 ${-TOP} 960 ${650 * K + TOP + 6}`} role="img" aria-label="Map of Tongmyong University. Buildings with open reports have a pin with the number of reports." preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--map-hill-1)"/><stop offset="1" stopColor="var(--map-hill-2)"/></linearGradient>
              <pattern id="trees" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="5" cy="6" r="3.2" fill="var(--map-tree)"/><circle cx="14" cy="14" r="2.6" fill="var(--map-tree)"/></pattern>
              <radialGradient id="crown" cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="var(--tree-hi)"/><stop offset="1" stopColor="var(--tree-lo)"/></radialGradient>
              <radialGradient id="blossom" cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="var(--blossom-hi)"/><stop offset="1" stopColor="var(--blossom-lo)"/></radialGradient>
            </defs>
            <rect x="0" y={-TOP} width="1000" height={TOP + 2} fill="var(--map-hill-1)"/>
            {/* The ground plan, tilted away from the viewer */}
            <g transform={`matrix(1 0 0 ${K} 0 0)`}>
              <rect width="1000" height="650" fill="var(--map-ground)"/>
              <path d={HILL} fill="url(#hill)"/>
              <path d={HILL} fill="url(#trees)" opacity=".55"/>
              <path d="M1000 300C940 330 900 420 860 520C840 580 860 620 880 650H1000Z" fill="url(#hill)" opacity=".8"/>
              <path d="M0 470C120 520 230 560 300 650H0Z" fill="var(--map-wood)"/>
              <rect x="480" y="468" width="140" height="80" rx="18" fill="var(--map-park)"/>
              <ellipse cx="546" cy="506" rx="26" ry="12" fill="var(--map-water)"/>
              <rect x="430" y="70" width="140" height="34" rx="12" fill="var(--map-park)"/>
              {[[186, 424, 70, 40], [480, 420, 118, 40], [432, 304, 54, 30], [740, 156, 54, 28]].map(([x, y, w, h], k) =>
                <g key={k}><rect x={x} y={y} width={w} height={h} rx="6" fill="var(--map-lot)"/>
                  {Array.from({length: Math.floor(w / 12)}, (_, j) => <line key={j} x1={x + 8 + j * 12} y1={y + 4} x2={x + 8 + j * 12} y2={y + h / 2 - 2} className="map-lot-line"/>)}</g>)}
              {ROADS.map((d, k) => <g key={k}><path d={d} className="map-road-edge"/><path d={d} className="map-road"/></g>)}
              <circle cx="380" cy="425" r="18" className="map-roundabout"/>
              <circle cx="380" cy="425" r="9" className="map-fountain"/>
              <circle cx="380" cy="425" r="3.5" className="map-fountain-jet"/>
              <g className={`map-place ${selected === 32 ? "selected" : ""}`} onClick={() => pick(32)}>
                <rect x="452" y="172" width="76" height="70" rx="10" fill="var(--map-pitch)"/>
                <rect x="460" y="180" width="60" height="54" rx="4" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="1.5"/>
                <line x1="460" y1="207" x2="520" y2="207" stroke="rgba(255,255,255,.75)" strokeWidth="1.5"/>
                <circle cx="490" cy="207" r="7" fill="none" stroke="rgba(255,255,255,.75)" strokeWidth="1.5"/>
              </g>
              <rect x="440" y="334" width="112" height="46" rx="10" fill="var(--map-pitch)" opacity=".85"/>
              <g className={`map-place ${selected === 26 ? "selected" : ""}`} onClick={() => pick(26)}>
                <circle cx="589" cy="188" r="18" fill="var(--map-plaza)"/><circle cx="589" cy="188" r="7" fill="var(--map-water)"/>
              </g>
              {/* building shadows fall to the lower right */}
              {SCENE.filter(i => i.kind === "building").map(b => <polygon key={`s${b.key}`} points={b.shadow} className="map-shadow" style={{"--d": `${b.order * 35}ms`}}/>)}
            </g>
            {/* Buildings and trees, back to front so nearer ones cover farther ones */}
            {SCENE.map(item => {
              if (item.kind === "tree") return (
                <g key={item.key} className="map-tree" transform={`translate(${item.x} ${item.y})`}>
                  <ellipse cx="3" cy="1" rx={item.r} ry={item.r * K * .7} className="map-tree-shadow"/>
                  <rect x="-1" y={-item.r - 3} width="2" height={item.r + 3} className="map-trunk"/>
                  <circle cy={-item.r - 4} r={item.r} fill={item.pink ? "url(#blossom)" : "url(#crown)"}/>
                </g>);
              const n = item.id, b = n ? counts[n] : null;
              const shapes = item.shapes.map((sh, k) => sh.t === "path" ? <path key={k} d={sh.d} className={sh.c}/> : <polygon key={k} points={sh.p} className={sh.c}/>);
              if (!n) return <g key={item.key} className={`map-building map-static ${item.neighbour ? "neighbour" : ""}`} style={{"--d": `${item.order * 30}ms`}}>{shapes}</g>;
              return (
                <g key={item.key} className={`map-building ${b ? `has-${tone(b)}` : ""} ${selected === n ? "selected" : ""}`}
                  style={{"--d": `${item.order * 30}ms`}} onClick={() => pick(n)}>
                  {shapes}
                  {!b && <text x={item.label[0]} y={item.label[1] - 3} textAnchor="middle" className="map-number">{n}</text>}
                </g>
              );
            })}
            {LANDMARKS.map(([en, ko, x, y]) => <text key={en} x={x} y={y * K} className="map-landmark" textAnchor="middle" translate="no">{lang === "ko" ? ko : en}</text>)}
            {/* pins stand on the roof */}
            {Object.entries(counts).map(([id, b]) => {
              const p = ALL[id]; if (!p) return null;
              const [, , x, y] = p;
              const top = y * K - roofHeight(id);
              return (
                <g key={`pin-${id}`} className={`map-pin ${tone(b)} ${selected === Number(id) ? "selected" : ""}`} transform={`translate(${x} ${top - 2}) scale(${pinScale})`} onClick={() => pick(Number(id))}>
                  {b.high > 0 && <circle cy="-14" r="16" className="pin-pulse"/>}
                  <path d="M0 0 L-8 -14 A14 14 0 1 1 8 -14 Z" className="pin-body"/>
                  <text y="-17" textAnchor="middle" className="pin-count">{b.open}</text>
                </g>
              );
            })}
          </svg>}
          {!live && <p className="map-note">Counts appear when the campus server answers.</p>}
          {live && error && <p className="map-note">The map counts could not be loaded. Try Refresh.</p>}
        </div>
        <aside className="map-side">
          {selected
            ? <div className="map-card" aria-live="polite">
                <div className="map-card-head">
                  <div><span className="map-card-no">{selected}</span><h3 translate="no">{buildingName(selected, lang)}</h3>
                    <p translate="no">{buildingName(selected, lang === "ko" ? "en" : "ko")}</p></div>
                  <button type="button" className="icon-btn" onClick={() => setSelected(null)} aria-label="Close building details"><X size={16}/></button>
                </div>
                {info
                  ? <><dl className="map-stats">
                      <div><dt>Open</dt><dd>{info.open}</dd></div>
                      <div><dt>Being repaired</dt><dd>{info.in_progress}</dd></div>
                      <div><dt>High priority</dt><dd>{info.high}</dd></div>
                    </dl>
                    <div className="map-cats">{Object.entries(info.categories).map(([c, n]) => <span key={c} className="tag">{categoryName(c)} {n}</span>)}</div></>
                  : <p className="muted">No open reports here.</p>}
                {onReportHere && <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => onReportHere(buildingName(selected, lang))}><Plus size={14}/>Report a problem here</button>}
              </div>
            : <div className="map-card map-card-list">
                <h3>{live && data ? (totalMapped ? "Buildings with open reports" : "No open reports on the map") : "Buildings"}</h3>
                {ranked.length > 0 && <ol className="map-ranking">{ranked.slice(0, compact ? 4 : 8).map(b =>
                  <li key={b.id}><button type="button" onClick={() => pick(b.id)}><i className={`pin-dot ${tone(b)}`}/><span translate="no">{buildingName(b.id, lang)}</span><b>{b.open}</b></button></li>)}</ol>}
                {data?.other_open > 0 && <p className="muted map-other"><MapPin size={13} aria-hidden="true"/>{`${data.other_open} open ${data.other_open === 1 ? "report" : "reports"} at other places`}</p>}
                <p className="muted map-hint">Tap a building to see its reports.</p>
              </div>}
        </aside>
      </div>
    </section>
  );
}
