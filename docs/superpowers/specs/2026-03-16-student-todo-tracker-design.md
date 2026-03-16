# Student Todo Tracker Dashboard — Design Spec

## Context

A teacher needs a dashboard to track student progress on todo items. Students log in, work through tasks sequentially with a timer, and their progress/duration is stored. The teacher gets an admin view to monitor all students.

## Tech Stack

- **Frontend**: Plain HTML / CSS / JavaScript (no frameworks)
- **Backend/API**: Google Apps Script (deployed as a Web App)
- **Database**: Google Sheets
- **Deployment**: Static hosting (GitHub Pages or Netlify) for the frontend

## Google Sheet Structure

### Tab: "Students"

| Column | Type | Purpose |
|--------|------|---------|
| Email | string | Login identifier |
| Name | string | Display name |
| Password | string | Plain text password |
| Session Token | string | UUID session ID (generated via `Utilities.getUuid()`) |
| Session Timestamp | datetime | When the session was created |

### Tab: "Progress"

| Column | Type | Purpose |
|--------|------|---------|
| Email | string | Links to student |
| Task ID | string | e.g. "T001" |
| Status | string | "in-progress", "paused", or "completed" |
| Started At | datetime | When timer was first started |
| Completed At | datetime | When task was marked complete (empty if not done) |
| Accumulated Time (minutes) | number | Total active time spent (excludes paused time) |
| Last Resumed At | datetime | When the timer was last resumed/started (for calculating current segment) |

### Tab: "Tasks"

| Column | Type | Purpose |
|--------|------|---------|
| Task ID | string | Unique identifier |
| Task Name | string | Display name |
| Order | number | Sequential order (1, 2, 3...) |
| Min Duration (minutes) | number | Minimum timer required to complete |

## Pages

### 1. Login Page (`index.html`)

- Email + password form
- On submit: calls Apps Script to validate credentials (plain text comparison)
- If valid: stores session token + email in localStorage, redirects to dashboard
- If invalid: shows error message
- If student already logged in elsewhere: invalidates old session, creates new one

### 2. Student Dashboard (`dashboard.html`)

- Header: student name, logout button
- Task list showing all tasks in order:
  - Completed tasks: green checkmark, shows total duration
  - Current task (next incomplete): active with Start/Pause/Complete buttons
  - Future tasks: locked/greyed out (sequential enforcement)
- Timer display: shows elapsed time when running
- **Task states**:
  - Not started → click "Start" → timer begins, status = "in-progress"
  - In progress → click "Pause" → timer stops, accumulated time saved, status = "paused"
  - Paused → click "Resume" → timer continues from accumulated time, status = "in-progress"
  - In progress/Paused → click "Complete" (only if accumulated time >= min duration) → status = "completed"
- **Timer resilience**: On page load, checks task status. If "in-progress", resumes timer using Last Resumed At + Accumulated Time
- Progress bar: "X of Y tasks completed"
- Anti-cheat: "Complete" button only enabled after minimum duration is met
- Session validation: each API call checks session token; if invalid, redirects to login
- **Error handling**: Shows clear error messages on network failure

### 3. Admin Dashboard (`admin.html`)

- Password prompt on entry (single hardcoded admin password in the Apps Script)
- Overview table: all students with completion count and total time
- Click a student to expand and see per-task details
- Summary stats: average completion time per task, overall class progress

## Google Apps Script API Endpoints

All endpoints use **POST** via `doPost` to keep session tokens out of URLs/logs. Routing is via an `action` field in the POST body.

Response format: `ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON)`

| Action | Purpose |
|--------|---------|
| `login` | Validate email+password, create session token |
| `logout` | Clear session token for the student |
| `getTasks` | Return all tasks with order and min duration (requires valid session) |
| `getProgress` | Return student's progress data (requires valid session) |
| `startTask` | Record task start time, set status to "in-progress" (requires valid session, validates sequential order) |
| `pauseTask` | Save accumulated time, set status to "paused" (requires valid session) |
| `resumeTask` | Set Last Resumed At to now, set status to "in-progress" (requires valid session) |
| `completeTask` | Record completion (requires valid session, validates min duration server-side) |
| `adminLogin` | Validate admin password, issue admin session token |
| `adminGetAll` | Return all students' progress (requires valid admin session token) |

## Anti-Cheat Measures

1. **Sequential tasks**: Backend only allows starting the next incomplete task
2. **Minimum timer per task**: Backend validates accumulated time >= min duration before accepting completion
3. **Server-side validation**: All time checks happen in Apps Script, not in the browser (students can't bypass by editing JS)
4. **Single session**: Only one active session per student; old sessions are invalidated

## Dummy Tasks (for initial setup)

| Task ID | Task Name | Order | Min Duration (min) |
|---------|-----------|-------|--------------------|
| T001 | Learn HTML basics | 1 | 10 |
| T002 | Learn CSS fundamentals | 2 | 10 |
| T003 | Build a simple webpage | 3 | 15 |
| T004 | Learn JavaScript variables | 4 | 10 |
| T005 | Learn JavaScript functions | 5 | 15 |

## File Structure

```
Tracking/
  index.html          # Login page
  dashboard.html      # Student dashboard
  admin.html          # Admin dashboard
  css/
    style.css         # All styles
  js/
    config.js         # Apps Script URL configuration
    api.js            # API calls to Apps Script (all POST, with error handling)
    auth.js           # Login/logout/session management
    dashboard.js      # Dashboard logic + timer (with pause/resume)
    admin.js          # Admin dashboard logic
  apps-script/
    Code.gs           # Google Apps Script code (to paste into Sheet)
```

## CORS / Fetch Notes

- Apps Script Web Apps deployed as "Execute as me, accessible to anyone" handle CORS via redirect
- Frontend uses `fetch()` with `redirect: 'follow'` to handle the redirect
- All responses are JSON via `ContentService`

## Verification Plan

1. Set up the Google Sheet with all tabs (Students, Progress, Tasks) and dummy data
2. Deploy the Apps Script and test each endpoint
3. **Login tests**: valid login, wrong password, non-existent email
4. Verify sequential task enforcement (can't skip ahead)
5. Start timer → pause → resume → verify accumulated time is correct
6. Start timer → refresh page → verify timer resumes from stored state
7. Try to complete before min duration → should be blocked
8. Complete a task after min duration → should succeed and show in Sheet
9. Open another browser/tab → log in as same student → old session should be invalidated
10. **Logout test**: logout → verify session cleared → old token rejected
11. Test admin dashboard with admin password
12. Deploy frontend to GitHub Pages/Netlify and verify it works with the Apps Script URL
