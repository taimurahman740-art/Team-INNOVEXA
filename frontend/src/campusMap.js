// Tongmyong University campus, drawn as an original simplified map.
// Building numbers, names and rough positions follow the university's official campus map
// (tu.ac.kr); the drawing itself is ours. Coordinates are in a 1000 x 650 view box,
// north at the top: the hills on the north side, Gate 1 at the bottom.

// id: [English, Korean, cx, cy, width, height, rotation]
export const BUILDINGS = {
  1: ["University Main Office Building", "대학본관", 252, 165, 66, 78, 0],
  2: ["Health and Welfare Building", "보건복지관", 346, 186, 78, 36, -8],
  3: ["Architecture and Design Building", "건축디자인관", 172, 300, 70, 46, 22],
  4: ["Graduate School", "대학원", 352, 243, 52, 44, 14],
  5: ["Architectural Engineering Practice Building", "건축공학실습동", 66, 372, 38, 40, 0],
  6: ["Student Union", "학생회관", 92, 405, 34, 46, 0],
  7: ["Tongmyong Stadium", "동명스타디움", 162, 430, 88, 44, 14],
  8: ["Student Welfare Building", "학생복지관", 441, 172, 40, 52, 0],
  9: ["Residence Hall 2", "동명생활관 2호관", 418, 140, 36, 34, 0],
  10: ["Tongmyong University Library", "중앙도서관", 478, 122, 62, 44, 0],
  11: ["Tongmyong Hall", "동명관", 620, 84, 54, 42, 26],
  12: ["Companion Animal Studies Building", "반려동물관", 664, 134, 54, 38, 28],
  13: ["ICT Building 2", "ICT 2관", 711, 184, 54, 38, 28],
  14: ["ICT Building 3", "ICT 3관", 757, 224, 58, 40, 28],
  15: ["ICT Building 1", "ICT 1관", 561, 132, 58, 38, 0],
  16: ["Professorial Research Building", "교수연구동", 555, 186, 38, 38, 24],
  17: ["BIC Academic Building", "국제대학관", 611, 236, 52, 30, 22],
  19: ["BIC Main Office Building", "국제대학 본관", 632, 205, 24, 20, 22],
  20: ["Rest Area (Convenience Store)", "쉼터(편의점)", 574, 238, 22, 20, 22],
  21: ["International Industry-University Cooperation Center", "국제산학협력관", 719, 398, 68, 36, 24],
  22: ["Gaonnuri Student Lounge", "가온누리", 434, 233, 44, 28, 0],
  24: ["Do-ing Building", "창의인재관", 242, 346, 58, 40, 0],
  36: ["Sports Facilities", "종합체육시설", 522, 318, 56, 28, 0],
  42: ["Student Lounge Cafe", "학생휴게점(카페)", 384, 214, 18, 16, 0],
  43: ["Residence Hall 1", "동명생활관 1호관", 628, 38, 40, 26, 0],
  46: ["Green Startup Town", "그린스타트업타운", 826, 202, 50, 42, 16],
  47: ["University Animal Hospital", "대학동물병원", 729, 111, 48, 44, 16],
  48: ["Startup Hub", "창업거점지구", 866, 160, 54, 34, 16],
};

// Open places that are also reportable (a broken bench on the square, a light on the track).
export const PLACES = {
  26: ["Yongma Square", "용마광장", 589, 188, 20],
  32: ["Track and Field", "대운동장", 489, 206, 0],
  39: ["Shuttle Bus Stop", "순환버스정류장", 505, 277, 0],
};

export const LANDMARKS = [
  // [label (en), label (ko), x, y]
  ["Gate 1", "제1정문", 366, 515],
  ["Gate 3", "제3정문", 738, 312],
  ["Majitrak", "마지뜨락", 545, 505],
];

export const ROADS = [
  // Gate 1 up the central road to the library, then along the hillside to the west.
  "M366 650 L370 520 L380 425 L388 360 L396 300 L410 250 L440 196 L470 160 L520 112 L470 96 L420 82 L350 96 L290 120 L220 170 L170 230 L130 300 L100 350",
  // The circle at the gate to the main office.
  "M380 425 L320 372 L290 330 L276 296 L268 240",
  // East side: from the library along the ICT buildings to Gate 3.
  "M520 112 L590 140 L640 180 L690 232 L726 300 L760 340 L820 300 L900 240",
  // Gate circle east to Gate 3.
  "M380 425 L470 420 L580 410 L680 376 L726 300",
  // Inner road beside the track.
  "M540 112 L540 200 L548 300 L560 410",
  // To the startup and animal hospital buildings.
  "M640 180 L700 150 L760 150 L840 190",
];

export function buildingName(id, lang) {
  const b = BUILDINGS[id] || PLACES[id];
  if (!b) return "";
  return lang === "ko" ? b[1] : b[0];
}

/** Names offered in the report form, both languages, so the map can place the report. */
export function buildingOptions() {
  return Object.values({...BUILDINGS, ...PLACES}).flatMap(([en, ko]) => [en, ko]);
}
