// Korean / English for the whole interface.
//
// How it works: components are written in English. When Korean is chosen, a small
// translator rewrites the interface text in the page (text, placeholders, labels)
// from the dictionary below, and keeps doing so as React updates the page. Only the
// text nodes' own values change, so React keeps working normally.
//
// Never translated: what people typed (form fields), report titles, descriptions,
// locations and names (no dictionary entry matches them), and anything inside an
// element marked translate="no".

export const LANG_KEY = "innovexa-lang";

// The languages offered, each named in its own language.
export const LANGUAGES = [["en", "English"], ["ko", "한국어"], ["zh", "中文"], ["ne", "नेपाली"], ["bn", "বাংলা"], ["vi", "Tiếng Việt"]];
const CODES = LANGUAGES.map(([c]) => c);

export function initialLang() {
  try { const saved = localStorage.getItem(LANG_KEY); if (CODES.includes(saved)) return saved; } catch { /* storage unavailable */ }
  const nav = (navigator.language || "").toLowerCase().slice(0, 2);
  return CODES.includes(nav) ? nav : "en";
}

const CATEGORY = {Facility: "시설", Electrical: "전기", Plumbing: "배관", HVAC: "냉난방", "IT Infrastructure": "IT 인프라", IT: "IT 인프라", Cleaning: "청소", Safety: "안전", Other: "기타"};
const DEPARTMENT = {
  "Electrical Maintenance": "전기 유지보수팀", "Plumbing Maintenance": "배관 유지보수팀", "HVAC Maintenance": "냉난방 유지보수팀",
  "IT Infrastructure": "IT 인프라팀", "Facilities Maintenance": "시설 유지보수팀", "Cleaning Services": "청소 서비스팀",
  "Campus Safety": "캠퍼스 안전팀", "Campus Administration": "캠퍼스 행정팀",
};
const STATUS = {Submitted: "접수됨", "In Progress": "처리 중", Resolved: "해결됨", Closed: "종료됨"};
const LEVEL = {High: "높음", Medium: "보통", Low: "낮음", high: "높음", medium: "보통", low: "낮음"};
const HAZARD = {
  "Fire or smoke": "화재 또는 연기", Flooding: "침수", "Earthquake damage": "지진 피해", "Landslide, rockfall or sinkhole": "산사태·낙석·싱크홀",
  "Storm or wind damage": "폭풍·강풍 피해", "Snow or ice": "눈 또는 결빙", "Gas or chemical hazard": "가스·화학물질 위험",
  "Exposed electrical wiring": "노출된 전선", "Sparking or burnt electrical equipment": "스파크·탄 전기 설비", "Water near electrical equipment": "전기 설비 근처의 물",
  "Collapsed ceiling, wall or floor": "천장·벽·바닥 붕괴", "Blocked emergency exit": "막힌 비상구", "Fire safety equipment missing or damaged": "소방 설비 누락·파손",
  "Structural crack": "구조물 균열", "Object that could fall": "낙하 위험 물체", "Unguarded hole or construction hazard": "보호되지 않은 구멍·공사 위험",
  "Needles or biohazard waste": "주사바늘·생물학적 폐기물", "Vehicle accident": "차량 사고", "Water pooling on the floor": "바닥에 고인 물",
  "Broken glass": "깨진 유리", "Trip or fall hazard": "걸림·추락 위험", "Mould or damp": "곰팡이·습기",
};
const MONTHS = {Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12};

export const KO = {
  ...CATEGORY, ...DEPARTMENT, ...STATUS, ...LEVEL,
  ...Object.fromEntries(Object.entries(HAZARD).flatMap(([en, ko]) => [[en, ko], [en.toLowerCase(), ko]])),
  // Navigation and shell
  "Smart Campus": "스마트 캠퍼스", Campus: "캠퍼스", Maintenance: "유지보수", Administration: "관리", About: "정보", Staff: "직원",
  Overview: "개요", "Report an issue": "문제 신고", "My reports": "내 신고", "Track a report": "신고 조회", Notifications: "알림",
  "Staff sign in": "직원 로그인", "System overview": "시스템 개요", "Staff dashboard": "직원 대시보드", "Assigned tasks": "배정된 작업",
  "Department queue": "부서 대기열", "All issues": "전체 이슈", "Admin overview": "관리자 개요", "All reports": "전체 신고",
  Analytics: "분석", "Recurring problems": "반복 문제", Escalations: "에스컬레이션", "Staff management": "직원 관리",
  Menu: "메뉴", "Workspace navigation": "작업 공간 메뉴", "Team INNOVEXA": "팀 INNOVEXA", "Tongmyong University": "동명대학교",
  "For immediate danger, contact campus security or emergency services. This system is not an emergency service.": "긴급한 위험은 캠퍼스 보안팀이나 119에 바로 연락하세요. 이 시스템은 긴급 신고 서비스가 아닙니다.",
  "For immediate danger, contact campus security directly.": "긴급한 위험은 캠퍼스 보안팀에 바로 연락하세요.",
  "INNOVEXA Smart Campus Facility and Issue Management System": "INNOVEXA 스마트 캠퍼스 시설·이슈 관리 시스템",
  "Tongmyong University capstone prototype": "동명대학교 캡스톤 프로토타입",
  "Backend connected": "서버 연결됨", "Connecting…": "연결 중…", "Demo mode": "데모 모드", "Delete this report": "이 신고 삭제", "Delete this report?": "이 신고를 삭제할까요?", "Delete report": "신고 삭제", "The report, its photos, status history and alerts are removed from the database, which frees space. The reporter's tracking code will stop working.": "신고와 사진, 상태 기록, 알림이 데이터베이스에서 삭제되어 공간이 확보됩니다. 신고자의 조회 코드는 더 이상 작동하지 않습니다.", "To keep it but take it out of lists and statistics, use Hide this report instead.": "보관하면서 목록과 통계에서만 빼려면 이 신고 숨기기를 사용하세요.", "Could not delete the report.": "신고를 삭제하지 못했습니다.", "Test or spam reports kept out of lists and statistics. Delete them to free database space.": "목록과 통계에서 제외된 테스트 또는 스팸 신고입니다. 삭제하면 데이터베이스 공간이 확보됩니다.", "See more": "더 보기", "Show less": "간단히 보기", "Delete": "삭제", "Delete this account?": "이 계정을 삭제할까요?", "Delete account": "계정 삭제", "This cannot be undone.": "되돌릴 수 없습니다.", "They can no longer sign in, and reports assigned to them become unassigned. Their past updates stay in the report history.": "더 이상 로그인할 수 없으며, 배정된 신고는 미배정으로 바뀝니다. 지난 업데이트는 신고 기록에 남습니다.", "To keep the account for later, use Deactivate instead.": "나중을 위해 계정을 남겨두려면 비활성화를 사용하세요.", "Account deleted.": "계정이 삭제되었습니다.", "Could not delete account.": "계정을 삭제하지 못했습니다.", "You cannot delete your own administrator account.": "자신의 관리자 계정은 삭제할 수 없습니다.", "The last active administrator cannot be deleted.": "마지막 활성 관리자는 삭제할 수 없습니다.", "Dashboard": "대시보드", "A task is not fixed. The reporter says it is still broken.": "작업이 해결되지 않았습니다. 신고자가 아직 고장 났다고 합니다.", "Get a notification when a task comes back not fixed": "작업이 미해결로 돌아오면 알림 받기", "Not fixed": "미해결", "Open tasks": "작업 열기", "You confirmed the problem is fixed.": "문제가 해결되었다고 확인하셨습니다.", "Reopened": "다시 열림", "You said it is still broken. The maintenance team has been told.": "아직 고장 났다고 알려주셨습니다. 유지보수팀에 전달되었습니다.", "Thank you for confirming. This report is closed.": "확인해 주셔서 감사합니다. 이 신고는 종료되었습니다.", "Reopened. The team has been told it is still broken.": "다시 열렸습니다. 아직 고장 났다고 팀에 전달되었습니다.", "Is it really fixed?": "정말 해결되었나요?", "Staff marked this report as resolved. Please check and tell us.": "담당자가 이 신고를 해결됨으로 표시했습니다. 확인 후 알려주세요.", "What is still wrong?": "아직 어떤 문제가 있나요?", "e.g. The light still flickers at night": "예: 밤에 아직 조명이 깜빡여요", "Reopen report": "신고 다시 열기", "Yes, fixed": "네, 해결됐어요", "Still broken": "아직 고장이에요", "Could not send your answer. Try again.": "답변을 보내지 못했습니다. 다시 시도해 주세요.", "You can answer once staff mark the report as resolved.": "담당자가 해결됨으로 표시한 후에 답변할 수 있습니다.", "Reopened by the reporter": "신고자가 다시 열었습니다", "They say it is still broken.": "아직 고장 났다고 합니다.", "Reporter says it is still broken.": "신고자가 아직 고장 났다고 알렸습니다.", "Reporter feedback": "신고자 피드백", "After a report is resolved, the reporter is asked: Is it really fixed?": "신고가 해결되면 신고자에게 정말 해결되었는지 묻습니다.", "No answers yet. They appear once reporters confirm or reopen resolved reports.": "아직 답변이 없습니다. 신고자가 확인하거나 다시 열면 표시됩니다.", "Fixed first time": "한 번에 해결", "Answered reports": "답변한 신고", "Reporters who replied": "답변한 신고자", "Times a reporter said it was still broken": "신고자가 아직 고장이라고 한 횟수", Appearance: "화면 모드", Auto: "자동", Light: "라이트", Dark: "다크", "Report issue": "문제 신고", "Dismiss notification": "알림 닫기",
  "Connected: reports are loaded from the database.": "연결됨: 데이터베이스에서 신고를 불러왔습니다.",
  "The campus server is waking up or unreachable. Sample records are shown until it answers; the app keeps trying.": "캠퍼스 서버가 깨어나는 중이거나 연결할 수 없습니다. 응답할 때까지 예시 데이터를 보여 주며, 계속 다시 시도합니다.",
  "Demo mode: connect the backend to save reports.": "데모 모드: 신고를 저장하려면 서버에 연결하세요.",
  "You are offline. Check your internet connection.": "오프라인 상태입니다. 인터넷 연결을 확인하세요.", "Internet connection restored.": "인터넷 연결이 복구되었습니다.",
  // Overview
  "Facility issues reported across campus and their current status.": "캠퍼스 전체에서 신고된 시설 문제와 현재 상태입니다.",
  "Spotted something broken or unsafe?": "고장 나거나 위험한 것을 발견했나요?",
  "Report it with a photo or a short description. INNOVEXA routes it to the right maintenance team, and you can follow it with a tracking code.": "사진이나 짧은 설명으로 신고하세요. INNOVEXA가 알맞은 유지보수팀에 전달하고, 조회 코드로 진행 상황을 확인할 수 있습니다.",
  "Total reports": "전체 신고", "All visible records": "표시된 모든 기록", Open: "미해결", "Awaiting resolution": "해결 대기 중",
  "Being processed": "처리 중", "Work in progress": "작업 진행 중", "Resolved or closed": "해결 또는 종료", "Recent activity": "최근 활동",
  "The latest reports on campus.": "캠퍼스의 최신 신고입니다.", "All campus reports": "캠퍼스 전체 신고",
  "Locations, photos and descriptions are visible to authorised staff only.": "위치, 사진, 설명은 권한이 있는 직원만 볼 수 있습니다.",
  Refresh: "새로고침", All: "전체", "Search reports": "신고 검색", "Search by title, category or department": "제목, 분류 또는 부서로 검색",
  "Filter by status": "상태로 필터", "Most recently reported first.": "최근 신고 순.", reports: "건", Track: "조회",
  "No reports yet": "아직 신고가 없습니다", "When someone reports a facility issue, it appears here with its status.": "시설 문제가 신고되면 상태와 함께 여기에 표시됩니다.",
  "No reports match these filters": "조건에 맞는 신고가 없습니다", "Try a different search term or status.": "다른 검색어나 상태를 선택해 보세요.", "Clear filters": "필터 지우기",
  "just now": "방금", "Demo record": "예시 기록",
  // Report form
  "Add a photo, a description, or both. Staff review every report.": "사진, 설명 또는 둘 다 추가하세요. 모든 신고는 직원이 검토합니다.",
  Close: "닫기", Photo: "사진", "Add a photo": "사진 추가",
  "A clear photo can be enough on its own. INNOVEXA suggests the issue, hazard, priority and department for you to review.": "선명한 사진 한 장이면 충분할 수 있습니다. INNOVEXA가 문제 유형, 위험 요소, 우선순위, 담당 부서를 제안하면 확인만 하세요.",
  "Take photo": "사진 촬영", "Choose file": "파일 선택", "Take photo with camera": "카메라로 사진 촬영", "Choose photo file": "사진 파일 선택",
  "Or drag a photo here. Any size; large photos are shrunk automatically.": "또는 사진을 여기로 끌어 놓으세요. 크기 제한이 없으며 큰 사진은 자동으로 줄어듭니다.",
  "Take a photo": "사진 촬영", "Close camera": "카메라 닫기", "Camera preview": "카메라 미리보기", "Starting the camera…": "카메라를 켜는 중…",
  "Switch camera": "카메라 전환", Cancel: "취소",
  "Camera access is blocked. Allow the camera for this site in your browser settings, or choose a file instead.": "카메라 접근이 차단되었습니다. 브라우저 설정에서 이 사이트의 카메라를 허용하거나 파일을 선택하세요.",
  "No camera could be opened on this device. Choose a file instead.": "이 기기에서 카메라를 열 수 없습니다. 대신 파일을 선택하세요.",
  "The picture could not be taken. Try again or choose a file.": "사진을 찍지 못했습니다. 다시 시도하거나 파일을 선택하세요.",
  "Report details": "신고 내용", "Issue title": "제목", Description: "설명", Category: "분류", "Auto-detect (recommended)": "자동 분류 (권장)",
  Location: "위치", Building: "건물", Floor: "층", "Room or area": "호실 또는 구역", Equipment: "장비", optional: "선택 사항",
  "e.g. Broken classroom light": "예: 강의실 조명 고장", "e.g. Engineering Building": "예: 공학관", "e.g. 2": "예: 2", "e.g. 204": "예: 204",
  "e.g. Projector, air conditioner": "예: 프로젝터, 에어컨", "What is wrong, and is anyone at risk?": "무엇이 문제이고, 위험한 사람이 있나요?",
  "Filled from the photo. Edit anything that is wrong.": "사진에서 채운 내용입니다. 틀린 부분은 고쳐 주세요.",
  "Submit report": "신고 제출", "Please wait…": "잠시만 기다려 주세요…", "Remove photo": "사진 삭제", "Selected report attachment": "선택한 첨부 사진",
  "Photo analysis": "사진 분석", "AI suggestion": "AI 제안", "Analyzing photo for issue type and visible hazards…": "문제 유형과 보이는 위험 요소를 분석하는 중…",
  "Predicted issue": "예상 문제", "Match strength": "일치 정도", "Strong match": "높은 일치", "Moderate match": "보통 일치", "Visible hazard": "보이는 위험 요소",
  "None detected": "감지되지 않음", "Suggested severity": "제안 심각도", "Suggested priority": "제안 우선순위", Department: "담당 부서",
  "Other possibilities:": "다른 가능성:", Use: "사용", "as category": "분류로 지정",
  "Zero-shot vision-language model, not trained on campus photos. Match strength is the model’s own stated certainty, not a measured accuracy. Hazards are confirmed by staff.": "캠퍼스 사진으로 학습하지 않은 제로샷 비전-언어 모델입니다. 일치 정도는 모델이 밝힌 확신도이며 측정된 정확도가 아닙니다. 위험 요소는 직원이 확인합니다.",
  "The photo is not clear enough to identify the problem. Please add a short title and description.": "사진만으로는 문제를 알아보기 어렵습니다. 짧은 제목과 설명을 추가해 주세요.",
  "The photo is not clear enough. Please add a short title and description.": "사진이 선명하지 않습니다. 짧은 제목과 설명을 추가해 주세요.",
  "This photo does not look like a campus facility problem. If something is wrong, please add a short title and description.": "캠퍼스 시설 문제로 보이지 않는 사진입니다. 문제가 있다면 짧은 제목과 설명을 추가해 주세요.",
  "Image recognition is temporarily unavailable. You can still choose a category manually.": "이미지 인식을 일시적으로 사용할 수 없습니다. 분류는 직접 선택할 수 있습니다.",
  "Image recognition is unavailable.": "이미지 인식을 사용할 수 없습니다.", "Describe the issue and choose a category instead.": "문제를 설명하고 분류를 직접 선택하세요.",
  "Possible emergency: if anyone is in danger, call 119 or campus security now.": "긴급 상황일 수 있습니다. 위험한 사람이 있다면 지금 119나 캠퍼스 보안팀에 연락하세요.",
  "Staff will confirm it on site.": "직원이 현장에서 확인합니다.", "Empty fields were filled from the photo.": "빈 칸은 사진을 바탕으로 채웠습니다.", "Review them before submitting.": "제출하기 전에 확인하세요.",
  "Suggested from the photo. Please review before submitting.": "사진을 바탕으로 제안한 내용입니다. 제출하기 전에 확인하세요.",
  "Discard this report? What you entered will be lost.": "이 신고를 취소할까요? 입력한 내용이 사라집니다.",
  "Could not save the report. Check that the campus server is reachable, then try again.": "신고를 저장하지 못했습니다. 캠퍼스 서버에 연결되는지 확인한 뒤 다시 시도하세요.",
  "Choose a photo (an image file).": "사진(이미지 파일)을 선택하세요.", "This photo could not be read. Try another photo.": "이 사진을 읽을 수 없습니다. 다른 사진을 선택하세요.",
  "This photo format is not supported here. Take a screenshot of it or save it as JPEG, then try again.": "지원하지 않는 사진 형식입니다. 화면을 캡처하거나 JPEG로 저장한 뒤 다시 시도하세요.",
  "This photo is too detailed to send. Try a different photo.": "사진이 너무 커서 보낼 수 없습니다. 다른 사진을 선택하세요.",
  // Confirmation and tracking
  "Report submitted": "신고 완료", "Keep this tracking code to follow progress. It is also saved under My reports on this device.": "진행 상황을 확인하려면 이 조회 코드를 보관하세요. 이 기기의 내 신고에도 저장됩니다.",
  "Copy code": "코드 복사", Issue: "문제", Priority: "우선순위", Status: "상태", Done: "완료", "Track this report": "이 신고 조회",
  "Check progress with the tracking code you received.": "받은 조회 코드로 진행 상황을 확인하세요.", "Find your report": "신고 찾기",
  "Your code starts with INX- and was shown after you submitted.": "코드는 INX-로 시작하며 제출 후에 표시되었습니다.",
  "Enter the tracking code you received after submitting your report.": "신고 후 받은 조회 코드를 입력하세요.", "Report tracking code": "신고 조회 코드",
  "Track report": "조회", "Report progress": "처리 진행 상황", "Report progress timeline": "처리 진행 과정", "In progress": "처리 중", Reported: "신고일",
  "Status history": "상태 기록", "Report summary": "신고 요약",
  "Could not find this report. Check the tracking code and try again.": "신고를 찾을 수 없습니다. 조회 코드를 확인하고 다시 시도하세요.",
  "Follow the reports you submitted from this device.": "이 기기에서 제출한 신고를 확인하세요.",
  "Reports submitted from this device. Statuses are loaded live from the campus server.": "이 기기에서 제출한 신고입니다. 상태는 캠퍼스 서버에서 실시간으로 불러옵니다.",
  "No reports from this device yet": "이 기기에서 제출한 신고가 아직 없습니다",
  "After you submit a report, it appears here so you can follow it without an account. If you used another device, use Track a report with your code.": "신고를 제출하면 여기에 표시되어 계정 없이 확인할 수 있습니다. 다른 기기에서 신고했다면 신고 조회에서 코드를 입력하세요.", "Create a report": "신고하기",
  "Updates on your reports.": "내 신고 소식입니다.", "Status changes on reports submitted from this device.": "이 기기에서 제출한 신고의 상태 변경입니다.",
  "No new updates on your reports.": "새 소식이 없습니다.", "You are up to date": "모두 확인했습니다", "Mark all as read": "모두 읽음으로 표시", "View all": "전체 보기",
  "When staff start or resolve one of your reports, the update appears here.": "직원이 내 신고 작업을 시작하거나 해결하면 여기에 표시됩니다.",
  "Email and push notifications are not part of this prototype. Updates appear here and under the bell.": "이메일·푸시 알림은 이 프로토타입에 포함되지 않습니다. 소식은 여기와 종 모양 아이콘에 표시됩니다.",
  // Staff sign-in and account
  "Use your individual staff account. Each account belongs to one department.": "개인 직원 계정으로 로그인하세요. 각 계정은 하나의 부서에 속합니다.",
  Email: "이메일", Password: "비밀번호", "Sign in": "로그인", "Sign out": "로그아웃",
  "Shared staff keys are no longer accepted. Ask your administrator for an account.": "공용 직원 키는 더 이상 사용할 수 없습니다. 관리자에게 계정을 요청하세요.",
  "Staff sign-in failed.": "직원 로그인에 실패했습니다.", "Staff sign-in needs the campus server": "직원 로그인에는 캠퍼스 서버가 필요합니다",
  "The backend is not reachable, so protected tasks cannot load. Reports shown elsewhere are demo records.": "서버에 연결할 수 없어 보호된 작업을 불러올 수 없습니다. 다른 화면의 신고는 예시 데이터입니다.",
  "Your session has expired. Please sign in again.": "로그인이 만료되었습니다. 다시 로그인하세요.",
  "Your account": "내 계정", "Your staff account.": "내 직원 계정입니다.", "Current password": "현재 비밀번호", "New password (at least 12 characters)": "새 비밀번호 (12자 이상)",
  "New password (minimum 12 characters)": "새 비밀번호 (최소 12자)", "Update password": "비밀번호 변경", "Changing your password signs you out.": "비밀번호를 바꾸면 로그아웃됩니다.",
  "Your password was changed. Please sign in again.": "비밀번호가 변경되었습니다. 다시 로그인하세요.", "Your password was reset. Please sign in again.": "비밀번호가 재설정되었습니다. 다시 로그인하세요.",
  "Password must be at least 12 characters.": "비밀번호는 12자 이상이어야 합니다.", "Could not change password.": "비밀번호를 변경하지 못했습니다.",
  "Initial administrator setup": "최초 관리자 설정", "Create the first administrator": "첫 관리자 만들기", "Administrator name": "관리자 이름",
  "One-time setup key": "1회용 설정 키", "Create administrator": "관리자 만들기",
  "This one-time step creates the administrator account. It needs the setup key from the server configuration.": "관리자 계정을 만드는 1회성 단계입니다. 서버 설정의 설정 키가 필요합니다.",
  "Could not check staff account setup.": "직원 계정 설정을 확인하지 못했습니다.",
  // Staff workspace
  "Your department's work at a glance.": "부서 업무를 한눈에 봅니다.", "Assigned to you": "나에게 배정됨", "Open and assigned": "미해결·배정됨",
  Pending: "대기", "Not started yet": "아직 시작 안 함", "Work started": "작업 시작됨", "High priority": "우선순위 높음", "Medium priority": "우선순위 보통", "Low priority": "우선순위 낮음",
  "High severity": "심각도 높음", "Medium severity": "심각도 보통", "Low severity": "심각도 낮음",
  "Open, handle first": "미해결, 먼저 처리", Overdue: "기한 초과", "Past a response target": "대응 목표 시간 초과",
  "High-priority open tasks": "우선순위 높은 미해결 작업", "High priority, oldest first.": "우선순위 높음, 오래된 순.", "All tasks": "전체 작업",
  "No high-priority tasks open": "우선순위 높은 미해결 작업이 없습니다", "Latest resolved reports": "최근 해결된 신고", "No resolved reports yet": "아직 해결된 신고가 없습니다",
  "Department tasks": "부서 작업", "Every report routed to your department.": "부서로 배정된 모든 신고입니다.",
  "Every report on campus. Assign, start and resolve from here.": "캠퍼스의 모든 신고입니다. 여기서 배정, 시작, 해결할 수 있습니다.",
  "Open reports an administrator assigned to you.": "관리자가 나에게 배정한 미해결 신고입니다.", "Reports assigned to you.": "나에게 배정된 신고입니다.",
  "Search ID, title, location": "ID, 제목, 위치 검색", "Search tasks": "작업 검색", "All open": "미해결 전체", "All statuses": "모든 상태", Sort: "정렬",
  "Priority, then oldest": "우선순위, 오래된 순", "Newest first": "최신 순", "Oldest first": "오래된 순", ID: "ID", Severity: "심각도", Actions: "작업",
  Details: "상세 보기", "Start work": "작업 시작", "Mark resolved": "해결 완료", "Refresh tasks": "작업 새로고침", Unassigned: "미배정", You: "나", "Assign to": "배정 대상",
  "No open tasks": "미해결 작업이 없습니다", "No tasks match these filters": "조건에 맞는 작업이 없습니다", "Try a different search or filter.": "다른 검색어나 필터를 선택해 보세요.",
  "New reports for your department will appear here.": "부서의 새 신고가 여기에 표시됩니다.", "Nothing is assigned to you": "배정된 작업이 없습니다",
  "When an administrator assigns you a report, it appears here.": "관리자가 신고를 배정하면 여기에 표시됩니다.",
  "Possible duplicate": "중복 가능성", "Close details": "상세 닫기", "No photo attached": "첨부된 사진 없음", "Report attachment": "신고 첨부 사진",
  Submitted: "접수됨", Assigned: "배정", "Resolution note": "처리 메모", "Safety triage": "안전 분류", "No safety keywords found.": "안전 관련 키워드가 없습니다.",
  "Severity score": "심각도 점수", "of 10, from safety keywords": "/ 10, 안전 키워드 기준", "AI routing": "AI 배정", "Priority prediction": "우선순위 예측",
  "Confirm on site before closing the report.": "신고를 종료하기 전에 현장에서 확인하세요.",
  "Is this priority right? Confirming or correcting it helps the model learn from real reports.": "이 우선순위가 맞나요? 확인하거나 수정하면 모델이 실제 신고로 학습합니다.",
  "Confirm priority": "우선순위 확인", "Change priority": "우선순위 변경", "Update priority": "우선순위 수정", "Priority confirmed as": "우선순위 확정:",
  ". Confirmed reports are used when the model is retrained.": ". 확정된 신고는 모델을 다시 학습할 때 사용됩니다.",
  "The safety rules raised it to High.": "안전 규칙에 따라 높음으로 올렸습니다.", "The priority model was unavailable, so keyword rules were used.": "우선순위 모델을 사용할 수 없어 키워드 규칙을 사용했습니다.",
  "Text describes a service that is not working": "설명에 작동하지 않는 서비스가 언급됨",
  "Possible electrical danger": "전기 위험 가능성", "Possible fire, smoke, gas or explosion": "화재·연기·가스·폭발 가능성", "Possible injury or immediate danger": "부상 또는 즉각적인 위험 가능성",
  "Possible natural disaster damage": "자연재해 피해 가능성", "Possible structural danger": "구조물 위험 가능성", "Possible chemical or hazardous material": "화학물질·위험물 가능성",
  "Potential fall hazard": "추락 위험 가능성", "Potential physical hazard": "물리적 위험 가능성", "Blocked emergency exit or evacuation route": "막힌 비상구 또는 대피로",
  "Fire protection or emergency equipment unavailable": "소방·비상 설비 사용 불가", "Sharps or biohazard waste": "날카로운 물건·생물학적 폐기물", "Slippery snow or ice": "미끄러운 눈·결빙",
  "Water near an electrical fixture or equipment": "전기 설비 근처의 물", "Model unavailable; keyword rules used": "모델 사용 불가, 키워드 규칙 사용",
  "No resolution history for similar reports yet": "비슷한 신고의 해결 기록이 아직 없음", "building and category": "같은 건물·분류", "category": "같은 분류", "all reports": "전체 신고",
  "Duplicate check": "중복 확인", "Not a duplicate": "중복 아님", "Same problem as #": "같은 문제: #", "Reviewed: not a duplicate": "검토 완료: 중복 아님",
  ". The report stays open until someone resolves it.": ". 누군가 해결할 때까지 신고는 미해결로 유지됩니다.",
  "No similar open reports in the same department or building.": "같은 부서나 건물에 비슷한 미해결 신고가 없습니다.",
  "The similarity check could not run for this report.": "이 신고에는 유사도 확인을 실행하지 못했습니다.",
  "Duplicate check: not run (this report was submitted before duplicate detection was added).": "중복 확인: 실행 안 함 (중복 감지 기능 추가 전에 제출된 신고).",
  "Similar description": "비슷한 설명", "Very similar photo": "매우 비슷한 사진", "Similar description and photo in the same building": "같은 건물의 비슷한 설명과 사진", "Same building": "같은 건물",
  "Wrong team? Move this report": "담당이 틀렸나요? 이 신고 이동", "Correct category": "올바른 분류", "Reason (optional)": "사유 (선택)",
  "e.g. Water leak, not electrical": "예: 누수이며 전기 문제가 아님", "It will go to": "이동할 부서:", "Could not move the report.": "신고를 이동하지 못했습니다.",
  "Test or spam? Hide this report": "테스트·스팸인가요? 이 신고 숨기기", "Hide report": "신고 숨기기", "e.g. Test report": "예: 테스트 신고",
  "The report disappears from public and staff lists, statistics and alerts. It is not deleted: the reporter can still track it, and you can show it again from Hidden reports.": "신고가 공개 목록, 직원 목록, 통계, 알림에서 사라집니다. 삭제되지는 않으며, 신고자는 계속 조회할 수 있고 숨긴 신고에서 다시 표시할 수 있습니다.",
  "Hidden reports": "숨긴 신고", "Test or spam reports kept out of lists and statistics. Nothing was deleted.": "목록과 통계에서 제외한 테스트·스팸 신고입니다. 삭제된 것은 없습니다.",
  "Show again": "다시 표시", "Could not hide the report.": "신고를 숨기지 못했습니다.", "Could not show the report again.": "신고를 다시 표시하지 못했습니다.",
  "Resolution note (optional)": "처리 메모 (선택)", "What was repaired or replaced?": "무엇을 수리하거나 교체했나요?",
  "The reporter sees this status on their tracking page. If the photo showed a hazard, confirm it is safe first.": "신고자는 조회 페이지에서 이 상태를 봅니다. 사진에 위험 요소가 있었다면 먼저 안전한지 확인하세요.",
  "Response targets": "대응 목표 시간", "Time to start work": "작업 시작까지 시간", "Time to resolve": "해결까지 시간", "Work started after": "작업 시작까지 걸린 시간:", "Resolved after": "해결까지 걸린 시간:",
  "Could not update report.": "신고를 수정하지 못했습니다.", "Could not refresh tasks.": "작업을 새로고침하지 못했습니다.", "Could not load history.": "기록을 불러오지 못했습니다.",
  "Could not save the priority.": "우선순위를 저장하지 못했습니다.", "Could not save the duplicate review.": "중복 검토를 저장하지 못했습니다.", "Could not assign task.": "작업을 배정하지 못했습니다.",
  "Task assignment saved.": "작업 배정을 저장했습니다.", "Staff sections": "직원 메뉴", Tasks: "작업", Team: "팀", Account: "계정",
  // Admin
  "Campus summary": "캠퍼스 요약", "Campus-wide facility conditions.": "캠퍼스 전체 시설 상태입니다.", "Critical open": "긴급 미해결", "High priority, unresolved": "우선순위 높음, 미해결",
  "Critical unresolved": "긴급 미해결", "Avg. resolution": "평균 해결 시간", "No data": "데이터 없음", "Loading timing data": "시간 데이터를 불러오는 중",
  "Oldest open": "가장 오래된 미해결", "Escalation summary": "에스컬레이션 요약", "Open escalations": "미처리 에스컬레이션", "Escalated, not yet acknowledged": "에스컬레이션됨, 아직 확인 안 함",
  "Department workload": "부서별 업무량", "Open reports per department.": "부서별 미해결 신고입니다.", "Most reported categories": "신고가 많은 분류", "Last 4 weeks": "최근 4주",
  "Last 4 weeks compared with the 4 weeks before.": "최근 4주를 이전 4주와 비교했습니다.", "Previous 4 weeks": "이전 4주", "No change": "변화 없음",
  "Reports over time": "기간별 신고", "New reports per week, last 12 weeks.": "최근 12주간 주별 신규 신고.", "New reports per week, last 8 weeks.": "최근 8주간 주별 신규 신고.",
  "Issues by category": "분류별 이슈", "All reports.": "전체 신고.", "Issues by building": "건물별 이슈", "Top 8 buildings. Older reports use the first part of the location.": "상위 8개 건물. 오래된 신고는 위치의 앞부분을 사용합니다.",
  "Priority distribution": "우선순위 분포", "Resolution performance": "해결 성과", "Average resolution hours by department": "부서별 평균 해결 시간(시간)",
  "Average time from report to resolved, from status history.": "상태 기록으로 계산한 신고부터 해결까지 평균 시간입니다.", "reports, median": "건, 중앙값",
  "Trends, categories, buildings and response performance.": "추이, 분류, 건물, 대응 성과입니다.", "Charts appear once reports are submitted.": "신고가 들어오면 차트가 표시됩니다.",
  "No reports in the last 8 weeks.": "최근 8주간 신고가 없습니다.", "No reports in this period.": "이 기간에 신고가 없습니다.", "No data yet.": "아직 데이터가 없습니다.",
  "Not enough resolved reports yet": "해결된 신고가 아직 충분하지 않습니다", "No resolved reports with history yet.": "기록이 있는 해결 신고가 아직 없습니다.",
  "Repeated issues by category, building and location.": "분류, 건물, 위치별 반복 문제입니다.", "Buildings with recurring problems": "반복 문제가 있는 건물", "Repeated locations": "반복된 위치",
  "Same building and category reported": "같은 건물·분류로 신고됨", "Same exact location and category reported": "같은 위치·분류로 신고됨", "or more times.": "회 이상.",
  "Report IDs": "신고 번호", "No repeats found": "반복된 문제가 없습니다", "Category trend": "분류 추이",
  "Response targets, overdue reports and alerts.": "대응 목표 시간, 기한 초과 신고, 알림입니다.", "Open alerts": "미처리 알림", "Overdue reports": "기한 초과 신고",
  "Escalations recorded": "기록된 에스컬레이션", "All time": "전체 기간", "Check now": "지금 확인", "Acknowledge": "확인", Acknowledged: "확인됨", Escalated: "에스컬레이션됨",
  "Reports escalated to administrators automatically. Acknowledge one once someone is handling it.": "관리자에게 자동으로 에스컬레이션된 신고입니다. 담당자가 처리하기 시작하면 확인을 누르세요.",
  "Response-time breaches": "대응 시간 초과", "Open reports past their start or resolve target, any priority, most overdue first.": "시작 또는 해결 목표 시간을 넘긴 미해결 신고입니다. 가장 많이 늦은 순입니다.",
  Report: "신고", "Missed target": "놓친 목표", "Overdue by": "초과 시간", "Not started in time": "제때 시작되지 않음", "Not resolved in time": "제때 해결되지 않음",
  "Not started or resolved in time": "제때 시작·해결되지 않음", "Escalation history": "에스컬레이션 기록", "Every escalation raised, newest first.": "발생한 모든 에스컬레이션, 최신 순.",
  Raised: "발생", ". Raised": ". 발생", "How fast each priority must be started and resolved. Auto-escalate raises an alert to administrators when a target is missed.": "우선순위별로 작업을 시작하고 해결해야 하는 시간입니다. 자동 에스컬레이션을 켜면 목표를 놓쳤을 때 관리자에게 알림을 보냅니다.",
  "Start within (hours)": "시작 기한(시간)", "Resolve within (hours)": "해결 기한(시간)", "Auto-escalate": "자동 에스컬레이션", On: "켜짐", Off: "꺼짐", "Save targets": "목표 저장",
  "Response targets saved.": "대응 목표 시간을 저장했습니다.", "Could not save response targets.": "대응 목표 시간을 저장하지 못했습니다.",
  "Each target must be at least 15 minutes, at most 30 days, and resolving cannot be due before starting.": "각 목표는 15분 이상 30일 이하이며, 해결 기한이 시작 기한보다 빠를 수 없습니다.",
  "No open alerts": "미처리 알림이 없습니다", "No open escalation alerts.": "미처리 에스컬레이션 알림이 없습니다.", "No overdue reports": "기한 초과 신고가 없습니다",
  "Every open report is within its response targets.": "모든 미해결 신고가 대응 목표 시간 안에 있습니다.", "No escalations yet": "아직 에스컬레이션이 없습니다",
  "When an auto-escalate report misses its target, it is recorded here.": "자동 에스컬레이션 대상 신고가 목표를 놓치면 여기에 기록됩니다.",
  "Every escalated report has been acknowledged, or no report has missed an auto-escalate target.": "모든 에스컬레이션을 확인했거나, 자동 에스컬레이션 목표를 놓친 신고가 없습니다.",
  "Check complete. No new overdue reports to escalate.": "확인 완료. 새로 에스컬레이션할 기한 초과 신고가 없습니다.",
  "Could not acknowledge the escalation.": "에스컬레이션을 확인 처리하지 못했습니다.", "Could not run the escalation check.": "에스컬레이션 확인을 실행하지 못했습니다.",
  "Priority model": "우선순위 모델", "Random Forest that predicts priority for new reports, with the safety rules as a floor.": "새 신고의 우선순위를 예측하는 랜덤 포레스트이며, 안전 규칙을 최소 기준으로 사용합니다.",
  "Trained on": "학습 데이터", "Retrain model": "모델 다시 학습", Model: "모델", Result: "결과", "Confirmed by staff": "직원 확인", "Resolution history": "해결 기록", "Sample reports": "예시 신고",
  "Staff confirmations and resolved reports improve the model each time it is retrained. Retraining reads the database and changes no reports.": "직원이 확인한 우선순위와 해결된 신고로 다시 학습할 때마다 모델이 개선됩니다. 다시 학습해도 신고는 바뀌지 않습니다.",
  "Model status is not available.": "모델 상태를 확인할 수 없습니다.", "Could not retrain the priority model.": "우선순위 모델을 다시 학습하지 못했습니다.",
  "Create accounts and manage access.": "계정을 만들고 접근 권한을 관리합니다.", "Create staff account": "직원 계정 만들기", "Full name": "이름", Role: "역할",
  Administrator: "관리자", "Administrator, all departments": "관리자, 모든 부서", "Temporary password": "임시 비밀번호", "The new member signs in with this temporary password.": "새 직원은 이 임시 비밀번호로 로그인합니다.",
  "Create account": "계정 만들기", "Staff account created.": "직원 계정을 만들었습니다.", "Could not create account.": "계정을 만들지 못했습니다.", "Staff directory": "직원 목록",
  Name: "이름", Active: "활성", Deactivate: "비활성화", "Reset password": "비밀번호 재설정", "Could not update account.": "계정을 수정하지 못했습니다.", "Could not reset password.": "비밀번호를 재설정하지 못했습니다.",
  "They can no longer sign in. Their past status updates are kept. You can activate the account again later.": "더 이상 로그인할 수 없습니다. 지난 상태 변경 기록은 남으며, 나중에 계정을 다시 활성화할 수 있습니다.",
  "No staff accounts yet": "아직 직원 계정이 없습니다", "Create the first account with the form.": "양식으로 첫 계정을 만드세요.", accounts: "개 계정", Admin: "관리자", Change: "변경",
  "% of total)": "%)", ", administrator": ", 관리자", ", by": ", 처리자", by: "·", on: "·", to: "→", priority: "우선순위", severity: "심각도", system: "시스템", task: "건", tasks: "건",
  "Image recognition is temporarily unavailable.": "이미지 인식을 일시적으로 사용할 수 없습니다.", "You can still choose a category manually.": "분류는 직접 선택할 수 있습니다.",
  "Cannot reach the campus server. Check your internet connection and try again.": "캠퍼스 서버에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.",
  "The server took too long to respond. Please try again.": "서버 응답이 너무 늦습니다. 다시 시도하세요.", "Invalid input": "입력값이 올바르지 않습니다",
  "Discard changes": "변경 취소", "No critical reports open": "긴급 미해결 신고가 없습니다", "No open work": "미해결 작업이 없습니다",
  "No reports to analyse yet": "아직 분석할 신고가 없습니다", "No reports yet.": "아직 신고가 없습니다.", "No visible hazard": "보이는 위험 요소 없음",
  "Not loaded": "불러오지 않음", "Open dashboard": "대시보드 열기", "Reports per week": "주별 신고", "Set on submit": "제출 시 결정",
  "Set on submit from your description": "제출 시 설명을 바탕으로 결정", "Timing data is loading or unavailable.": "시간 데이터를 불러오는 중이거나 사용할 수 없습니다.",
  "Assessed by staff": "직원이 평가", "Being assigned": "배정 중", Created: "생성", Reason: "사유", "Report #": "신고 #", Reports: "신고",
  "Still open": "미해결", Student: "학생", "Student, Staff": "학생, 직원", "Staff, Admin": "직원, 관리자", "Students, staff, admins": "학생, 직원, 관리자",
  "Task summary": "작업 요약", "This dashboard": "이 대시보드", "Oldest first.": "오래된 순.", "Issue details": "이슈 상세", Escalation: "에스컬레이션",
  "Escalation alerts": "에스컬레이션 알림", "Search, assign and update any report.": "모든 신고를 검색, 배정, 수정합니다.", "Maintenance staff and administrators.": "유지보수 직원과 관리자.",
  "Reports, history, escalations": "신고, 기록, 에스컬레이션", "Report timestamps and status history": "신고 시각과 상태 기록", "Staff tasks and tracking codes": "직원 작업과 조회 코드",
  "Capabilities in this build": "이번 버전의 기능", "INNOVEXA web app": "INNOVEXA 웹 앱", "Phone or desktop browser": "휴대폰 또는 PC 브라우저",
  "HVAC (heating and cooling)": "냉난방(HVAC)",
  // Feature names and results (System overview)
  "Multimodal vision and text classification": "사진·텍스트 멀티모달 분류", "Automatic escalation and response-time management": "자동 에스컬레이션과 대응 시간 관리",
  "Maintenance dashboard and student status tracking": "유지보수 대시보드와 학생 처리 상황 조회", "Maintenance dashboard and student tracking": "유지보수 대시보드와 학생 조회",
  "Automatic maintenance-department routing": "유지보수 부서 자동 배정", "Automatic department routing": "부서 자동 배정",
  "Machine-learning priority prediction": "머신러닝 우선순위 예측", "Computer-vision hazard detection and severity": "컴퓨터 비전 위험 감지와 심각도",
  "Duplicate-ticket detection": "중복 신고 감지", "Duplicate detection": "중복 감지",
  "Administrator analytics and recurring-problem detection": "관리자 분석과 반복 문제 감지", "Administrator analytics and recurring problems": "관리자 분석과 반복 문제",
  "Photo and description combined; photo-only reports": "사진과 설명 결합, 사진만으로도 신고 가능", "Configurable targets, overdue detection, admin alerts and history": "목표 시간 설정, 기한 초과 감지, 관리자 알림과 기록",
  "Staff dashboards, task queues, status updates with resolution notes. Students track progress with a code, no account needed.": "직원 대시보드, 작업 대기열, 처리 메모가 있는 상태 변경. 학생은 계정 없이 코드로 진행 상황을 조회합니다.",
  "Category to department, with reason shown": "분류에 따라 부서 배정, 이유 표시", "Random Forest with a safety floor; learns from resolution history and staff-confirmed priorities": "안전 최소 기준이 있는 랜덤 포레스트, 해결 기록과 직원이 확인한 우선순위로 학습",
  "Zero-shot vision model, confirmed by staff": "제로샷 비전 모델, 직원 확인", "Text and photo similarity, flagged for staff review": "텍스트·사진 유사도, 직원 검토용 표시",
  "Trends, categories, buildings, priorities, resolution times and department workload from live data. Repeated problems grouped by building and location.": "실제 데이터로 추이, 분류, 건물, 우선순위, 해결 시간, 부서별 업무량을 보여 줍니다. 반복 문제는 건물과 위치별로 묶습니다.",
  "Configurable start and resolve targets per priority. Overdue reports are detected from real timestamps; high-priority misses are escalated to administrators with an alert and history.": "우선순위별로 시작·해결 목표 시간을 설정합니다. 실제 시각으로 기한 초과를 감지하고, 우선순위 높은 신고가 목표를 놓치면 알림과 기록을 남기며 관리자에게 에스컬레이션합니다.",
  "Photo and description probabilities are combined. A clear photo alone is enough; an unclear one prompts the student for a description.": "사진과 설명의 확률을 결합합니다. 선명한 사진만으로 충분하며, 불분명하면 학생에게 설명을 요청합니다.",
  "Each category maps to a department, including HVAC and IT Infrastructure. The routing reason is stored and shown to staff.": "각 분류는 냉난방과 IT 인프라를 포함한 부서에 연결됩니다. 배정 이유는 저장되어 직원에게 표시됩니다.",
  "Random Forest on category, safety risk, area traffic, service disruption and the resolution history of similar reports, with a safety floor. Staff confirm or correct priorities, and the model retrains on those real labels.": "분류, 안전 위험, 구역 이용량, 서비스 중단, 비슷한 신고의 해결 기록을 사용하는 랜덤 포레스트이며 안전 최소 기준이 있습니다. 직원이 우선순위를 확인하거나 고치면 그 실제 라벨로 모델을 다시 학습합니다.",
  "A zero-shot vision-language model checks photos for 22 natural and man-made hazards (for example fire, flooding, earthquake or storm damage, gas or chemical spills, exposed wiring, collapse, blocked exits) and lists up to three. A hazard raises the risk score; staff confirm it on site.": "제로샷 비전-언어 모델이 사진에서 자연·인공 위험 요소 22가지(예: 화재, 침수, 지진·폭풍 피해, 가스·화학물질 누출, 노출된 전선, 붕괴, 막힌 비상구)를 확인하고 최대 3개까지 보여 줍니다. 위험 요소는 위험 점수를 높이며, 직원이 현장에서 확인합니다.",
  "TF-IDF text cosine and photo feature cosine against open reports in the same department or building. Matches are flagged for staff review, never rejected.": "같은 부서나 건물의 미해결 신고와 TF-IDF 텍스트 코사인, 사진 특징 코사인 유사도를 비교합니다. 일치하는 신고는 직원 검토용으로 표시할 뿐 거부하지 않습니다.",
  "Architecture: students, staff and administrators use the React PWA, which calls the FastAPI backend on Render. The backend stores data in Neon PostgreSQL, runs the text, priority, duplicate and escalation models, and calls Google Gemini (Hugging Face as backup) for photo analysis.": "구조: 학생, 직원, 관리자는 React PWA를 사용하며, 이 앱은 Render의 FastAPI 백엔드를 호출합니다. 백엔드는 Neon PostgreSQL에 데이터를 저장하고, 텍스트·우선순위·중복·에스컬레이션 모델을 실행하며, 사진 분석에는 Google Gemini(백업: Hugging Face)를 호출합니다.",
  "Text classifier": "텍스트 분류기", "Multinomial Naive Bayes": "다항 나이브 베이즈", "14 paraphrased Tongmyong board posts and starter phrases": "동명대 게시판 글을 바꿔 쓴 14건과 기본 문구",
  "24 of 30 synthetic hold-out reports matched (macro F1 0.84)": "합성 검증 신고 30건 중 24건 일치 (매크로 F1 0.84)", "Tiny, mostly synthetic data; a baseline, not validated": "아주 작은, 대부분 합성된 데이터. 검증되지 않은 기준선",
  "Random Forest, 200 trees": "랜덤 포레스트, 트리 200개", "44 labelled sample reports (30 synthetic), plus staff-confirmed reports and resolution history as they accumulate": "라벨이 있는 예시 신고 44건(합성 30건)과, 쌓이는 직원 확인 신고와 해결 기록",
  "Accuracy 0.67 vs 0.64 for keyword rules; missed 40 vs 60 High reports of 110 held out": "정확도 0.67 (키워드 규칙 0.64). 검증용 높음 신고 110건 중 놓친 수 40건 (키워드 규칙 60건)",
  "Synthetic hold-out set, not real-world accuracy": "합성 검증 세트이며 실제 정확도가 아님", "Zero-shot vision-language model (Google Gemini; Hugging Face Gemma 4 / Qwen3-VL as backup)": "제로샷 비전-언어 모델 (Google Gemini, 백업: Hugging Face Gemma 4 / Qwen3-VL)",
  "No training; fixed list of categories and hazards in the prompt": "학습 없음. 프롬프트에 정해진 분류·위험 요소 목록", "Uncertain photos ask for a description instead of guessing": "불확실한 사진은 추측하지 않고 설명을 요청",
  "Not tuned on campus photos; staff confirm every hazard": "캠퍼스 사진으로 조정하지 않음. 모든 위험 요소는 직원이 확인", "TF-IDF and image-feature cosine similarity": "TF-IDF와 이미지 특징 코사인 유사도",
  "Calibrated on hand-made report and photo pairs": "직접 만든 신고·사진 쌍으로 보정", "Duplicates 0.27–0.52 vs different 0.00–0.04 (text); same scene 0.71 vs different 0.17 (photo)": "중복 0.27–0.52, 다른 신고 0.00–0.04 (텍스트). 같은 장면 0.71, 다른 장면 0.17 (사진)",
  "Photo check finds the same scene, not the same kind of fault": "사진 확인은 같은 종류의 고장이 아니라 같은 장면을 찾음", "Rule engine with configurable targets": "목표 시간을 설정할 수 있는 규칙 엔진",
  "Overdue detection and alerts verified by automated tests": "기한 초과 감지와 알림을 자동 테스트로 검증", "Runs when staff use the app (no background scheduler on the free hosting tier)": "직원이 앱을 사용할 때 실행 (무료 호스팅에는 백그라운드 스케줄러가 없음)",
  "Routing, priority model, duplicates, escalation": "배정, 우선순위 모델, 중복, 에스컬레이션", "React 18, Vite 5, installable PWA with offline notice": "React 18, Vite 5, 오프라인 알림이 있는 설치형 PWA",
  "Python, FastAPI, SQLAlchemy": "Python, FastAPI, SQLAlchemy", "Neon PostgreSQL": "Neon PostgreSQL", "FastAPI backend": "FastAPI 백엔드", "React PWA on Render": "Render의 React PWA",
  "Render (web service and static site)": "Render (웹 서비스와 정적 사이트)", "Hugging Face": "Hugging Face",
  "scikit-learn, Google Gemini API and Hugging Face Inference Providers (vision-language models), Pillow": "scikit-learn, Google Gemini API, Hugging Face Inference Providers (비전-언어 모델), Pillow",
  "GitHub Actions on every push: 122 backend tests, 19 frontend tests, model evaluations, production build": "푸시마다 GitHub Actions 실행: 백엔드 테스트 122개, 프론트엔드 테스트 19개, 모델 평가, 배포용 빌드",
  // Campus map, Me too, tracking, notifications, tab bar
  "Campus map": "캠퍼스 지도", "Map style": "지도 형식", "Campus map © Tongmyong University": "캠퍼스 지도 © 동명대학교",
  "Official illustrated campus map of Tongmyong University with numbered buildings": "건물 번호가 표시된 동명대학교 공식 캠퍼스 지도", "Open reports in each Tongmyong University building.": "동명대학교 건물별 미해결 신고입니다.",
  "Being repaired": "수리 중", "Buildings with open reports": "미해결 신고가 있는 건물", "No open reports on the map": "지도에 미해결 신고가 없습니다",
  Buildings: "건물", "Tap a building to see its reports.": "건물을 누르면 신고 현황을 볼 수 있습니다.", "No open reports here.": "이곳에는 미해결 신고가 없습니다.",
  "Report a problem here": "여기서 문제 신고", "Close building details": "건물 정보 닫기", "Map legend": "지도 범례",
  "Counts appear when the campus server answers.": "캠퍼스 서버가 응답하면 수치가 표시됩니다.", "The map counts could not be loaded. Try Refresh.": "지도 수치를 불러오지 못했습니다. 새로고침해 보세요.",
  "Map of Tongmyong University. Buildings with open reports have a pin with the number of reports.": "동명대학교 지도. 미해결 신고가 있는 건물에는 신고 수가 적힌 핀이 있습니다.",
  "Gate 1": "제1정문", "Gate 3": "제3정문", Majitrak: "마지뜨락",
  "Me too": "나도 봤어요", "You too": "함께 신고함", Map: "지도", Home: "홈", Alerts: "알림", "Quick navigation": "빠른 메뉴", "Report with camera": "카메라로 신고",
  Received: "접수", "Fixed": "수리 완료", "Before": "수리 전", "After": "수리 후", "Before and after photos": "수리 전후 사진",
  "Staff marked this report as resolved.": "직원이 이 신고를 해결 완료로 처리했습니다.", "Taking longer than usual": "평소보다 오래 걸리고 있습니다",
  "An estimate, not a promise.": "예상치이며 보장된 시간은 아닙니다.", "No photo was sent with the report": "신고에 첨부된 사진이 없습니다",
  "No repair photo was added": "수리 사진이 추가되지 않았습니다", "The repair photo appears here when staff finish": "직원이 수리를 마치면 수리 사진이 여기에 표시됩니다",
  "Your photo of the problem": "내가 찍은 문제 사진", "Photo of the finished repair": "수리 완료 사진", "Repair photo": "수리 사진",
  "1 other person also reported seeing this.": "다른 1명도 이 문제를 봤다고 알렸습니다.",
  "Photo of the repair": "수리 사진", "Take a photo of the repair": "수리 사진 촬영", "Choose a photo of the repair": "수리 사진 선택",
  "The reporter sees it next to their own photo, as before and after.": "신고자는 자신의 사진 옆에서 수리 전후로 볼 수 있습니다.",
  "Notifications are on for this device": "이 기기에서 알림이 켜져 있습니다", "Notifications are blocked": "알림이 차단되어 있습니다",
  "Get a notification when your report changes": "신고 상태가 바뀌면 알림 받기", "Turn on": "켜기",
  "Allow notifications for this site in your browser settings to turn them on.": "브라우저 설정에서 이 사이트의 알림을 허용하면 켤 수 있습니다.",
  "Updates arrive while INNOVEXA is open or running in the background on this device.": "이 기기에서 INNOVEXA가 열려 있거나 백그라운드에서 실행 중일 때 알림이 옵니다.",
  "e.g. ICT Building 1": "예: ICT 1관",
  // System overview (main texts)
  "AI-Based Hazard and Facility Monitoring System": "AI 기반 위험·시설 모니터링 시스템",
  "How it works": "작동 방식", "How a report moves through the system.": "신고가 시스템에서 처리되는 과정입니다.",
  "Approved features": "승인된 기능", "The eight approved features": "승인된 8가지 기능",
  "The eight approved features and their current state. Pending features show no results anywhere in the app.": "승인된 8가지 기능과 현재 상태입니다. 준비 중인 기능은 앱 어디에도 결과를 표시하지 않습니다.",
  "What each one does and where to see it. Staff and admin pages need a staff sign-in.": "각 기능의 역할과 확인할 위치입니다. 직원·관리자 화면은 직원 로그인이 필요합니다.",
  Feature: "기능", "Where to see it": "확인 위치", Available: "사용 가능", "AI models and results": "AI 모델과 결과", Method: "방법", Data: "데이터", Limitation: "한계",
  "Responsible AI": "책임 있는 AI", "Rules the system follows.": "시스템이 따르는 규칙입니다.", Architecture: "구조", Technology: "기술", "Stack and quality checks.": "기술 스택과 품질 검사입니다.",
  Quality: "품질", Frontend: "프론트엔드", Backend: "백엔드", Database: "데이터베이스", "Machine learning": "머신러닝", Hosting: "호스팅", "Automated tests": "자동 테스트",
  "AI output is a suggestion. Staff review every report, and every photo hazard is confirmed on site.": "AI 결과는 제안입니다. 모든 신고는 직원이 검토하며, 사진 속 위험 요소는 모두 현장에서 확인합니다.",
  "Safety rules always win: a high safety-risk report is High priority whatever a model predicts.": "안전 규칙이 항상 우선합니다. 안전 위험이 큰 신고는 모델 예측과 관계없이 우선순위가 높음입니다.",
  "Students see match strength in words, not model percentages, because the scores are not calibrated accuracy.": "점수는 보정된 정확도가 아니므로 학생에게는 퍼센트 대신 말로 된 일치 정도를 보여 줍니다.",
  "Nothing is rejected automatically. Possible duplicates are flagged for a person to decide.": "자동으로 거부되는 신고는 없습니다. 중복 가능성은 사람이 판단하도록 표시만 합니다.",
  "Every chart and count comes from the live database. Unfinished capabilities are labelled, never simulated.": "모든 차트와 수치는 실제 데이터베이스에서 나옵니다. 미완성 기능은 표시만 하고 가짜로 만들지 않습니다.",
  "Measured on the project's own data. Most of it is small or synthetic, so these show the methods work; they are not real-world accuracy.": "프로젝트 자체 데이터로 측정했습니다. 대부분 작거나 합성된 데이터이므로 방법이 작동함을 보여 줄 뿐 실제 정확도는 아닙니다.",
  "Architecture, the eight approved features and AI results.": "구조, 승인된 8가지 기능, AI 결과입니다.",
  "Students report campus facility problems with a photo, a description or both. INNOVEXA classifies the issue, checks the photo for hazards, predicts priority, routes it to the right maintenance team, flags possible duplicates and escalates reports that miss their response targets. Staff and administrators manage the work and monitor campus conditions in one place.": "학생은 사진, 설명 또는 둘 다로 캠퍼스 시설 문제를 신고합니다. INNOVEXA는 문제를 분류하고, 사진에서 위험 요소를 확인하고, 우선순위를 예측해 알맞은 유지보수팀에 전달하며, 중복 가능성을 표시하고, 대응 목표 시간을 놓친 신고를 에스컬레이션합니다. 직원과 관리자는 한곳에서 업무를 관리하고 캠퍼스 상태를 살핍니다.",
};

const SENTENCE = /(?<=[.!?…])\s+(?=[A-Z“"(])/;
const dur = s => s
  .replace(/under 1 min/g, "1분 미만")
  .replace(/(\d+) days?/g, "$1일").replace(/(\d+) h\b/g, "$1시간").replace(/(\d+) min\b/g, "$1분");
const isDur = s => /^(under 1 min|(\d+ (days?|h|min)\s*)+)$/.test(s.trim());
const word = s => KO[s] ?? s;
const ampm = (h, m, ap) => `${ap === "AM" ? "오전" : "오후"} ${Number(h)}:${m}`;

const PATTERNS = [
  [/^(\d+ days?|\d+ h|\d+ min|under 1 min)( \d+ (?:h|min))? ago$/, m => `${dur(m[1] + (m[2] || ""))} 전`],
  [/^Open (\d.*)$/, m => `${dur(m[1])} 경과`],
  [/^(Start|Resolve) overdue by (.+)$/, m => `${m[1] === "Start" ? "시작" : "해결"} ${dur(m[2])} 지연`],
  [/^(Start|Resolve) due in (.+)$/, m => `${m[1] === "Start" ? "시작" : "해결"} 기한까지 ${dur(m[2])}`],
  [/^Details for report #(\d+)$/, m => `신고 #${m[1]} 상세 보기`],
  [/^Notifications, (\d+) new$/, m => `알림, 새 소식 ${m[1]}건`],
  [/^Mark report #(\d+) as resolved\?$/, m => `신고 #${m[1]}을(를) 해결 완료로 표시할까요?`],
  [/^Report #(\d+) updated to (.+)\.$/, m => `신고 #${m[1]}의 상태가 '${word(m[2])}'(으)로 바뀌었습니다.`],
  [/^Report #(\d+) priority confirmed as (\w+)\.$/, m => `신고 #${m[1]}의 우선순위를 '${word(m[2])}'(으)로 확정했습니다.`],
  [/^Report #(\d+) marked as a duplicate of #(\d+)\.$/, m => `신고 #${m[1]}을(를) #${m[2]}의 중복으로 표시했습니다.`],
  [/^Report #(\d+) moved to (.+)\.$/, m => `신고 #${m[1]}을(를) ${word(m[2])}(으)로 이동했습니다.`],
  [/^Report #(\d+) hidden\. It no longer appears in lists or statistics\.$/, m => `신고 #${m[1]}을(를) 숨겼습니다. 이제 목록과 통계에 나타나지 않습니다.`],
  [/^Report #(\d+) is visible again\.$/, m => `신고 #${m[1]}이(가) 다시 표시됩니다.`],
  [/^Report #(\d+)$/, m => `신고 #${m[1]}`],
  [/^Reports routed to (.+)\.$/, m => `${word(m[1])}에 배정된 신고입니다.`],
  [/^Sent to (.+)\.$/, m => `${word(m[1])}에 전달되었습니다.`],
  [/^A member of (.+) has this report\.$/, m => `${word(m[1])} 담당자가 이 신고를 맡았습니다.`],
  [/^(.+) is working on it\.$/, m => `${word(m[1])}에서 처리하고 있습니다.`],
  [/^Usually fixed in about (\d+) h$/, m => `보통 약 ${m[1]}시간 안에 수리됩니다`],
  [/^Expected around (.+)$/, m => `예상 시각: ${tr(m[1]) || m[1]}`],
  [/^Similar reports were usually fixed in about (\d+) h\. Staff can see it is still open\.$/, m => `비슷한 신고는 보통 약 ${m[1]}시간 안에 수리되었습니다. 직원도 아직 미해결임을 확인할 수 있습니다.`],
  [/^Median of (\d+) similar resolved reports \((.+)\)\.$/, m => `비슷한 해결 신고 ${m[1]}건의 중앙값 (${word(m[2])}).`],
  [/^(\d+) other people also reported seeing this\.$/, m => `다른 ${m[1]}명도 이 문제를 봤다고 알렸습니다.`],
  [/^(\d+) open reports? at other places$/, m => `다른 장소의 미해결 신고 ${m[1]}건`],
  [/^Your report "(.+)" is now (.+)\.$/, m => `내 신고 "${m[1]}"의 상태가 '${word(m[2])}'(으)로 바뀌었습니다.`],
  [/^You also see this problem\. (\d+) in total\.$/, m => `나도 이 문제를 봤어요. 모두 ${m[1]}명.`],
  [/^I see this problem too\. (\d+) so far\.$/, m => `나도 이 문제를 봤어요. 지금까지 ${m[1]}명.`],
  [/^(Open|Being repaired|High priority)$/, m => KO[m[1]] ?? null],
  [/^(.+): (\d+) open$/, m => `${m[1]}: 미해결 ${m[2]}건`],
  [/^Use (.+) as category$/, m => `'${word(m[1])}'(으)로 분류 지정`],
  [/^Move to (.+)$/, m => `${word(m[1])}(으)로 이동`],
  [/^(Up|Down) (\d+)$/, m => `${m[2]} ${m[1] === "Up" ? "증가" : "감소"}`],
  [/^High priority report not (started|resolved) within (.+)\.$/, m => `우선순위 높은 신고가 ${dur(m[2])} 안에 ${m[1] === "started" ? "시작되지" : "해결되지"} 않았습니다.`],
  [/^(High|Medium|Low) priority report not (started|resolved) within (.+)\.$/, m => `우선순위 ${word(m[1])} 신고가 ${dur(m[3])} 안에 ${m[2] === "started" ? "시작되지" : "해결되지"} 않았습니다.`],
  [/^Safety risk score: (\d+) of 10$/, m => `안전 위험 점수: ${m[1]}/10`],
  [/^Category: (.+)$/, m => `분류: ${word(m[1])}`],
  [/^Area traffic: (\w+)$/, m => `구역 이용량: ${word(m[1])}`],
  [/^Confirmed duplicate of #(\d+)$/, m => `#${m[1]}의 중복으로 확정`],
  [/^From (\d+) resolved with history$/, m => `기록이 있는 해결 신고 ${m[1]}건 기준`],
  [/^In use \((\d+) groups\)$/, m => `사용 중 (${m[1]}개 그룹)`],
  [/^(High|Medium|Low): (start|resolve) within hours$/, m => `${word(m[1])}: ${m[2] === "start" ? "시작" : "해결"} 기한(시간)`],
  [/^(.+): (\d+) h$/, m => (KO[m[1]] ? `${KO[m[1]]}: ${m[2]}시간` : null)],
  [/^(.+): (\d+)$/, m => (KO[m[1]] ? `${KO[m[1]]}: ${m[2]}` : null)],
  [/^Routed to (.+): category (\w+) (.+)\.$/, m => {
    const origin = {"predicted from the written description": "설명을 바탕으로 예측", "predicted from the photo": "사진을 바탕으로 예측",
      "predicted from the photo and the description together": "사진과 설명을 함께 바탕으로 예측", "chosen by the reporter": "신고자가 선택",
      "emergency keywords (fire, smoke, gas, chemicals or a natural disaster) override the model": "긴급 키워드(화재, 연기, 가스, 화학물질, 자연재해)가 모델보다 우선",
      "the models were not confident, so administration will triage it": "모델 확신이 낮아 행정팀이 분류"}[m[3]] || m[3];
    return `${word(m[1])}(으)로 배정: 분류 '${word(m[2])}', ${origin}.`;
  }],
  [/^Photo may (also )?show (.+) \(AI suggestion, staff must confirm\)$/, m => `사진에 ${KO[m[2]] || m[2]}이(가) ${m[1] ? "추가로 " : ""}보일 수 있음 (AI 제안, 직원 확인 필요)`],
  [/^Similar reports \((.+)\) took about (\d+) h to resolve \(median of (\d+)\)$/, m => `비슷한 신고(${word(m[1])})는 해결까지 약 ${m[2]}시간 걸렸습니다 (${m[3]}건의 중앙값)`],
  [/^Keyword rules alone would have given (\w+)\.$/, m => `키워드 규칙만 사용했다면 '${word(m[1])}' 등급이었을 것입니다.`],
  [/^The Random Forest model predicted (\w+) priority\.$/, m => `랜덤 포레스트 모델이 우선순위 '${word(m[1])}'을(를) 예측했습니다.`],
  [/^AI suggests (.+) \((strong|moderate) match\)\.$/, m => `AI 제안: ${word(m[1])} (${m[2] === "strong" ? "높은" : "보통"} 일치).`],
  [/^Possible hazard: (.+?)( \(also (.+)\))?\.$/, m => `위험 요소 가능성: ${word(m[1])}${m[3] ? ` (추가: ${m[3].split(", ").map(word).join(", ")})` : ""}.`],
  [/^Priority model retrained on (\d+) reports \((\d+) confirmed by staff\)\.$/, m => `우선순위 모델을 신고 ${m[1]}건으로 다시 학습했습니다 (직원 확인 ${m[2]}건).`],
  [/^Moved from (.+) to (.+) by (.+), (.+?)(: (.+))?$/, m => `${word(m[1])} → ${word(m[2])}, ${m[3]}, ${tr(m[4]) || m[4]}${m[6] ? `: ${m[6]}` : ""}`],
  [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+), (\d{4})$/, m => `${m[3]}년 ${MONTHS[m[1]]}월 ${m[2]}일`],
  [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+), (\d\d):(\d\d) (AM|PM)( by (.+))?$/, m => `${MONTHS[m[1]]}월 ${m[2]}일 ${ampm(m[3], m[4], m[5])}${m[7] ? `, ${m[7]}` : ""}`],
  [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+)$/, m => `${MONTHS[m[1]]}월 ${m[2]}일`],
  [/^Reports per week: (.+)$/, m => `주별 신고: ${m[1].replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+) (\d+)/g, (_, mo, d, n) => `${MONTHS[mo]}월 ${d}일 ${n}건`)}`],
];

/** For text the translator cannot see, such as a browser confirm box. */
export const say = text => {
  const t = typeof document !== "undefined" && translators[document.documentElement.lang];
  return t ? t(text) ?? text : text;
};

/** Korean for one piece of interface text, or null when it should stay as it is. */
export function tr(text) {
  if (!text) return null;
  const core = text.trim();
  if (!core || !/[A-Za-z]/.test(core)) return null;
  if (KO[core] !== undefined) return KO[core];
  if (isDur(core)) return dur(core);
  for (const [re, fn] of PATTERNS) { const m = core.match(re); if (m) { const out = fn(m); if (out) return out; } }
  // Messages built from several known sentences, e.g. an AI summary.
  const parts = core.split(SENTENCE);
  if (parts.length > 1) {
    const done = parts.map(p => KO[p] ?? PATTERNS.reduce((acc, [re, fn]) => acc ?? (p.match(re) ? fn(p.match(re)) : null), null));
    if (done.every(Boolean)) return done.join(" ");
  }
  // Lists such as "Similar description, same building".
  if (core.includes(", ")) {
    const items = core.split(", ").map(p => KO[p] ?? KO[p.charAt(0).toUpperCase() + p.slice(1)]);
    if (items.every(Boolean)) return items.join(", ");
  }
  return null;
}

// ---------------------------------------------------------------------------
// Chinese, Nepali and Bangla. Each locale file (locales/<code>.js) holds:
//   dict:   English text -> translation
//   t:      sentence templates for the patterns below, with {0}, {1} … for the pieces
//   units:  {day, h, min, under}: duration words, {n} for the number
//   months: 12 month names; date/dateY/time templates; am/pm words
//   origin: how a routing decision was made (see the routing pattern)
// A pattern whose template is missing leaves that text in English rather than guessing.
// ---------------------------------------------------------------------------
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DUR = /^(?:under 1 min|\d+ (?:days?|h|min))(?: \d+ (?:h|min))?$/;

const GENERIC = [
  [/^((?:under 1 min|\d+ (?:days?|h|min))(?: \d+ (?:h|min))?) ago$/, "ago", (m, h) => [h.d(m[1])]],
  [/^Open (\d.*)$/, "openFor", (m, h) => [h.d(m[1])]],
  [/^(Start|Resolve) overdue by (.+)$/, m => (m[1] === "Start" ? "startOverdue" : "resolveOverdue"), (m, h) => [h.d(m[2])]],
  [/^(Start|Resolve) due in (.+)$/, m => (m[1] === "Start" ? "startDue" : "resolveDue"), (m, h) => [h.d(m[2])]],
  [/^Details for report #(\d+)$/, "details", m => [m[1]]],
  [/^Notifications, (\d+) new$/, "notifNew", m => [m[1]]],
  [/^Mark report #(\d+) as resolved\?$/, "markResolvedQ", m => [m[1]]],
  [/^Report #(\d+) updated to (.+)\.$/, "updatedTo", (m, h) => [m[1], h.w(m[2])]],
  [/^Report #(\d+) priority confirmed as (\w+)\.$/, "prioConfirmed", (m, h) => [m[1], h.w(m[2])]],
  [/^Report #(\d+) marked as a duplicate of #(\d+)\.$/, "dupOf", m => [m[1], m[2]]],
  [/^Report #(\d+) moved to (.+)\.$/, "movedTo", (m, h) => [m[1], h.w(m[2])]],
  [/^Report #(\d+) hidden\. It no longer appears in lists or statistics\.$/, "hidden", m => [m[1]]],
  [/^Report #(\d+) is visible again\.$/, "visibleAgain", m => [m[1]]],
  [/^Report #(\d+)$/, "reportN", m => [m[1]]],
  [/^Reports routed to (.+)\.$/, "routedToDept", (m, h) => [h.w(m[1])]],
  [/^Sent to (.+)\.$/, "sentTo", (m, h) => [h.w(m[1])]],
  [/^A member of (.+) has this report\.$/, "memberHas", (m, h) => [h.w(m[1])]],
  [/^(.+) is working on it\.$/, "workingOn", (m, h) => [h.w(m[1])]],
  [/^Usually fixed in about (\d+) h$/, "usuallyFixed", m => [m[1]]],
  [/^Expected around (.+)$/, "expected", (m, h) => [h.tr(m[1]) ?? m[1]]],
  [/^Similar reports were usually fixed in about (\d+) h\. Staff can see it is still open\.$/, "similarLate", m => [m[1]]],
  [/^Median of (\d+) similar resolved reports \((.+)\)\.$/, "median", (m, h) => [m[1], h.w(m[2])]],
  [/^(\d+) other people also reported seeing this\.$/, "othersSaw", m => [m[1]]],
  [/^(\d+) open reports? at other places$/, "otherPlaces", m => [m[1]]],
  [/^Your report "(.+)" is now (.+)\.$/, "yourReport", (m, h) => [m[1], h.w(m[2])]],
  [/^You also see this problem\. (\d+) in total\.$/, "youToo", m => [m[1]]],
  [/^I see this problem too\. (\d+) so far\.$/, "iSeeToo", m => [m[1]]],
  [/^(.+): (\d+) open$/, "bldOpen", m => [m[1], m[2]]],
  [/^Use (.+) as category$/, "useAs", (m, h) => [h.w(m[1])]],
  [/^Move to (.+)$/, "moveTo", (m, h) => [h.w(m[1])]],
  [/^(Up|Down) (\d+)$/, m => m[1].toLowerCase(), m => [m[2]]],
  [/^(High|Medium|Low) priority report not (started|resolved) within (.+)\.$/, m => (m[2] === "started" ? "notStarted" : "notResolved"), (m, h) => [h.w(m[1]), h.d(m[3])]],
  [/^Safety risk score: (\d+) of 10$/, "risk", m => [m[1]]],
  [/^Category: (.+)$/, "categoryIs", (m, h) => [h.w(m[1])]],
  [/^Area traffic: (\w+)$/, "traffic", (m, h) => [h.w(m[1])]],
  [/^Confirmed duplicate of #(\d+)$/, "confirmedDup", m => [m[1]]],
  [/^From (\d+) resolved with history$/, "fromN", m => [m[1]]],
  [/^In use \((\d+) groups\)$/, "inUse", m => [m[1]]],
  [/^(High|Medium|Low): (start|resolve) within hours$/, m => (m[2] === "start" ? "startWithin" : "resolveWithin"), (m, h) => [h.w(m[1])]],
  [/^(.+): (\d+) h$/, "labelHours", (m, h) => (h.has(m[1]) ? [h.w(m[1]), m[2]] : null)],
  [/^(.+): (\d+)$/, "labelN", (m, h) => (h.has(m[1]) ? [h.w(m[1]), m[2]] : null)],
  [/^Routed to (.+): category (\w+) (.+)\.$/, "routed", (m, h) => [h.w(m[1]), h.w(m[2]), h.origin(m[3])]],
  [/^Photo may (also )?show (.+) \(AI suggestion, staff must confirm\)$/, m => (m[1] ? "photoMayAlso" : "photoMay"), (m, h) => [h.w(m[2])]],
  [/^Similar reports \((.+)\) took about (\d+) h to resolve \(median of (\d+)\)$/, "similarTook", (m, h) => [h.w(m[1]), m[2], m[3]]],
  [/^Keyword rules alone would have given (\w+)\.$/, "keywordAlone", (m, h) => [h.w(m[1])]],
  [/^The Random Forest model predicted (\w+) priority\.$/, "rfPredicted", (m, h) => [h.w(m[1])]],
  [/^AI suggests (.+) \((strong|moderate) match\)\.$/, m => (m[2] === "strong" ? "aiStrong" : "aiModerate"), (m, h) => [h.w(m[1])]],
  [/^Possible hazard: (.+?)( \(also (.+)\))?\.$/, m => (m[3] ? "hazardAlso" : "hazard"), (m, h) => [h.w(m[1]), m[3] ? m[3].split(", ").map(h.w).join(h.sep) : ""]],
  [/^Priority model retrained on (\d+) reports \((\d+) confirmed by staff\)\.$/, "retrained", m => [m[1], m[2]]],
  [/^Moved from (.+) to (.+) by (.+), (.+?)(?:: (.+))?$/, "movedFrom", (m, h) => [h.w(m[1]), h.w(m[2]), m[3], h.tr(m[4]) ?? m[4], m[5] ? `: ${m[5]}` : ""]],
];

function dateIn(L, mon, day, year) { return L.t.dateY.replace("{m}", L.months[MON.indexOf(mon)]).replace("{d}", day).replace("{y}", year); }

/** A translator for one locale file. Returns null for text it does not know, which then stays in English. */
export function makeTranslator(L) {
  const lookup = k => L.dict[k] ?? L.dict[k.charAt(0).toUpperCase() + k.slice(1)];
  const d = text => text.replace(/under 1 min/, L.units.under)
    .replace(/(\d+) days?/, (_, n) => L.units.day.replace("{n}", n)).replace(/(\d+) h\b/, (_, n) => L.units.h.replace("{n}", n)).replace(/(\d+) min\b/, (_, n) => L.units.min.replace("{n}", n));
  const fill = (tpl, args) => tpl.replace(/\{(\d)\}/g, (_, i) => args[Number(i)] ?? "");
  const h = {w: k => lookup(k) ?? k, d, has: k => lookup(k) !== undefined, origin: k => L.origin?.[k] ?? k, sep: L.t.sep ?? ", ", tr: null};
  const time = (hh, mm, ap) => L.t.time.replace("{h}", Number(hh)).replace("{mm}", mm).replace("{ap}", ap === "AM" ? L.am : L.pm);
  function one(core) {
    const known = lookup(core);
    if (known !== undefined) return known;
    if (DUR.test(core)) return d(core);
    let m = core.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+), (\d{4})$/);
    if (m) return dateIn(L, m[1], m[2], m[3]);
    m = core.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+), (\d\d):(\d\d) (AM|PM)(?: by (.+))?$/);
    if (m) return L.t.dateTime.replace("{m}", L.months[MON.indexOf(m[1])]).replace("{d}", m[2]).replace("{time}", time(m[3], m[4], m[5])) + (m[6] ? `, ${m[6]}` : "");
    m = core.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+)$/);
    if (m) return L.t.date.replace("{m}", L.months[MON.indexOf(m[1])]).replace("{d}", m[2]);
    m = core.match(/^Reports per week: (.+)$/);
    if (m && L.t.perWeek) return L.t.perWeek.replace("{0}", m[1].replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d+) (\d+)/g, (_, mo, dd, n) => `${L.t.date.replace("{m}", L.months[MON.indexOf(mo)]).replace("{d}", dd)} ${n}`));
    for (const [re, id, args] of GENERIC) {
      const mm = core.match(re); if (!mm) continue;
      const key = typeof id === "function" ? id(mm) : id;
      const tpl = L.t[key]; if (!tpl) continue;
      const a = args(mm, h); if (!a) continue;
      return fill(tpl, a);
    }
    return null;
  }
  function translate(text) {
    if (!text) return null;
    const core = text.trim();
    if (!core || !/[A-Za-z]/.test(core)) return null;
    const direct = one(core);
    if (direct !== null) return direct;
    const parts = core.split(SENTENCE);
    if (parts.length > 1) { const done = parts.map(one); if (done.every(x => x !== null)) return done.join(L.t.join ?? " "); }
    if (core.includes(", ")) { const items = core.split(", ").map(lookup); if (items.every(x => x !== undefined)) return items.join(h.sep); }
    return null;
  }
  h.tr = translate;
  return translate;
}

const LOADERS = {zh: () => import("./locales/zh.js"), ne: () => import("./locales/ne.js"), bn: () => import("./locales/bn.js"), vi: () => import("./locales/vi.js")};
const translators = {ko: tr};
async function translatorFor(lang) {
  if (!translators[lang] && LOADERS[lang]) translators[lang] = makeTranslator((await LOADERS[lang]()).default);
  return translators[lang];
}

const ATTRS = ["placeholder", "aria-label", "title", "alt"];
const original = new WeakMap(); // node -> {text, translated} so English can be restored

// Text inside these is never interface text. Form fields hold what people typed, so only their
// placeholder and label attributes are translated, never their value.
function skip(el, forText = true) {
  return !el || el.closest(`[translate="no"], script, style, code, .preview-ribbon${forText ? ", textarea" : ""}`);
}
function translateNode(node, lang, T) {
  const el = node.parentElement;
  if (skip(el)) return;
  const seen = original.get(node);
  let source = node.nodeValue;
  if (seen && source === seen.translated) {
    if (lang === "en") { node.nodeValue = seen.text; original.delete(node); return; }
    if (seen.lang === lang) return;
    source = seen.text;                     // switching between two other languages: start from the English
  }
  if (lang === "en") { original.delete(node); return; }
  const out = T(source);
  if (out === null) { if (seen && source === seen.text) { node.nodeValue = source; original.delete(node); } return; }
  const lead = source.match(/^\s*/)[0], trail = source.match(/\s*$/)[0];
  const value = lead + out + trail;
  original.set(node, {text: source, translated: value, lang});
  node.nodeValue = value;
}
function translateAttrs(el, lang, T) {
  if (skip(el, false)) return;
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const key = `data-i18n-${a}`;
    let v = el.getAttribute(a);
    const isOurs = el.hasAttribute(key) && v === el.getAttribute(`${key}-tr`);
    if (isOurs) {
      if (lang === "en" || el.getAttribute(`${key}-lang`) !== lang) { v = el.getAttribute(key); el.setAttribute(a, v); }
      if (lang === "en" || el.getAttribute(`${key}-lang`) === lang) continue;
    }
    if (lang === "en") continue;
    const out = T(v);
    if (out === null) continue;
    el.setAttribute(key, v); el.setAttribute(`${key}-tr`, out); el.setAttribute(`${key}-lang`, lang); el.setAttribute(a, out);
  }
}
function walk(root, lang, T) {
  if (root.nodeType === Node.TEXT_NODE) { translateNode(root, lang, T); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  translateAttrs(root, lang, T);
  root.querySelectorAll("*").forEach(el => translateAttrs(el, lang, T));
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (it.nextNode()) translateNode(it.currentNode, lang, T);
}

function observe(root, lang, T) {
  walk(root, lang, T);
  if (lang === "en") return () => {};
  const observer = new MutationObserver(records => {
    for (const r of records) {
      if (r.type === "characterData") translateNode(r.target, lang, T);
      else if (r.type === "attributes") translateAttrs(r.target, lang, T);
      else r.addedNodes.forEach(n => walk(n, lang, T));
    }
  });
  observer.observe(root, {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  return () => observer.disconnect();
}

/** Translate the page now and keep it translated while React updates it. Returns a stop function.
 *  English and Korean start at once; Chinese, Nepali and Bangla load their word list first. */
export function startTranslator(lang, root = document.body) {
  document.documentElement.lang = lang;
  if (lang === "en" || lang === "ko") return observe(root, lang, lang === "ko" ? tr : () => null);
  let stop = null, stopped = false;
  translatorFor(lang).then(T => { if (!stopped && T) stop = observe(root, lang, T); }).catch(() => { /* stays in English */ });
  return () => { stopped = true; stop?.(); };
}
