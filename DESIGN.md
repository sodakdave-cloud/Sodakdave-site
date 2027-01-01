# Sodakdave-site — System & Software Design Document

**Project:** `sodakdave.com` (`sodakdave-cloud/Sodakdave-site`)  
**Owner:** Dave Butterfield  
**Purpose:** Central personal project hub for live web apps, developer tools, project ideas, actionable tasks, and technical documentation (including the Thor XG32 RV Solar manual and links to companion apps like ClearWater Dosing).

---

## 1. Architecture Overview

`Sodakdave-site` uses a **static-first, zero-framework frontend** backed by a single **Google Apps Script JSON endpoint** and hosted directly in production on **GitHub Pages** (`CNAME` → `sodakdave.com`). Because the hub and its companion apps are personal/household-only, there is no separate staging deployment—AI Studio's preview server (`server.js`) handles pre-push testing and GitHub provides instant rollback.

```text
+-------------------------------------------------------------------------+
|                           Browser Client                                |
|                                                                         |
|  /index.html                  Main Hub SPA (#home|#projects|#tools|     |
|                               #ideas|#tasks|#help)                      |
|  /RvSolar.html                Thor XG32 RV Solar Master Manual (Rev 13) |
|  /DESIGN.md                   Live design doc rendered in Help tab      |
|                                                                         |
|  Client Storage (isolated under sodakdave prefix):                      |
|   - sessionStorage['sodakdave_editor_session_v1'] (tab session token)   |
|   - cookie['sodakdave_editor_device_v1'] (30-day remembered device)     |
|   - localStorage['sodakdave_tasks_local_v1']  (Tasks offline fallback)  |
+-------------------+-----------------------------------+-----------------+
                    | Static HTML/CSS/JS/MD             | HTTPS GET JSON
                    v                                   v
+---------------------------------------+   +-----------------------------+
| Hosting Layer                         |   | Google Apps Script Backend  |
| - Production: GitHub Pages            |   |                             |
|   (sodakdave.com via /CNAME)          |   | Hub API (Code.gs)           |
| - Preview/Dev: Express (server.js)    |   |  - Script Properties Store  |
|   Port 3000, blocks internal files    |   |  - LockService mutex        |
+---------------------------------------+   +-----------------------------+
```

### Architectural Principles
- **Zero frontend build step:** Plain semantic HTML, CSS custom properties, and vanilla ES2017+ JavaScript in single-file entry points for instant deployment on GitHub Pages.
- **No browser-native blocking dialogs:** All authentication and confirmation flows use custom Promise-based HTML modals (`#auth-modal`, `#confirm-modal`) so editing works identically in standalone browsers and sandboxed iframes.
- **Progressive cloud persistence:** Lists load from Google Apps Script on startup, seed sensible defaults for Projects and Tools if offline, and fall back transparently to `localStorage` for Tasks until updated `Code.gs` handlers are deployed.
- **Isolated named-user & role-based security:** Public read-only Guest access with per-user salted hashed passwords, 30-day opaque server-hashed session tokens, and server-side role enforcement (`admin` vs `member`), isolated under the `sodakdave` prefix.

---

## 2. Repository Structure

| Path | Role |
|---|---|
| `/index.html` | Production main hub SPA (`Home`, `Projects`, `Tools`, `Ideas`, `Tasks`, `Help`). |
| `/DESIGN.md` | System & software design document rendered live inside the Help → Design Docs tab. |
| `/RvSolar.html` | Revision 13 Thor XG32 RV Electrical & Solar Master Manual & Google Drive binder hub. |
| `/Code.gs` | Google Apps Script backend (`doGet` JSON API + legacy `HtmlService` fallback). |
| `/Landing.html` | Legacy Apps Script HTML template rendered when `Code.gs` is opened directly without `?action=`. |
| `/appsscript.json` | Apps Script manifest (V8 runtime, `America/Los_Angeles`, `ANYONE_ANONYMOUS` web app). |
| `/server.js` | Express static server (`0.0.0.0:3000`) for local/AI Studio preview with sensitive-file blocklist. |
| `/package.json` | Node ESM manifest (`express`, `dev`/`start`: `node server.js`, `build`/`lint`: `node --check server.js`). |
| `/CNAME` | GitHub Pages custom domain binding (`sodakdave.com`). |
| `/metadata.json` | AI Studio applet metadata. |

### Express Preview Guardrails (`/server.js`)
Serves static files from the repository root while returning HTTP `404` for internal/config paths:
- Blocked files: `/server.js`, `/package.json`, `/package-lock.json`, `/metadata.json`, `/Code.gs`, `/appsscript.json`, `/CNAME`
- Blocked prefixes: `/node_modules`, `/.git`

---

## 3. Pages, Views & Routing

### 3.1 Main Hub (`/index.html`)
Uses client-side view switching (`showView(viewName)`) with URL hash initialization (`#home`, `#projects`, `#tools`, `#ideas`, `#tasks`, `#help`).

| View | Section ID | Nav Button | Purpose |
|---|---|---|---|
| **Home** | `#view-home` | `#nav-home` | Hero summary with primary CTAs to Projects, Tools, Ideas, and Tasks. |
| **Projects** | `#view-projects` | `#nav-projects` | Editable/reorderable portfolio cards (ClearWater Dosing, Heirloom, Thor XG32 RV Solar, etc.). |
| **Tools** | `#view-tools` | `#nav-tools` | Editable/reorderable quick-launch links (Google AI, Apps Script, AI Studio, Drive, GitHub). |
| **Ideas** | `#view-ideas` | `#nav-ideas` | Backlog of project ideas filterable by Project, Priority (`High`/`Medium`/`Low`), and Status (`Open`/`Completed`), with one-click Mark Complete / Reopen and linked child-task counts. |
| **Tasks** | `#view-tasks` | `#nav-tasks` | Actionable task manager with numeric `1–10` priority, status tracking, parent Idea linking, filtering, sorting, and reordering. |
| **Help** | `#view-help` | `#nav-help` | Quick Guide cards plus a live Design Docs viewer that loads `/DESIGN.md` and fetches companion repo docs directly from GitHub Pages. |

#### Special URL Resolution Rules (`resolveItemUrl_`)
- Any project matching `view === 'rv-solar'` or title `/Thor XG32 RV Solar|RV Solar/i` resolves to `./RvSolar.html`.
- Internal links (`./...`, `https://sodakdave.com...`) and **ClearWater Dosing** (`ClearWater-Dosing-App`) open in `_self`; other external links open in `_blank` with `rel="noopener noreferrer"`.
- Card titles on Projects and Tools render as full-width, centered `.project-link` buttons; external links include an inline SVG icon except on the ClearWater Dosing card, which omits the external-link icon.

### 3.2 ClearWater Dosing (`ClearWater-Dosing-App`)
- **Canonical App:** ClearWater Dosing lives in its own repository deployed via GitHub Pages at [ClearWater-Dosing-App](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/) (static Vite + React + TypeScript SPA with zero-iframe GAS JSON integration and a normal `<a>` return link to `https://sodakdave.com`).
- **Single Source of Truth (Docs Sync Rule):** To prevent drift between sites, `Sodakdave-site` owns `/DESIGN.md` while `ClearWater-Dosing-App` owns its own Markdown docs, which are fetched live in the **Help → Design Docs** selector:
  - [ecosystem-conventions.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/ecosystem-conventions.md)
  - [architecture.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/architecture.md)
  - [gas-api-contract.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/gas-api-contract.md)
  - [pool-chemistry-spec.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/pool-chemistry-spec.md)
  - [deployment-guide.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/deployment-guide.md)

### 3.3 Thor XG32 RV Solar Manual (`/RvSolar.html`)
- Standalone static documentation page for the Revision 13 2021 Thor Magnitude / Omni XG32 electrical & solar build (Phases 1–8).
- Includes sticky return navigation (`← Back to Sodakdave` → `./`, `← Back to Projects` → `./#projects`), safety isolation warning callout, 10 Google Drive PDF binder cards, Google Sheets Cost Estimates BOM link, and Section 2 non-negotiable wiring/architecture standards.

---

## 4. Data Models & Relationships

### 4.1 Entity Relationship Diagram

```text
+-------------------+          1 : 0..N (optional)          +-------------------+
|      Project      | ------------------------------------> |       Idea        |
| (matched by title)|                                       |  id, project,     |
+-------------------+                                       |  priority, title, |
                                                            |  notes            |
                                                            +---------+---------+
                                                                      |
                                                                      | 1 : 0..N (optional;
                                                                      | standalone tasks
                                                                      | have ideaId = "")
                                                                      v
                                                            +-------------------+
                                                            |       Task        |
                                                            |  id, title,       |
                                                            |  priority (1-10), |
                                                            |  status, ideaId,  |
                                                            |  ideaTitle, url,  |
                                                            |  tags, description|
                                                            +-------------------+

+-------------------+
|       Tool        |  (independent collection)
+-------------------+
```

### 4.2 Schemas

#### Project & Tool
```json
{
  "id": "proj_1710000000000",
  "title": "Thor XG32 RV Solar",
  "description": "Complete RV Electrical & Solar Master Installation Manual...",
  "tags": ["RV Solar", "LiFePO4", "Installation Manual"],
  "url": "./RvSolar.html"
}
```

#### Idea
```json
{
  "id": "idea_1710000000000_ab12",
  "project": "ClearWater Dosing",
  "priority": "High",
  "title": "Add LSI target alerts",
  "notes": "Notify when LSI drifts outside -0.3 to +0.3",
  "completed": false,
  "completedAt": "",
  "createdAt": "2026-01-15T18:00:00.000Z"
}
```
- `priority`: `"High" | "Medium" | "Low"` (defaults to `"Medium"`).
- `completed`: Boolean indicating whether the idea is completed (`completedAt` stores the ISO timestamp when marked complete). Falls back to `localStorage['sodakdave_ideas_completed_local_v1']` if the live Apps Script `update` endpoint has not yet been updated to persist `completed`.
- `project`: Selected from live `projectsList` titles plus `"General / New Project"` / `"Future Project"`.

#### Task
```json
{
  "id": "task_1710000000000_cd34",
  "title": "Wire DC-DC umbilical",
  "description": "Route 22-ft Anderson SB175 harness with 150A fuse.",
  "priority": 2,
  "status": "In Progress",
  "ideaId": "idea_1710000000000_ab12",
  "ideaTitle": "Trailer power integration",
  "url": "https://...",
  "tags": ["Hardware", "Solar"],
  "createdAt": "2026-01-16T02:30:00.000Z"
}
```
- `priority`: Integer clamped to `1..10` (`1 = Highest`, `10 = Lowest`, default `5`).
  - **High band (`1–3`):** Red badge (`#fee2e2` / `#b91c1c`)
  - **Medium band (`4–7`):** Amber badge (`#fef3c7` / `#b45309`)
  - **Low band (`8–10`):** Slate badge (`#e2e8f0` / `#475569`)
- `status`: `"To Do" | "In Progress" | "Done"` (default `"To Do"`).
- `ideaId` / `ideaTitle`:
  - Empty string (`""`) denotes an **independent (standalone)** task.
  - Non-empty `ideaId` links the task to a parent Idea; `ideaTitle` is stored as a snapshot fallback if the parent Idea is later deleted, while live rendering resolves the current title from `ideasList` first.

---

## 5. Interactive Workflows & Shared Edit Architecture

Projects, Tools, Ideas, and Tasks share a unified client-side edit pattern designed for easy reuse across companion apps (such as ClearWater Dosing).

### 5.1 Named-User Authentication & Role Enforcement
1. **Named Accounts & First Sign-In Setup:** Named accounts are defined in `AUTH_DEFAULT_USERS` (currently `Dave` as `admin`) with zero pre-configured passwords. Opening `#auth-modal` calls `getAuthUsers` (returning only `{ name, role, hasPassword }` and `setupCodeRequired`). Accounts with `hasPassword === false` display a **Set up** badge and switch the modal into First Sign-In mode (`setInitialPassword`), optionally requiring `FIRST_SIGNIN_CODE`.
2. **Mobile-First Password Manager Isolation:** The modal uses large touch targets, user-picker chips, auto-focus on open and chip switches, and a visually hidden read-only `name="username" autocomplete="username"` input bound to `sodakdave-<lowercase-username>` so iOS Keychain, Safari, and Chrome save passwords separately per project.
3. **Session & Remembered Device Persistence:** On sign-in, the server issues a 64-character opaque 30-day token and stores only its SHA-256 hash. Client tab sessions are stored in `sessionStorage['sodakdave_editor_session_v1']`; when **Stay signed in on this device (30 days)** is checked, the token payload is also stored in a `SameSite=Strict` cookie named `sodakdave_editor_device_v1` (with `; Secure` on HTTPS). Raw passwords are never stored in cookies or `localStorage`. On app load, any stored token is silently revalidated via `authCheck({ token })`; Sign Out calls `revokeSession({ token })` and clears client storage.
4. **Role UI Rules & Admin Preview Mode:**
   - **Guest (signed out):** Read-only. All Edit toggles and admin/raw doc links are hidden; card completion buttons (`Mark Complete` / `Mark Done`) are rendered disabled and grayed out (`disabled`, `aria-disabled="true"`, `pointer-events: none`, grayscale).
   - **Member (standard user):** Can add/edit/complete Ideas and Tasks, but cannot see admin-only controls (Edit Projects, Edit Tools, Delete, Reorder, or raw doc links).
   - **Admin:** Full access across all sections, plus **Preview as Non-Admin** and **Preview as Guest** toggles inside the header user menu (with a top preview banner) to test role restrictions without signing out.
5. **Error Separation:** `401 Unauthorized` / expired sessions clear client state and prompt Sign In, while `403 Forbidden: Admin access required.` keeps the user signed in and surfaces a permission message.

### 5.2 Unified Add / Edit / Delete Flow
- A single collapsible form card (`#<section>-form-card`) handles both creation (`editing<Entity>Id === null`) and editing (`editing<Entity>Id !== null`).
- Deleting any item triggers the non-blocking Promise modal `showConfirmModal(message)` before issuing the API mutation.

### 5.3 Optimistic Drag-and-Drop & Button Reordering
Managed centrally via `reorderKinds_` and `attachReorder_`:
- Supports both HTML5 drag-and-drop (`draggable` cards with `.dragging` / `.drag-over` states) and accessible `↑` / `↓` buttons.
- **Optimistic update:** Splices the in-memory array and re-renders immediately, then sends `<kind>_reorder` with comma-separated `ids`.
- **Rollback:** If the backend rejects the reorder, the previous array snapshot is restored and re-rendered with an error message.
- **Tasks caveat:** Manual drag/arrow reordering is enabled when `Sort` is set to **Manual Order**; switching to **Priority (1 → 10)** sorts dynamically by numeric priority (with manual order as tie-breaker) and disables manual reorder controls.

### 5.4 Idea ↔ Task Cross-Navigation
- Each Idea card computes the number of linked tasks (`tasksList.filter(t => t.ideaId === idea.id).length`) and renders a clickable **`N Task(s)`** pill button (or `Tasks (0)` when editing) that calls `openTasksForIdea(idea.id)` — switching to the Tasks view filtered to that Idea.
- Opening `+ Add New` on the Tasks page while filtered to a specific parent Idea automatically pre-selects that Idea in the `Parent Idea` dropdown.
- Clicking a Task's `Idea: <Title>` chip jumps to the Ideas view.

### 5.5 Tasks Local Fallback Mechanism
Because the live Apps Script deployment may lag behind repo edits to `Code.gs`:
- Every `tasks_*` request (`tasks_list`, `tasks_add`, `tasks_update`, `tasks_delete`, `tasks_reorder`) tries the live Apps Script API first.
- If the request fails with a missing-endpoint or CORS HTML-fallback error (`isTasksEndpointMissingError_`: matches `Failed to fetch`, `Load failed`, `NetworkError`, `Unexpected token`, `JSON`, `Unknown action`, or `SyntaxError`/`TypeError` — **never** swallowing `Unauthorized`/`passcode` errors), the client transparently persists to `localStorage['sodakdave_tasks_local_v1']` and displays a subtle status hint to deploy updated `Code.gs`.
- Owner passcode verification still runs against the live `verify_passcode` endpoint before edit mode unlocks.

---

## 6. Backend API Contract

### 6.1 Active Endpoints

| Service | Environment | Base Endpoint |
|---|---|---|
| Hub API (`index.html`) | Production (`env=production`) | `https://script.google.com/macros/s/AKfycbwTQN2XN4GzrHA-j9fJMpUsLgOFoSvSarRpkx5nwfBdbklegKOpNQ6xoTeJfHhdhTLD/exec` |

*(For ClearWater Dosing's live GAS endpoint, camelCase JSON actions, and pool calibration specs, see ClearWater's own [gas-api-contract.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/gas-api-contract.md) and [pool-chemistry-spec.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/pool-chemistry-spec.md), also selectable directly in **Help → Design Docs**.)*

### 6.2 Hub API Actions (`GET` with Query Parameters)

All responses use JSON envelopes: `{ "ok": true, ... }` or `{ "ok": false, "code": 401|403|400, "error": "..." }`.  
Every request includes `env=production`. Mutating actions authenticate via `token` (preferred) or `user`+`passcode` through `resolveAuthCaller_` (standard writes) or `requireAdminCaller_` (`403` admin-only enforcement), acquiring `LockService.getScriptLock()` (`10000 ms` timeout) around Script Properties reads/writes.

| Domain | Action | Auth | Parameters | Response Payload |
|---|---|---|---|---|
| **Auth** | `getAuthUsers` | Public | — | `{ ok: true, users: [{ name, role, hasPassword }], setupCodeRequired }` |
| | `setInitialPassword` | Unclaimed user | `user, password, remember, [setupCode]` | `{ ok: true, editor, role, token, expiresAt }` |
| | `authCheck` | Credentials or token | `token` OR `user, passcode, remember` | `{ ok: true, editor, role, [token], expiresAt }` |
| | `revokeSession` | Token | `token` | `{ ok: true }` |
| | `verify_passcode` | Legacy / fallback | `passcode` or `token` | `{ ok: true, editor, role }` |
| **Projects** | `projects_list` | Public | — | `{ ok: true, projects: Project[] }` |
| | `projects_add` / `projects_update` / `projects_delete` / `projects_reorder` | Admin (`requireAdminCaller_`) | Item fields + `token` | `{ ok: true, projects: Project[] }` |
| **Tools** | `tools_list` | Public | — | `{ ok: true, tools: Tool[] }` |
| | `tools_add` / `tools_update` / `tools_delete` / `tools_reorder` | Admin (`requireAdminCaller_`) | Item fields + `token` | `{ ok: true, tools: Tool[] }` |
| **Ideas** | `list` | Public | — | `{ ok: true, ideas: Idea[] }` |
| | `add` / `update` | Authenticated (`resolveAuthCaller_`) | `project, priority, title, notes, completed, token` | `{ ok: true, ideas: Idea[] }` |
| | `delete` / `ideas_reorder` | Admin (`requireAdminCaller_`) | `id` or `ids` (CSV) + `token` | `{ ok: true, ideas: Idea[] }` |
| **Tasks** | `tasks_list` | Public | — | `{ ok: true, tasks: Task[] }` |
| | `tasks_add` / `tasks_update` | Authenticated (`resolveAuthCaller_`) | Task fields + `token` | `{ ok: true, tasks: Task[] }` |
| | `tasks_delete` / `tasks_reorder` | Admin (`requireAdminCaller_`) | `id` or `ids` (CSV) + `token` | `{ ok: true, tasks: Task[] }` |

### 6.3 Script Properties Keys (`/Code.gs`)
- `SODAKDAVE_AUTH_USERS_V1` — JSON map of named user accounts (`name`, `role`, per-user random `salt`, iterated salted SHA-256 `passwordHash`, `passwordSetAt`).
- `SODAKDAVE_AUTH_SESSIONS_V1` — JSON map of active session SHA-256 token hashes (`editor`, `role`, `createdAtMs`, `expiresAtMs`), pruned on write.
- `FIRST_SIGNIN_CODE` *(optional)* — If set in Script Properties, required during first-sign-in password setup (`constantTimeEquals_`).
- `IDEA_PASSCODE` *(legacy fallback)* — Preserved for backwards compatibility during rollout.
- `PROJECT_IDEAS` — JSON array of saved Ideas.
- `PROJECT_TASKS` — JSON array of saved Tasks.
- **Maintenance helper:** Run `resetUserPassword('Dave')` directly in the Apps Script editor to clear a user's salt & password hash and revoke all active sessions for that user.
- *(Live deployment also maintains Script Properties for Projects and Tools. Once `CUSTOM_PROJECTS_SEEDED` is `'true'`, `getProjects(env)` reads from Script Properties rather than the hardcoded `PROJECTS` array, so live card URL changes should be made through **Edit Projects** in the web app UI.)*

---

## 7. Visual & UI Design System

| Token | Value | Usage |
|---|---|---|
| `--bg` | `#f1f5f9` | Page canvas background (Slate 100) |
| `--surface` | `#ffffff` | Cards, forms, modals |
| `--nav-bg` | `#0f172a` | Sticky dark top navigation bar (Slate 900) |
| `--text` | `#0f172a` | Primary typography |
| `--muted` | `#475569` | Secondary copy & metadata (Slate 600) |
| `--border` | `#cbd5e1` | Card & input borders (Slate 300) |
| `--accent` | `#0369a1` | Primary CTAs, links, card title buttons (Sky 700) |
| `--accent-hover` | `#0284c7` | Hover & active nav state (Sky 600) |
| `--tag-bg` / `--tag-text` | `#e0f2fe` / `#0369a1` | Category & tag chips |

### Layout & Component Conventions
- **Typography:** System UI stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`), `1.6` body line-height.
- **Container:** `max-width: 960px` centered main column.
- **Buttons:** Centered text (`justify-content: center; text-align: center`) across all primary, secondary, nav, modal, and card buttons. Card title links on Projects & Tools span `width: 100%`.
- **Grid:** Responsive auto-fill card grid (`repeat(auto-fill, minmax(280px, 1fr))` / single-column stack on narrow viewports).
- **Status Badges (Tasks):**
  - `To Do`: Cool neutral slate
  - `In Progress`: Sky blue
  - `Done`: Emerald green

---

## 8. Deployment & Operations

### Production (GitHub Pages — Single Environment)
1. Preview UI changes locally or in AI Studio (`server.js`).
2. Push static changes (`index.html`, `RvSolar.html`, `DESIGN.md`, etc.) to the default branch of `sodakdave-cloud/Sodakdave-site`.
3. GitHub Pages automatically publishes to `https://sodakdave.com` using `/CNAME`.

### Backend (Google Apps Script)
1. Update `Code.gs` in the Google Apps Script project bound to deployment `AKfycbwTQN2XN4GzrHA-j9fJMpUsLgOFoSvSarRpkx5nwfBdbklegKOpNQ6xoTeJfHhdhTLD`.
2. Ensure `IDEA_PASSCODE` is set in **Project Settings → Script Properties**.
3. Go to **Deploy → Manage deployments → Edit → New version** so the Web App URL stays unchanged (**Execute as: Me**, **Who has access: Anyone**).

### Local / AI Studio Preview
```bash
npm install
npm run dev   # Launches Express static server on http://0.0.0.0:3000
```

---

## 9. Action Items

1. **Backend Parity for `tasks_*` and `projects_*`/`tools_*`:**
   - Ensure the live Apps Script deployment includes the `tasks_*` handlers (`tasks_list`, `tasks_add`, `tasks_update`, `tasks_delete`, `tasks_reorder`) alongside the existing `projects_*`, `tools_*`, and Ideas handlers, published as a new version on the active deployment so Tasks sync to Script Properties instead of falling back to browser `localStorage`.
2. **ClearWater Dosing URL Sync:** Both `index.html` and `Code.gs` point ClearWater Dosing to `https://sodakdave-cloud.github.io/ClearWater-Dosing-App/`. Because the live Apps Script backend reads from Script Properties once `CUSTOM_PROJECTS_SEEDED === 'true'`, make sure the live ClearWater Dosing card is also updated via **Edit Projects** in the web app UI.
