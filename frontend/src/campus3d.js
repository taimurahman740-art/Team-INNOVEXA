// The campus in 3D, drawn as plain SVG shapes.
//
// Each building is modelled from photos of the real campus: its parts (wings, towers,
// glass blocks), wall material, window pattern and roof. The ground plan is tilted
// (y squashed by K) and every part is extruded upward, then everything is painted
// back to front. All coordinates are in the map's 1000 x 650 plan.
import {BUILDINGS, TREES} from "./campusMap.js";

export const K = 0.66;   // how flat the ground looks; 1 would be straight down
export const P = (x, y, z = 0) => [x, y * K - z];
const pts = list => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => list.reduce((h, q) => { while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); return h; }, []);
  return [...half(p).slice(0, -1), ...half([...p].reverse()).slice(0, -1)];
}

/** Corners of a w x d rectangle centred on (cx, cy), turned by rot degrees, clockwise on screen. */
export function corners(cx, cy, w, d, rot) {
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}

function octagon(cx, cy, r) {
  return Array.from({length: 8}, (_, k) => { const a = (k / 8) * Math.PI * 2 - Math.PI / 2 + Math.PI / 8; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
}

// ---------------------------------------------------------------------------
// Building models, from the official campus map and photos of each building.
// A part: {dx, dy, w, d, h, z0?, rot?, mat, win, roof, shape?}
//   mat:  white | cream | glass | red | yellow | brick | grey | concrete
//   win:  rows (window rows per floor) | glass (curtain wall) | strips (tall blue strips) | slits | none
//   roof: flat | green (hip roof of green tiles) | blue (hanok hip roof) | slab (thin overhanging slab) | eaves (wide flat eaves) | none
// Heights are in map units, about 5 per floor.
// ---------------------------------------------------------------------------
const box = (w, d, h, mat = "white", win = "rows", roof = "flat", extra = {}) => ({dx: 0, dy: 0, w, d, h, mat, win, roof, ...extra});

export const MODELS = {
  // The main office: a tall V of two angled wings with a glass spine and a green crown.
  1: [
    box(30, 22, 62, "white", "rows", "green", {dx: -15, dy: -6, rot: 24}),
    box(30, 22, 62, "white", "rows", "green", {dx: 15, dy: -6, rot: -24}),
    box(16, 18, 66, "glass", "glass", "flat", {dy: -2}),
    {dx: 0, dy: -2, w: 8, d: 8, h: 8, z0: 66, mat: "glass", win: "none", roof: "green", shape: "octagon"},
    box(58, 16, 12, "white", "rows", "flat", {dy: 26}),
  ],
  2: [box(78, 36, 26, "white", "rows", "green")],
  // Architecture and Design: white block, glass corner block on top.
  3: [box(52, 46, 30, "white", "rows", "flat", {dx: 9}), box(20, 46, 34, "glass", "glass", "flat", {dx: -25})],
  4: [box(52, 44, 24, "white", "rows", "green")],
  5: [box(38, 40, 20, "white", "rows", "flat")],
  6: [box(34, 46, 22, "white", "rows", "flat")],
  // Stadium: a long low grandstand with a white roof canopy.
  7: [box(88, 18, 10, "concrete", "slits", "flat", {dy: -12}), box(88, 10, 2, "white", "none", "slab", {dy: -12, z0: 14})],
  // Student Welfare: white, a red stair tower and a yellow frame.
  8: [box(26, 52, 30, "white", "rows", "flat", {dx: -7}), box(10, 52, 30, "yellow", "rows", "flat", {dx: -1}), box(12, 22, 36, "red", "slits", "flat", {dx: 12, dy: 10})],
  9: [box(36, 34, 38, "white", "rows", "flat")],
  // Library: a glass cube under a floating white canopy.
  10: [box(56, 40, 26, "glass", "glass", "flat"), box(66, 48, 2, "white", "none", "slab", {z0: 28})],
  // Tongmyong Hall: wide double eaves and a blue hanok porch.
  11: [box(54, 36, 22, "white", "slits", "eaves"), box(24, 8, 8, "white", "none", "blue", {dy: 22})],
  12: [box(54, 38, 22, "cream", "rows", "green")],
  13: [box(54, 38, 22, "cream", "rows", "green")],
  14: [box(58, 40, 22, "cream", "rows", "green")],
  15: [box(58, 38, 26, "white", "rows", "green")],
  16: [box(38, 38, 16, "cream", "rows", "green")],
  17: [box(52, 30, 16, "cream", "rows", "green")],
  19: [box(24, 20, 10, "cream", "rows", "green")],
  20: [box(22, 20, 6, "cream", "none", "green")],
  21: [box(68, 36, 20, "white", "rows", "green")],
  // Gaonnuri: red frame around glass.
  22: [box(44, 28, 16, "red", "rows", "flat"), box(28, 10, 12, "glass", "glass", "flat", {dy: 12})],
  // Do-ing Building: warm brick with tall blue window strips.
  24: [box(58, 40, 32, "brick", "strips", "flat")],
  36: [box(56, 28, 10, "white", "rows", "flat")],
  42: [box(18, 16, 6, "cream", "none", "green")],
  43: [box(40, 26, 20, "white", "rows", "flat")],
  46: [box(50, 42, 26, "white", "rows", "flat")],
  47: [box(48, 44, 32, "white", "rows", "flat")],
  48: [box(54, 34, 24, "white", "rows", "flat")],
};

// The technical high school next door is on campus land but is not part of the university:
// drawn plainly, with no number and no pin.
const NEIGHBOURS = [{key: "hs", cx: 644, cy: 285, rot: 24, parts: [box(70, 38, 22, "grey", "rows", "green")]}];
const GATE = [{key: "gate1", cx: 366, cy: 508, rot: 0, parts: [box(5, 5, 16, "concrete", "none", "flat", {dx: -16}), box(5, 5, 16, "concrete", "none", "flat", {dx: 16})]}];

/** Height of a building's roof, for its pin. */
export function roofHeight(id) {
  const parts = MODELS[id];
  return parts ? Math.max(...parts.map(p => (p.z0 || 0) + p.h)) + 2 : 0;
}

// ---------------------------------------------------------------------------
// Geometry: one part → painted shapes
// ---------------------------------------------------------------------------
const shadeOf = nx => (nx < -0.35 ? "lit" : nx > 0.35 ? "dark" : "mid");

function walls(base, z0, z1, mat, win) {
  const out = [];
  base.forEach((p, i) => {
    const q = base[(i + 1) % base.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    if (!len) return;
    const nx = dy / len, ny = -dx / len;
    if (ny <= 0.02) return;                                // faces away from the viewer
    const shade = shadeOf(nx);
    out.push({t: "poly", p: pts([P(...p, z0), P(...q, z0), P(...q, z1), P(...p, z1)]), c: `wall m-${mat} ${shade}`});
    const h = z1 - z0;
    let d = "";
    const quad = (t1, t2, za, zb) => {
      const a = lerp(p, q, t1), b = lerp(p, q, t2);
      const c = [P(...a, za), P(...b, za), P(...b, zb), P(...a, zb)];
      d += `M${c.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
    };
    if (win === "rows" && h >= 8) {
      const cols = Math.max(1, Math.floor(len / 7));
      for (let z = z0 + 4; z + 3 < z1 - 1.5; z += 5) for (let k = 0; k < cols; k++) quad((k + 0.25) / cols, (k + 0.75) / cols, z, z + 2.6);
    } else if (win === "strips") {
      const cols = Math.max(1, Math.floor(len / 9));
      for (let k = 0; k < cols; k++) quad((k + 0.38) / cols, (k + 0.62) / cols, z0 + 3, z1 - 2);
    } else if (win === "slits") {
      const cols = Math.max(1, Math.floor(len / 10));
      for (let z = z0 + 4; z + 4 < z1; z += 6) for (let k = 0; k < cols; k++) quad((k + 0.42) / cols, (k + 0.58) / cols, z, z + 3.5);
    } else if (win === "glass") {
      // curtain wall: mullions and floor lines
      const cols = Math.max(1, Math.floor(len / 6));
      for (let k = 1; k < cols; k++) { const a = lerp(p, q, k / cols); const [x1, y1] = P(...a, z0), [x2, y2] = P(...a, z1); d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`; }
      for (let z = z0 + 5; z < z1; z += 5) { const [x1, y1] = P(...p, z), [x2, y2] = P(...q, z); d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`; }
    }
    if (d) out.push({t: "path", d, c: win === "glass" ? "mullion" : win === "strips" ? "win strip" : `win ${shade}`});
  });
  return out;
}

function hipRoof(cx, cy, w, d, rot, z, rise, kind) {
  // Overhang a little, ridge along the long side, four sloped faces painted back to front.
  const W = w + 3, D = d + 3, along = W >= D, half = (along ? D : W) / 2;
  const local = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  const ridge = along ? [[-W / 2 + half, 0], [W / 2 - half, 0]] : [[0, -D / 2 + half], [0, D / 2 - half]];
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const to = ([x, y]) => [cx + x * c - y * s, cy + x * s + y * c];
  const [c0, c1, c2, c3] = local.map(to), [r0, r1] = ridge.map(to);
  const faces = along
    ? [[c0, c1, r1, r0], [c1, c2, r1], [c2, c3, r0, r1], [c3, c0, r0]]
    : [[c0, c1, r0], [c1, c2, r1, r0], [c2, c3, r1], [c3, c0, r0, r1]];
  return faces.map(f => {
    const zs = f.map(p => (p === r0 || p === r1 ? z + rise : z));
    const cyc = f.reduce((a, p) => a + p[1], 0) / f.length;
    const cxc = f.reduce((a, p) => a + p[0], 0) / f.length;
    const nx = cxc - cx, ny = cyc - cy, n = Math.hypot(nx, ny) || 1;
    const shade = ny / n > 0.5 ? "mid" : nx / n > 0.5 ? "dark" : nx / n < -0.5 ? "lit" : "top";
    return {depth: cyc, s: {t: "poly", p: pts(f.map((p, k) => P(...p, zs[k]))), c: `roof r-${kind} ${shade}`}};
  }).sort((a, b) => a.depth - b.depth).map(f => f.s);
}

function part(cx, cy, rot, pt) {
  const r = rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const px = cx + pt.dx * c - pt.dy * s, py = cy + pt.dx * s + pt.dy * c, prot = rot + (pt.rot || 0);
  const z0 = pt.z0 || 0, z1 = z0 + pt.h;
  const base = pt.shape === "octagon" ? octagon(px, py, pt.w / 2) : corners(px, py, pt.w, pt.d, prot);
  const shapes = [];
  if (pt.roof === "slab") {
    // a thin slab: its front edge and its top
    shapes.push(...walls(base, z0, z1, "white", "none").map(s => ({...s, c: "slab-edge"})));
    shapes.push({t: "poly", p: pts(base.map(p => P(...p, z1))), c: "slab-top"});
    return {depth: py, shapes, base, top: z1};
  }
  shapes.push(...walls(base, z0, z1, pt.mat, pt.win));
  if (pt.roof === "green" || pt.roof === "blue") {
    if (pt.shape === "octagon") shapes.push({t: "poly", p: pts(base.map(p => P(...p, z1))), c: `roof r-${pt.roof} top`});
    else shapes.push(...hipRoof(px, py, pt.w, pt.d, prot, z1, Math.min(pt.w, pt.d) * 0.22 + 2, pt.roof));
  } else if (pt.roof === "eaves") {
    // two wide flat eaves, like Tongmyong Hall's
    shapes.push({t: "poly", p: pts(base.map(p => P(...p, z1))), c: `top m-${pt.mat}`});
    for (const [grow, z] of [[10, z1 - 7], [8, z1]]) {
      const slab = corners(px, py, pt.w + grow, pt.d + grow, prot);
      shapes.push(...walls(slab, z, z + 2.5, "white", "none").map(s => ({...s, c: "eave-edge"})));
      shapes.push({t: "poly", p: pts(slab.map(p => P(...p, z + 2.5))), c: "eave-top"});
    }
  } else {
    shapes.push({t: "poly", p: pts(base.map(p => P(...p, z1))), c: `top m-${pt.mat}`});
    if (pt.w >= 20 && pt.d >= 16 && pt.mat !== "glass") {
      const inner = corners(px, py, pt.w - 6, pt.d - 6, prot);
      shapes.push({t: "poly", p: pts(inner.map(p => P(...p, z1))), c: "roof-inset"});
    }
  }
  return {depth: py, shapes, base, top: z1};
}

function model(key, cx, cy, rot, parts, extra) {
  const built = parts.map(p => part(cx, cy, rot, p)).sort((a, b) => a.depth - b.depth || a.top - b.top);
  const tall = Math.max(...built.map(b => b.top));
  const footprint = built.flatMap(b => b.base);
  const sx = tall * 0.45, sy = tall * 0.55;
  return {kind: "building", key, depth: cy + 20, shapes: built.flatMap(b => b.shapes),
    shadow: pts(hull([...footprint, ...footprint.map(([x, y]) => [x + sx, y + sy])])), label: P(cx, cy, tall), ...extra};
}

// ---------------------------------------------------------------------------
// Trees: green ones in clusters, pink cherry blossoms along the main road.
// ---------------------------------------------------------------------------
function trees() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out = TREES.flatMap(([x, y, sx, sy, n], c) => Array.from({length: n}, (_, k) => {
    const tx = x + (rnd() * 2 - 1) * sx, ty = y + (rnd() * 2 - 1) * sy;
    return {tx, ty, r: 4 + rnd() * 3.5, pink: rnd() < 0.25};
  }));
  // Cherry trees line the road from Gate 1 up to the library, as in spring photos of the campus.
  const road = [[366, 540], [370, 470], [380, 425], [388, 360], [394, 318]];
  for (let i = 0; i < road.length - 1; i++) {
    const [a, b] = [road[i], road[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
    for (let t = 0; t < len; t += 17) {
      const [x, y] = lerp(a, b, t / len);
      if (Math.hypot(x - 380, y - 425) < 26) continue;        // keep the fountain circle clear
      for (const side of [-1, 1]) out.push({tx: x + nx * 13 * side, ty: y + ny * 13 * side, r: 4.5 + rnd() * 1.5, pink: true});
    }
  }
  return out.map((t, k) => {
    const [x, y] = P(t.tx, t.ty);
    return {kind: "tree", key: `t${k}`, x, y, r: t.r, pink: t.pink, depth: t.ty};
  });
}

// Everything that stands up, sorted back to front.
export const SCENE = [
  ...Object.entries(BUILDINGS).map(([id, [, , cx, cy, , , rot]]) => model(`b${id}`, cx, cy, rot, MODELS[id] || [box(30, 24, 16)], {id: Number(id)})),
  ...NEIGHBOURS.map(n => model(n.key, n.cx, n.cy, n.rot, n.parts, {neighbour: true})),
  ...GATE.map(g => model(g.key, g.cx, g.cy, g.rot, g.parts, {structure: true})),
  ...trees(),
].sort((a, b) => a.depth - b.depth);
SCENE.filter(i => i.kind === "building").forEach((b, k) => { b.order = k; });
