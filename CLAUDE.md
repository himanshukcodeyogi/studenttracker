# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

StudentTracker is a teacher/student task-progress monitoring app. Students log in, work through sequential tasks with a built-in timer, and teachers monitor progress via an admin dashboard. The backend is Google Apps Script; the database is Google Sheets.

## Running the App

No build step. Open `index.html` directly in a browser after completing setup:

1. Create a Google Sheet with three tabs: **Students**, **Progress**, **Tasks** (see `SETUP.md` for exact column layout)
2. Deploy `apps-script/Code.gs` as a Google Apps Script Web App (execute as: Me, access: Anyone)
3. Paste the Web App URL into `js/config.js` as `APPS_SCRIPT_URL`
4. Open `index.html` in browser

To deploy publicly: push to GitHub and enable GitHub Pages, or drag the folder to Netlify.

## Architecture

### Frontend (pure HTML/CSS/JS — no framework, no build tool)

| File | Role |
|------|------|
| `js/config.js` | Single constant: the Apps Script URL |
| `js/api.js` | `callApi(action, data)` — all HTTP communication |
| `js/auth.js` | Session management via `localStorage` (login, logout, checkAuth) |
| `js/dashboard.js` | Student dashboard: task rendering, timer loop (`setInterval` every 1 s), task state machine |
| `js/admin.js` | Admin dashboard: fetches all students/progress/tasks, renders expandable table |

### Backend (`apps-script/Code.gs`)

Single `doPost()` entry point dispatching on `action`. All state lives in Google Sheets:

- **Students** sheet — credentials + active session token/timestamp
- **Progress** sheet — per-student per-task: status, accumulated time, lastResumedAt
- **Tasks** sheet — task definitions with order and minDuration

### Task State Machine

`locked → ready → in-progress ↔ paused → completed`

Tasks are sequential: the backend enforces that only the next incomplete task can be started.

### Timer Design

The timer is reconstructed from server data on every page load:
- **Running**: `accumulatedTime + (now − lastResumedAt)`
- **Paused**: `accumulatedTime` only

The complete button is disabled client-side until `accumulatedTime >= minDuration`; the server also validates this on `completeTask`.

### API Actions

`login`, `logout`, `getTasks`, `getProgress`, `startTask`, `pauseTask`, `resumeTask`, `completeTask`, `adminLogin`, `adminGetAll`

All student actions require a valid session token validated server-side. New logins invalidate prior sessions.
