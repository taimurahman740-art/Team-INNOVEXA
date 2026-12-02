"""Tongmyong University buildings for the campus map.

Numbers and names follow the university's official campus map (tu.ac.kr). Reports
store the building as free text, so a report is placed on the map by matching that
text (and its location) against each building's names and common short forms.
Text that matches no building is counted as "other places" and never guessed.
"""
import re

# number: (English name, Korean name, extra aliases)
BUILDINGS: dict[int, tuple[str, str, tuple[str, ...]]] = {
    1: ("University Main Office Building", "대학본관", ("main office", "main building", "university headquarters", "administration building", "business hall", "본관", "대학본부", "경영관")),
    2: ("Health and Welfare Building", "보건복지관", ("health and welfare", "보건복지", "social sciences", "사회과학관")),
    3: ("Architecture and Design Building", "건축디자인관", ("architecture and design", "architecture & design", "design building", "건축디자인", "건축·디자인")),
    4: ("Graduate School", "대학원", ("graduate school", "graduate building")),
    5: ("Architectural Engineering Practice Building", "건축공학실습동", ("architectural engineering", "건축공학실습")),
    6: ("Student Union", "학생회관", ("student union", "student center", "student centre")),
    7: ("Tongmyong Stadium", "동명스타디움", ("stadium", "스타디움")),
    8: ("Student Welfare Building", "학생복지관", ("student welfare", "학생복지")),
    9: ("Tongmyong Student Residence Hall 2", "동명생활관 2호관", ("residence hall 2", "dormitory 2", "dorm 2", "생활관2", "생활관(2", "2호관")),
    10: ("Tongmyong University Library", "중앙도서관", ("library", "도서관")),
    11: ("Tongmyong Hall (TU Hall)", "동명관", ("tongmyong hall", "tu hall")),
    # The older illustrated map names some buildings differently; both names place a report here.
    12: ("Companion Animal Studies Building", "반려동물관", ("companion animal", "반려동물", "engineering building 1", "제1공학관")),
    13: ("ICT Building 2", "ICT 2관", ("ict2", "ict building2", "engineering building 2", "제2공학관")),
    14: ("ICT Building 3", "ICT 3관", ("ict3", "ict building3", "engineering building 3", "제3공학관")),
    15: ("ICT Building 1", "ICT 1관", ("ict1", "ict building1", "제1정보통신관", "information and communication building 1")),
    16: ("Professorial Research Building", "교수연구동", ("professorial research", "professor research", "교수연구", "제2정보통신관", "information and communication building 2")),
    17: ("BIC Academic Building", "국제대학관", ("bic academic", "international college academic", "국제대학관", "port logistics", "항만물류관")),
    19: ("BIC Main Office Building", "국제대학 본관", ("bic main", "international college main", "국제대학본관", "prime홍보관")),
    20: ("Rest Area (Convenience Store)", "쉼터(편의점)", ("convenience store", "rest area", "편의점", "쉼터")),
    21: ("International Industry-University Cooperation Center", "국제산학협력관", ("industry-university", "rotc", "국제산학협력", "학생군사관")),
    22: ("Gaonnuri Student Lounge", "가온누리", ("gaonnuri", "가온누리")),
    24: ("Do-ing Building", "창의인재관", ("do-ing", "doing building", "창의인재", "offshore plant", "해양플랜트")),
    26: ("Yongma Square", "용마광장", ("yongma", "용마광장")),
    32: ("Track and Field", "대운동장", ("track and field", "playground", "운동장")),
    36: ("Sports Facilities", "종합체육시설", ("sports facilit", "gym", "체육관", "종합체육")),
    39: ("Shuttle Bus Stop", "순환버스정류장", ("bus stop", "shuttle", "버스정류장")),
    41: ("Student Store (Convenience Store)", "학생휴게점(편의점)", ("student store", "학생휴게점(편의점")),
    42: ("Student Lounge Cafe", "학생휴게점(카페)", ("student lounge", "cafe", "카페", "학생휴게점(cafe", "휴게점")),
    45: ("Sports Facility Management Building", "체육시설관리동", ("sports facility management", "체육시설관리")),
    43: ("Tongmyong Student Residence Hall 1", "동명생활관 1호관", ("residence hall 1", "dormitory 1", "dorm 1", "생활관1", "생활관(1", "1호관")),
    46: ("Green Startup Town", "그린스타트업타운", ("green startup", "그린스타트업")),
    47: ("University Animal Hospital", "대학동물병원", ("animal hospital", "동물병원")),
    48: ("Startup Hub", "창업거점지구", ("startup hub", "창업거점")),
}


def _norm(text: str) -> str:
    return re.sub(r"[\s#·\-_.]+", "", (text or "").casefold())


# Longest names first, so "국제대학 본관" wins over "본관" and "ICT 1관" over "1호관".
_ALIASES = sorted(
    ((_norm(name), number) for number, (en, ko, extra) in BUILDINGS.items() for name in (en, ko, *extra)),
    key=lambda pair: -len(pair[0]),
)


def match_building(*texts: str | None) -> int | None:
    """Official building number for a report's building/location text, or None."""
    for text in texts:
        t = _norm(text or "")
        if not t:
            continue
        for alias, number in _ALIASES:
            if alias and alias in t:
                return number
    return None


def campus_summary(issues) -> dict:
    """Open-report counts per building for the public map. Only counts leave the server."""
    buildings: dict[int, dict] = {}
    other = 0
    for issue in issues:
        if issue.status not in ("Submitted", "In Progress"):
            continue
        number = match_building(issue.building, issue.location)
        if number is None:
            other += 1
            continue
        b = buildings.setdefault(number, {"id": number, "open": 0, "in_progress": 0, "high": 0, "categories": {}})
        b["open"] += 1
        b["in_progress"] += issue.status == "In Progress"
        b["high"] += issue.priority == "High"
        b["categories"][issue.category] = b["categories"].get(issue.category, 0) + 1
    return {"buildings": sorted(buildings.values(), key=lambda b: b["id"]), "other_open": other}
