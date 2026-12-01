import {useEffect, useMemo, useRef, useState} from "react";
import {MapPin, Plus, X} from "lucide-react";
import {getCampusMap} from "./api.js";
import {BUILDINGS, LANDMARKS, LOOK, PLACES, ROADS, TREES, buildingName} from "./campusMap.js";
import {categoryName} from "./ui.js";

const ALL = {...BUILDINGS, ...PLACES};

// ---- A little 3D: the ground plan is tilted (y squashed by K) and buildings are extruded upward.
const K = 0.66;   // how flat the ground looks; 1 would be straight down
const TOP = 80;   // room above the map for the tallest building and its pin
const HILL = "M0 0H1000V118C930 128 880 70 800 70C720 70 690 22 600 20C520 18 470 46 400 64C300 92 210 150 150 230C110 290 60 360 0 380Z";
const P = (x, y, z = 0) => [x, y * K - z];
const pts = list => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => list.reduce((h, q) => { while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); return h; }, []);
  const lower = half(p), upper = half([...p].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function corners(cx, cy, w, d, rot, inset = 0) {
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), hw = w / 2 - inset, hd = d / 2 - inset;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

function building(id, [, , cx, cy, w, d, rot]) {
  const [h, mat, roof] = LOOK[id] || [16, "white", "flat"];
  const base = corners(cx, cy, w, d, rot);
  const faces = [];
  base.forEach((p, i) => {
    const q = base[(i + 1) % 4], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;           // outward normal on the ground
    if (ny <= 0.02) return;                         // faces away from the viewer
    const shade = nx < -0.35 ? "lit" : nx > 0.35 ? "dark" : "mid";
    const floors = [];
    for (let z = 8; z < h - 3; z += 6) { const [x1, y1] = P(...p, z), [x2, y2] = P(...q, z); floors.push({x1, y1, x2, y2}); }
    faces.push({points: pts([P(...p), P(...q), P(...q, h), P(...p, h)]), shade, floors});
  });
  const top = base.map(p => P(...p, h));
  const inset = corners(cx, cy, w, d, rot, 4).map(p => P(...p, h));
  // A green tiled roof: a ridge along the long side.
  const along = w >= d, half = (along ? d : w) / 2 - 2;
  const ridge = corners(cx, cy, along ? w - 6 : half, along ? half : d - 6, rot).map(p => P(...p, h + 4));
  // Shadow: the footprint pushed toward the lower right, longer for taller buildings.
  const sx = h * 0.45, sy = h * 0.55;
  const shadow = pts(hull([...base, ...base.map(([x, y]) => [x + sx, y + sy])]));
  return {kind: "building", key: `b${id}`, id, depth: cy + d / 2, faces, top: pts(top), inset: pts(inset), ridge: pts(ridge), roof, mat, shadow,
    label: P(cx, cy, h), big: w >= 30 && d >= 24};
}

function scatter() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return TREES.flatMap(([x, y, sx, sy, n], c) => Array.from({length: n}, (_, k) => {
    const tx = x + (rnd() * 2 - 1) * sx, ty = y + (rnd() * 2 - 1) * sy;
    const [px, py] = P(tx, ty);
    return {kind: "tree", key: `t${c}-${k}`, x: px, y: py, r: 4 + rnd() * 3.5, depth: ty};
  }));
}

// Everything that stands up, sorted back to front.
const SCENE = [...Object.entries(BUILDINGS).map(([id, b]) => building(Number(id), b)), ...scatter()]
  .sort((a, b) => a.depth - b.depth);
SCENE.filter(i => i.kind === "building").forEach((b, k) => { b.order = k; });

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
        <ul className="map-legend" aria-label="Map legend">
          <li><i className="pin-dot open"/>Open</li>
          <li><i className="pin-dot working"/>Being repaired</li>
          <li><i className="pin-dot hot"/>High priority</li>
        </ul>
      </div>
      <div className="map-body">
        <div className="map-canvas" ref={canvas}>
          <svg viewBox={`20 ${-TOP} 960 ${650 * K + TOP + 6}`} role="img" aria-label="Map of Tongmyong University. Buildings with open reports have a pin with the number of reports." preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--map-hill-1)"/><stop offset="1" stopColor="var(--map-hill-2)"/></linearGradient>
              <pattern id="trees" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="5" cy="6" r="3.2" fill="var(--map-tree)"/><circle cx="14" cy="14" r="2.6" fill="var(--map-tree)"/></pattern>
              <radialGradient id="crown" cx=".35" cy=".3" r=".75"><stop offset="0" stopColor="var(--tree-hi)"/><stop offset="1" stopColor="var(--tree-lo)"/></radialGradient>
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
              <circle cx="380" cy="425" r="16" className="map-roundabout"/>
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
              <rect x="610" y="266" width="68" height="38" rx="5" transform="rotate(24 644 285)" className="map-neighbour"/>
              {/* building shadows fall to the lower right */}
              {SCENE.filter(i => i.kind === "building").map(b => <polygon key={`s${b.id}`} points={b.shadow} className="map-shadow" style={{"--d": `${b.order * 35}ms`}}/>)}
            </g>
            {/* Buildings and trees, back to front so nearer ones cover farther ones */}
            {SCENE.map(item => item.kind === "tree"
              ? <g key={item.key} className="map-tree" transform={`translate(${item.x} ${item.y})`}>
                  <ellipse cx="3" cy="1" rx={item.r} ry={item.r * K * .7} className="map-tree-shadow"/>
                  <rect x="-1" y={-item.r - 3} width="2" height={item.r + 3} className="map-trunk"/>
                  <circle cy={-item.r - 4} r={item.r} fill="url(#crown)"/>
                </g>
              : (() => {
                  const n = item.id, b = counts[n];
                  return (
                    <g key={item.key} className={`map-building mat-${item.mat} ${b ? `has-${tone(b)}` : ""} ${selected === n ? "selected" : ""}`}
                      style={{"--d": `${item.order * 35}ms`}} onClick={() => pick(n)}>
                      {item.faces.map((f, k) => <polygon key={k} points={f.points} className={`wall ${f.shade}`}/>)}
                      {item.faces.map((f, k) => f.floors.map((l, j) => <line key={`${k}-${j}`} {...l} className="floor-line"/>))}
                      <polygon points={item.top} className={`top roof-${item.roof}`}/>
                      {item.roof === "green" ? <polygon points={item.ridge} className="roof-ridge"/> : <polygon points={item.inset} className="roof-inset"/>}
                      {item.big && <text x={item.label[0]} y={item.label[1] + 4} textAnchor="middle" className="map-number">{n}</text>}
                    </g>
                  );
                })())}
            {LANDMARKS.map(([en, ko, x, y]) => <text key={en} x={x} y={y * K} className="map-landmark" textAnchor="middle" translate="no">{lang === "ko" ? ko : en}</text>)}
            {/* pins stand on the roof */}
            {Object.entries(counts).map(([id, b]) => {
              const p = ALL[id]; if (!p) return null;
              const [, , x, y] = p;
              const top = y * K - (LOOK[id]?.[0] || 0);
              return (
                <g key={`pin-${id}`} className={`map-pin ${tone(b)} ${selected === Number(id) ? "selected" : ""}`} transform={`translate(${x} ${top - 2}) scale(${pinScale})`} onClick={() => pick(Number(id))}>
                  {b.high > 0 && <circle cy="-14" r="16" className="pin-pulse"/>}
                  <path d="M0 0 L-8 -14 A14 14 0 1 1 8 -14 Z" className="pin-body"/>
                  <text y="-17" textAnchor="middle" className="pin-count">{b.open}</text>
                </g>
              );
            })}
          </svg>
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
