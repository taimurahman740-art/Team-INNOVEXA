from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["Facility", "Electrical", "Plumbing", "HVAC", "IT", "Cleaning", "Safety", "Other"]
HazardKey = Literal["fire_smoke", "flooding", "earthquake_damage", "landslide", "storm_damage", "snow_ice", "gas_chemical", "exposed_wiring", "electrical_burn", "water_electrical", "collapse", "blocked_exit", "fire_equipment", "structural_crack", "falling_object", "construction_hazard", "sharps_biohazard", "vehicle_accident", "water_pooling", "broken_glass", "fall_hazard", "mould"]
Priority = Literal["Low", "Medium", "High"]
Status = Literal["Submitted", "In Progress", "Resolved", "Closed"]
StaffRole = Literal["admin", "staff"]
Department = Literal["Electrical Maintenance", "Plumbing Maintenance", "Cleaning Services", "Campus Safety", "Facilities Maintenance", "HVAC Maintenance", "IT Infrastructure", "Campus Administration"]

class ImageHazard(BaseModel):
    model_config = ConfigDict(extra="ignore")
    key: HazardKey
    label: str = Field(max_length=80)
    score: float = Field(ge=0, le=1)
    risk_points: int = Field(default=0, ge=0, le=5)
    type: str | None = Field(default=None, max_length=20)
    emergency: bool = False
    # Where the hazard is in the photo: [ymin, xmin, ymax, xmax], 0-1000. Shown as a tag on the photo.
    box: list[int] | None = Field(default=None, min_length=4, max_length=4)


class ImageAnalysis(BaseModel):
    """Result of /issues/image-classification, sent back with the report.

    It is advisory: it can raise risk or suggest a category, and the reporter can
    edit everything it suggests. It can never lower the keyword safety risk.
    """
    model_config = ConfigDict(extra="ignore")
    category: Category
    score: float = Field(ge=0, le=1)
    category_scores: dict[Category, float] | None = None
    hazard: ImageHazard | None = None
    other_hazards: list[ImageHazard] | None = None
    needs_more_info: bool = False
    suggested_title: str | None = Field(default=None, max_length=120)
    suggested_description: str | None = Field(default=None, max_length=600)
    model: str | None = Field(default=None, max_length=120)
    issue_box: list[int] | None = Field(default=None, min_length=4, max_length=4)


class IssueCreate(BaseModel):
    # Title and description may be left empty when a photo is attached (image-only report).
    title: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=3000)
    location: str = Field(min_length=2, max_length=180)
    building: str | None = Field(default=None, max_length=80)
    floor: str | None = Field(default=None, max_length=20)
    room: str | None = Field(default=None, max_length=40)
    equipment: str | None = Field(default=None, max_length=80)
    # None or "Other" means "let INNOVEXA decide".
    category: Category | None = None
    priority: Priority | None = None
    image_data: str | None = Field(default=None, max_length=2_800_000)
    image_analysis: ImageAnalysis | None = None

    @model_validator(mode="after")
    def text_required_without_photo(self):
        if not self.image_data:
            if len((self.title or "").strip()) < 3:
                raise ValueError("Enter a title of at least 3 characters, or attach a photo.")
            if len((self.description or "").strip()) < 5:
                raise ValueError("Enter a description of at least 5 characters, or attach a photo.")
        return self
class ImageClassificationRequest(BaseModel):
    image_data: str = Field(min_length=30, max_length=2_800_000)
class IssueStatusUpdate(BaseModel):
    status: Status
    # Optional work note saved with the update (for example, what was repaired).
    resolution_note: str | None = Field(default=None, max_length=2000)
    # Optional photo of the finished repair, shown to the reporter next to their own photo.
    resolution_image: str | None = Field(default=None, max_length=2_800_000)


class MeTooRequest(BaseModel):
    """"Me too" from a student who sees the same problem. The device id is random and anonymous."""
    device_id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


class MeTooRead(BaseModel):
    count: int
    joined: bool
    priority: str


class FixFeedbackRequest(BaseModel):
    """The reporter answers "Is it really fixed?" on their tracking page, after staff mark it resolved."""
    fixed: bool
    note: str | None = Field(default=None, max_length=300)


class FixFeedbackRead(BaseModel):
    status: str
    fixed: bool
class IssueCategoryUpdate(BaseModel):
    """Staff correct a report's category; the department follows from it."""
    category: Category
    reason: str | None = Field(default=None, max_length=200)


class IssueVisibilityUpdate(BaseModel):
    """Admins hide a test or spam report (or show it again). Nothing is deleted."""
    hidden: bool
    reason: str | None = Field(default=None, max_length=200)


class PriorityConfirm(BaseModel):
    priority: Priority
class DuplicateReview(BaseModel):
    decision: Literal["duplicate", "not_duplicate"]
    duplicate_of: int | None = Field(default=None, ge=1)
class IssueAssignmentUpdate(BaseModel):
    staff_user_id: int | None = Field(default=None, ge=1)
class StaffLogin(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)
class StaffBootstrap(BaseModel):
    bootstrap_key: str = Field(min_length=1, max_length=256)
    email: str = Field(min_length=3, max_length=254)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=12, max_length=200)
    department: Department = "Campus Administration"
class StaffUserCreate(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=12, max_length=200)
    department: Department
    role: StaffRole = "staff"
class ResponseTargetRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    priority: Priority
    start_within_minutes: int
    resolve_within_minutes: int
    auto_escalate: bool
    updated_at: datetime | None = None
    updated_by: str | None = None
class ResponseTargetUpdate(BaseModel):
    priority: Priority
    # 15 minutes to 30 days; resolving cannot be due before starting.
    start_within_minutes: int = Field(ge=15, le=43200)
    resolve_within_minutes: int = Field(ge=15, le=43200)
    auto_escalate: bool
    @model_validator(mode="after")
    def resolve_after_start(self):
        if self.resolve_within_minutes < self.start_within_minutes:
            raise ValueError("The resolve target must be at least as long as the start target.")
        return self
class ResponseTargetsUpdate(BaseModel):
    targets: list[ResponseTargetUpdate] = Field(min_length=1, max_length=3)
class EscalationRead(BaseModel):
    id: int
    issue_id: int
    kind: str
    priority: str
    target_minutes: int
    reason: str
    escalated_to: str
    created_at: datetime
    acknowledged_at: datetime | None = None
    acknowledged_by: str | None = None
    issue_title: str
    issue_status: str
    issue_department: str | None = None
    issue_location: str | None = None
class StaffUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str
    department: str
    role: str
    is_active: bool
    created_at: datetime
class StaffTokenRead(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: StaffUserRead
class StaffSetupStatus(BaseModel):
    setup_available: bool
class IssueRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    description: str
    category: str
    priority: str
    status: str
    location: str
    department: str | None = None
    assigned_staff_id: int | None = None
    # Photos are not sent in lists (they are large); staff fetch them with GET /issues/{id}/photos.
    has_photo: bool = False
    has_resolution_image: bool = False
    classification_confidence: float | None = None
    risk_score: int = 0
    risk_level: str = "Low"
    risk_reasons: list[str] = Field(default_factory=list)
    tracking_code: str | None = None
    building: str | None = None
    equipment: str | None = None
    resolution_note: str | None = None
    ai_analysis: dict | None = None
    is_hidden: bool = False
    created_at: datetime
class IssuePhotosRead(BaseModel):
    """The two photos of one report, fetched only when staff open it."""
    image_data: str | None = None
    resolution_image: str | None = None
class IssuePublicRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    category: str
    priority: str
    status: str
    department: str | None = None
    created_at: datetime
    me_too: int = 0
class IssueStatusHistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    issue_id: int
    old_status: str | None = None
    new_status: str
    changed_at: datetime
    changed_by: str
class IssueTrackingEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    old_status: str | None = None
    new_status: str
    changed_at: datetime
class IssueTrackingRead(BaseModel):
    tracking_code: str
    title: str
    category: str
    priority: str
    status: str
    department: str | None = None
    created_at: datetime
    history: list[IssueTrackingEventRead] = Field(default_factory=list)
    # Parcel-style tracking: who has it, when similar reports were usually fixed, before and after photos.
    assigned: bool = False
    me_too: int = 0
    expected_hours: float | None = None
    expected_basis: str | None = None
    photo: str | None = None
    resolution_image: str | None = None
    has_photo: bool = False
    has_resolution_image: bool = False
    # The reporter's latest answer to "Is it really fixed?": {"result": "fixed"|"broken", "at": ...}. No note here.
    fix_feedback: dict | None = None


class CampusBuildingRead(BaseModel):
    id: int
    open: int
    in_progress: int
    high: int
    categories: dict[str, int]


class CampusMapRead(BaseModel):
    buildings: list[CampusBuildingRead]
    other_open: int
