"""Historical resolution times (input for feature 5).

For a new report, how long did similar reports take to resolve? "Similar" falls
back from the same building and category, to the same category, to all reports.
A group counts only with at least MIN_SAMPLES resolved reports, so one odd
report does not set the value. Times come from real status-history timestamps:
created -> first Resolved/Closed.
"""
from statistics import median

MIN_SAMPLES = 3


def _utc_hours(start, end) -> float | None:
    if start is None or end is None:
        return None
    from .escalation import utc
    hours = (utc(end) - utc(start)).total_seconds() / 3600
    return hours if hours >= 0 else None


def resolution_table(rows: list[dict]) -> dict:
    """rows: {category, building, created_at, resolved_at} -> {key: (median_hours, count)}."""
    groups: dict = {}
    for r in rows:
        hours = _utc_hours(r.get("created_at"), r.get("resolved_at"))
        if hours is None:
            continue
        building = (r.get("building") or "").strip().lower()
        keys = [("c", r["category"]), ("all",)]
        if building:
            keys.insert(0, ("bc", building, r["category"]))
        for key in keys:
            groups.setdefault(key, []).append(hours)
    return {k: (round(median(v), 2), len(v)) for k, v in groups.items() if len(v) >= MIN_SAMPLES}


def lookup(table: dict, category: str, building: str | None) -> tuple[float | None, str, int]:
    """(median_hours, scope, count) for the most specific group with enough data, else (None, "none", 0)."""
    b = (building or "").strip().lower()
    for key, scope in ((("bc", b, category), "building and category"), (("c", category), "category"), (("all",), "all reports")):
        if key[0] == "bc" and not b:
            continue
        if key in table:
            hours, count = table[key]
            return hours, scope, count
    return None, "none", 0


def load_resolution_table(db) -> dict:
    """Read resolved reports from the database (read-only)."""
    from sqlalchemy import func, select
    from .models import Issue, IssueStatusHistory
    resolved = dict(db.execute(
        select(IssueStatusHistory.issue_id, func.min(IssueStatusHistory.changed_at))
        .where(IssueStatusHistory.new_status.in_(["Resolved", "Closed"]))
        .group_by(IssueStatusHistory.issue_id)
    ).all())
    if not resolved:
        return {}
    issues = db.execute(select(Issue.id, Issue.category, Issue.building, Issue.created_at).where(Issue.id.in_(list(resolved)), Issue.is_hidden.is_(False))).all()
    return resolution_table([{"category": i.category, "building": i.building, "created_at": i.created_at, "resolved_at": resolved[i.id]} for i in issues])
