# Sodakdave-site — System & Software Design Document

**Project:** `sodakdave.com` (`sodakdave-cloud/Sodakdave-site`)  
**Owner:** Dave Butterfield  
**Purpose:** Central personal project hub for live web apps, developer tools, project ideas with AI Instructions generation, and technical documentation (including the Thor XG32 RV Solar manual and links to companion apps like ClearWater Dosing).

---

## 1. Architecture Overview

`Sodakdave-site` uses a **static-first, zero-framework frontend** backed by a single **Google Apps Script JSON endpoint** and hosted directly in production on **GitHub Pages** (`CNAME` → `sodakdave.com`). Because the hub and its companion apps are personal/household-only, there is no separate staging deployment—AI Studio's preview server (`server.js`) handles pre-push testing and GitHub provides instant rollback.

```text
+-------------------------------------------------------------------------+
|                           Browser Client                                |
|                                                                         |
|  /index.html                  Main Hub SPA (#home|#projects|#tools|     |
|                               #ideas|#help)                             |
|  /RvSolar.html                Thor XG32 RV Solar Master Manual (Rev 13) |
|  /DESIGN.md                   Live design doc rendered in Help tab      |
|  /version.json                Build & version metadata (auto-bumped)    |
|                                                                         |
|  Client Storage (isolated under sodakdave prefix):                      |
|   - sessionStorage['sodakdave_editor_session_v1'] (tab session token)   |
|   - cookie['sodakdave_editor_device_v1'] (30-day remembered device)     |
|   - localStorage['sodakdave_user_avatars_v1'] (avatar photo cache)      |
|   - localStorage['sodakdave_app_version_v1'] (footer version cache)     |
|   - localStorage['sodakdave_ideas_status_local_v1'] (status fallback)   |
|   - localStorage['sodakdave_ideas_ai_local_v1'] (AI flag fallback)      |
|   - localStorage['sodakdave_ideas_design_notes_local_v1'] (Notes cache) |
+-------------------+-----------------------------------+-----------------+
                    | Static HTML/CSS/JS/MD/JSON        | HTTPS GET/POST JSON
                    v                                   v
+---------------------------------------+   +-----------------------------+
| Hosting & Automation Layer            |   | Google Apps Script Backend  |
| - Production: GitHub Pages            |   |                             |
|   (sodakdave.com via /CNAME)          |   | Hub API (Code.gs)           |
| - CI: GitHub Actions auto-bump        |   |  - Script Properties Store  |
|   (.github/workflows/bump-version.yml)|   |  - LockService mutex        |
| - Preview/Dev: Express (server.js)    |   |  - doGet + doPost(saveAvatar|
|   Port 3000, blocks internal files    |   |    & saveVersion, CORS-free)|
+---------------------------------------+   +-----------------------------+
```

### Architectural Principles
- **Zero frontend build step:** Plain semantic HTML, CSS custom properties, and vanilla ES2017+ JavaScript in single-file entry points for instant deployment on GitHub Pages.
- **No browser-native blocking dialogs:** All authentication, confirmation, project picker, AI instructions, version management, admin re-auth, and build info flows use custom HTML modals (`#auth-modal`, `#confirm-modal`, `#ai-project-picker-modal`, `#ai-instructions-modal`, `#version-modal`, `#admin-reauth-modal`, `#build-info-modal`) so everything works identically in standalone browsers and sandboxed iframes.
- **Progressive cloud persistence:** Lists, avatars, and app version load from Google Apps Script on startup, seed sensible defaults for Projects and Tools if offline, and preserve local fallbacks for Ideas status/AI flags until updated `Code.gs` handlers are deployed.
- **Isolated named-user & role-based security:** Public read-only Guest access with per-user salted hashed passwords, 30-day opaque server-hashed session tokens, server-side role enforcement (`admin` vs `member`), and secondary admin password re-verification for version changes—isolated under the `sodakdave` prefix.

---

## 2. Repository Structure

| Path | Role |
|---|---|
| `/index.html` | Production main hub SPA (`Home`, `Projects`, `Tools`, `Ideas`, `Help`). |
| `/DESIGN.md` | System & software design document rendered live inside the Help → Design Docs tab. |
| `/RvSolar.html` | Revision 13 Thor XG32 RV Electrical & Solar Master Manual & Google Drive binder hub. |
| `/version.json` | Canonical version and build metadata (`version`, `buildNumber`, `buildDate`, `updatedAt`, `commit`, `branch`, `environment`). |
| `/scripts/bump-version.mjs` | Node script that bumps `patch` / `minor` / `major` / `date` versions, records git commit/branch/build timestamp, and syncs `version.json`, `package.json`, and `index.html`. |
| `/.github/workflows/bump-version.yml` | GitHub Action that automatically increments the patch version and build number on every push to `main` (skipping bot/release commits). |
| `/Code.gs` | Google Apps Script backend (`doGet` + `doPost` JSON API + legacy `HtmlService` fallback). |
| `/Landing.html` | Legacy Apps Script HTML template rendered when `Code.gs` is opened directly without `?action=`. |
| `/appsscript.json` | Apps Script manifest (V8 runtime, `America/Los_Angeles`, `ANYONE_ANONYMOUS` web app). |
| `/server.js` | Express static server (`0.0.0.0:3000`) for local/AI Studio preview with sensitive-file blocklist. |
| `/package.json` | Node ESM manifest (`express`, `dev`/`start`, `build`/`lint`, `version:patch|minor|major|date`). |
| `/CNAME` | GitHub Pages custom domain binding (`sodakdave.com`). |
| `/metadata.json` | AI Studio applet metadata. |

### Express Preview Guardrails (`/server.js`)
Serves static files from the repository root while returning HTTP `404` for internal/config paths:
- Blocked files: `/server.js`, `/package.json`, `/package-lock.json`, `/metadata.json`, `/Code.gs`, `/appsscript.json`, `/CNAME`
- Blocked prefixes: `/node_modules`, `/.git`

---

## 3. Pages, Views & Routing

### 3.1 Main Hub (`/index.html`)
Uses client-side view switching (`showView(viewName)`) with URL hash initialization (`#home`, `#projects`, `#tools`, `#ideas`, `#help`).

| View | Section ID | Nav Button | Purpose |
|---|---|---|---|
| **Home** | `#view-home` | `#nav-home` | Hero summary with primary CTAs to Projects, Tools, and Ideas. |
| **Projects** | `#view-projects` | `#nav-projects` | Editable/reorderable portfolio cards (ClearWater Dosing, Heirloom, Thor XG32 RV Solar, etc.). |
| **Tools** | `#view-tools` | `#nav-tools` | Editable/reorderable quick-launch links (Google AI, Apps Script, AI Studio, Drive, GitHub). |
| **Ideas** | `#view-ideas` | `#nav-ideas` | Single-column backlog of project ideas with inline Project, Priority, Status, and AI controls, rich filters, and priority-sorted AI Instructions generation. |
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
+-------------------+          1 : 0..N                     +-------------------+
|      Project      | ------------------------------------> |       Idea        |
| (matched by title)|                                       |  id, project,     |
+-------------------+                                       |  priority, title, |
                                                            |  notes, status,   |
                                                            |  completed, ai    |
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
  "designNotes": "Reference spec: https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/pool-chemistry-spec.md",
  "status": "Open",
  "completed": false,
  "completedAt": "",
  "ai": true,
  "createdBy": "Dave",
  "updatedBy": "Dave",
  "createdAt": "2026-01-15T18:00:00.000Z"
}
```
- `project`: Required on creation (form defaults to blank `Select project...`), populated from live `projectsList` titles plus `"Future Project"`. Editable inline from each Idea card via dropdown.
- `priority`: `"High" | "Medium" | "Low"` (defaults to `"Medium"`). Editable inline from each Idea card via dropdown.
- `notes` (**Details** in UI): Implementation description included in AI Instructions (preserved under the `notes` key for backwards compatibility with existing records).
- `designNotes` (**Notes** in UI): Separate scratchpad for design thoughts, AI input, and clickable links (plain `https://...` / `www....` URLs or Markdown `[Label](https://...)` links rendered safely via DOM nodes). **Excluded from AI Instructions**; falls back to `localStorage['sodakdave_ideas_design_notes_local_v1']` until `Code.gs` is redeployed.
- `status`: `"Draft" | "Open" | "In Progress" | "Completed"` (defaults to `"Open"`, mirrored with boolean `completed` and ISO `completedAt`; `"Draft"` represents early ideas before they are ready to be designed). Editable inline via card status radio buttons; falls back to `localStorage['sodakdave_ideas_status_local_v1']` if `Code.gs` has not been redeployed.
- `ai`: Boolean indicating whether the idea is tagged for AI workflows (defaults to `true` for new/active ideas). Editable inline via card **AI** checkbox; falls back to `localStorage['sodakdave_ideas_ai_local_v1']`.
- `createdBy` / `updatedBy`: Authenticated editor name recorded by `Code.gs` on creation and updates.

#### Build Info (`/version.json`)
```json
{
  "version": "1.1.2",
  "buildNumber": 3,
  "buildDate": "2027-01-02T05:08:43Z",
  "updatedAt": "2027-01-02",
  "commit": "a1b2c3d",
  "branch": "main",
  "environment": "production"
}
```

---

## 5. Interactive Workflows & Shared Edit Architecture

Projects, Tools, and Ideas share a unified client-side edit pattern designed for easy reuse across companion apps (such as ClearWater Dosing).

### 5.1 Named-User Authentication, Avatars & Role Enforcement
1. **Named Accounts & First Sign-In Setup:** Named accounts are defined in `AUTH_DEFAULT_USERS` (currently `Dave` as `admin`) with zero pre-configured passwords. Opening `#auth-modal` calls `getAuthUsers` (returning only `{ name, role, hasPassword }` and `setupCodeRequired`). Accounts with `hasPassword === false` display a **Set up** badge and switch the modal into First Sign-In mode (`setInitialPassword`), optionally requiring `FIRST_SIGNIN_CODE`.
2. **Mobile-First Password Manager Isolation:** The modal uses large touch targets, user-picker chips, auto-focus on open and chip switches, and a visually hidden read-only `name="username" autocomplete="username"` input bound to `sodakdave-<lowercase-username>` so iOS Keychain, Safari, and Chrome save passwords separately per project.
3. **Session & Remembered Device Persistence:** On sign-in, the server issues a 64-character opaque 30-day token and stores only its SHA-256 hash. Client tab sessions are stored in `sessionStorage['sodakdave_editor_session_v1']`; when **Stay signed in on this device (30 days)** is checked, the token payload is also stored in a `SameSite=Strict` cookie named `sodakdave_editor_device_v1` (with `; Secure` on HTTPS). Raw passwords are never stored in cookies or `localStorage`. On app load, any stored token is silently revalidated via `authCheck({ token })`; Sign Out calls `revokeSession({ token })` and clears client storage.
4. **Header Avatar & Photo Sync:** Signed-in users get a circular header avatar trigger displaying their uploaded photo (or initial). Uploading a photo crops/resizes it to a compact JPEG (`<= 7200` chars client-side; `8500` char server limit), caches it in `localStorage['sodakdave_user_avatars_v1']`, and syncs it via `doPost` `saveAvatar` (`Content-Type: text/plain;charset=utf-8` to avoid CORS preflight) and `doGet` `getAvatar`.
5. **Role UI Rules & Admin Preview Mode:**
   - **Guest (signed out):** Read-only. All Edit toggles and admin/raw doc links are hidden; inline Idea controls (Project dropdown, Priority dropdown, Status radios, AI checkbox) are disabled and grayed out (`disabled`, `aria-disabled="true"`, `pointer-events: none`, grayscale).
   - **Member (standard user):** Can add/edit/update Ideas, but cannot see admin-only controls (Edit Projects, Edit Tools, Delete, Reorder, Manage Version, or raw doc links).
   - **Admin:** Full access across all sections, automatic Edit Mode when opening `#ideas` (with **Done Editing** exiting normally), **Manage Version** in the avatar menu, and **Preview as Non-Admin** / **Preview as Guest** toggles (with a top `#role-preview-banner` and **Exit Preview** button).
6. **Error Separation:** `401 Unauthorized` / expired sessions clear client state and prompt Sign In, while `403 Forbidden: Admin access required.` keeps the user signed in and surfaces a permission message.

### 5.2 Unified Add / Edit / Delete & Reordering
- A single collapsible form card (`#<section>-form-card`) handles both creation (`editing<Entity>Id === null`) and editing (`editing<Entity>Id !== null`). On Ideas, **Delete Idea** lives inside the Edit Idea form (Admin-only).
- Deleting any item triggers the non-blocking Promise modal `showConfirmModal(message)` before issuing the API mutation.
- **Optimistic Drag-and-Drop & Button Reordering:** Managed centrally via `reorderKinds_` and `attachReorder_` for Projects, Tools, and Ideas. Supports HTML5 drag-and-drop and accessible `↑` / `↓` buttons with instant optimistic UI updates and automatic rollback on backend error.

### 5.3 Ideas Filtering & AI Instructions Workflow
1. **Filters:** Saved Ideas filter by **Project**, **Priority** (`All Priorities`, `High`, `Medium`, `Low`), **Status** (`Not Completed` default, `All Statuses`, `Draft`, `Open`, `In Progress`, `Completed`), and **Show AI** checkbox.
2. **Manual Selection:** Each Idea card includes a **Select** checkbox (`selectedIdeaIdsForAi` Set) driving the **AI Instructions** button (which displays the selected count when `> 0`).
3. **Empty Selection Helper:** Clicking **AI Instructions** with 0 ideas selected prompts via `showConfirmModal` to **Select All (N)** currently visible filtered ideas and marks their card checkboxes as selected.
4. **Single vs. Multi-Project Handling:**
   - If all selected ideas belong to **1 project** (case- and whitespace-normalized), instructions generate immediately without asking.
   - If selected ideas span **more than 1 project**, `#ai-project-picker-modal` lists each project with its selected idea count and generates instructions only for the chosen project (updating card checkboxes to match the exact included ideas; canceling clears selections).
5. **Formatting & Priority Sorting:** Ideas are sorted `High → Medium → Low`. Each item uses its **Details** (`idea.notes`) when present, falling back to **Idea Title** only if Details is empty. The separate **Notes** (`idea.designNotes`) field is never included in AI Instructions.
6. **Deferred Copy & Status Move (`#ai-instructions-modal`):**
   - Opening the modal previews the instructions without automatically copying or mutating statuses.
   - Clicking **Copy/Move/Close** copies the text to the clipboard, moves the included ideas to **In Progress** (when signed in), unchecks all Ideas cards, and closes the modal.
   - Clicking **Cancel** (or backdrop/Escape) unchecks selected ideas and closes without modifying statuses.

### 5.4 Version Management & Full Build Information
- **Footer Build Summary & Modal:** The footer renders a clickable button (`#app-version`) showing `v<version> · Build #<n> · [commit] · <date> · <branch>`. Clicking it opens `#build-info-modal` with Version, Build, Built timestamp, Commit, Branch, Environment, and a **Copy Build Info** button.
- **Password-Protected Manage Version (Admin-Only):** Selecting **Manage Version** in the header avatar menu always triggers `#admin-reauth-modal`, requiring the signed-in admin to re-enter their password (verified live via `authCheck` / `verify_passcode`) before unlocking `#version-modal` (also guarded in `handleVersionSubmit_` by `versionModalUnlocked`). The modal offers `+ Patch`, `+ Minor`, `+ Major`, `Date Build`, and custom version input, saving locally and syncing via `saveVersion`.
- **Automatic GitHub Bumping & Numeric Resolution:** `.github/workflows/bump-version.yml` runs `node scripts/bump-version.mjs patch` on every push to `main` (skipping bot/release/`[skip ci]` commits) to increment the patch version and build number and record the commit SHA, branch, and UTC build timestamp. On load, `loadAppVersion_()` compares versions numerically across `index.html`, `version.json` (`cache: 'no-store'`), `localStorage`, and `Code.gs` (`getVersion`) so newly pushed versions always supersede older cached values.

---

## 6. Backend API Contract

### 6.1 Active Endpoints

| Service | Environment | Base Endpoint |
|---|---|---|
| Hub API (`index.html`) | Production (`env=production`) | `https://script.google.com/macros/s/AKfycbwTQN2XN4GzrHA-j9fJMpUsLgOFoSvSarRpkx5nwfBdbklegKOpNQ6xoTeJfHhdhTLD/exec` |

*(For ClearWater Dosing's live GAS endpoint, camelCase JSON actions, and pool calibration specs, see ClearWater's own [gas-api-contract.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/gas-api-contract.md) and [pool-chemistry-spec.md](https://sodakdave-cloud.github.io/ClearWater-Dosing-App/docs/pool-chemistry-spec.md), also selectable directly in **Help → Design Docs**.)*

### 6.2 Hub API Actions (`GET` with Query Parameters, plus `POST` for Avatar Upload)

All responses use JSON envelopes: `{ "ok": true, ... }` or `{ "ok": false, "code": 401|403|400, "error": "..." }`.  
Every request includes `env=production`. Mutating actions authenticate via `token` (preferred) or `user`+`passcode` through `resolveAuthCaller_` (standard writes) or `requireAdminCaller_` (`403` admin-only enforcement), acquiring `LockService.getScriptLock()` (`10000 ms` timeout) around Script Properties reads/writes.

| Domain | Action | Auth | Parameters | Response Payload |
|---|---|---|---|---|
| **Auth** | `getAuthUsers` | Public | — | `{ ok: true, users: [{ name, role, hasPassword }], setupCodeRequired }` |
| | `setInitialPassword` | Unclaimed user | `user, password, remember, [setupCode]` | `{ ok: true, editor, role, token, expiresAt }` |
| | `authCheck` | Credentials or token | `token` OR `user, passcode, remember` | `{ ok: true, editor, role, [token], expiresAt }` |
| | `revokeSession` | Token | `token` | `{ ok: true }` |
| | `verify_passcode` | Legacy / fallback | `passcode` or `token` | `{ ok: true, editor, role }` |
| **Profile & Version** | `getAvatar` | Public | `user` | `{ ok: true, user, avatarUrl }` |
| | `saveAvatar` (`POST`) | Authenticated (`resolveAuthCaller_`) | JSON body (`text/plain`): `action, token, avatarUrl` | `{ ok: true, editor, avatarUrl }` |
| | `getVersion` | Public | — | `{ ok: true, version, updatedAt, updatedBy }` |
| | `saveVersion` (`GET`/`POST`) | Admin (`requireAdminCaller_`) | `version, token` | `{ ok: true, version, updatedAt, updatedBy }` |
| **Projects** *(live deployment)* | `projects_list` | Public | — | `{ ok: true, projects: Project[] }` |
| | `projects_add` / `projects_update` / `projects_delete` / `projects_reorder` | Admin (`requireAdminCaller_`) | Item fields + `token` | `{ ok: true, projects: Project[] }` |
| **Tools** *(live deployment)* | `tools_list` | Public | — | `{ ok: true, tools: Tool[] }` |
| | `tools_add` / `tools_update` / `tools_delete` / `tools_reorder` | Admin (`requireAdminCaller_`) | Item fields + `token` | `{ ok: true, tools: Tool[] }` |
| **Ideas** | `list` | Public | — | `{ ok: true, ideas: Idea[] }` |
| | `add` / `update` (`GET`/`POST`) | Authenticated (`resolveAuthCaller_`) | `project, priority, title, notes, designNotes, status, completed, ai, token` | `{ ok: true, ideas: Idea[] }` |
| | `delete` / `ideas_reorder` *(live)* | Admin (`requireAdminCaller_`) | `id` or `ids` (CSV) + `token` | `{ ok: true, ideas: Idea[] }` |

### 6.3 Script Properties Keys (`/Code.gs`)
- `SODAKDAVE_AUTH_USERS_V1` — JSON map of named user accounts (`name`, `role`, per-user random `salt`, iterated salted SHA-256 `passwordHash`, `passwordSetAt`).
- `SODAKDAVE_AUTH_SESSIONS_V1` — JSON map of active session SHA-256 token hashes (`editor`, `role`, `createdAtMs`, `expiresAtMs`), pruned on write.
- `SODAKDAVE_AVATAR_V1_<user>` — Compact JPEG/PNG/WebP data URL (`<= 8500` chars server limit; client resizes to `<= 7200` chars) for a named user's avatar photo.
- `SODAKDAVE_APP_VERSION_V1` — JSON record `{ version, updatedAt, updatedBy }` storing the latest manually saved footer version override.
- `FIRST_SIGNIN_CODE` *(optional)* — If set in Script Properties, required during first-sign-in password setup (`constantTimeEquals_`).
- `IDEA_PASSCODE` *(legacy fallback)* — Preserved for backwards compatibility during rollout.
- `PROJECT_IDEAS` — JSON array of saved Ideas.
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
- **Grids:** Responsive auto-fill card grid (`repeat(auto-fill, minmax(280px, 1fr))`) for Projects and Tools; single-column full-width card layout for Ideas (`#ideas-grid`).
- **Idea Priority & Status Styling:**
  - `High` (Red), `Medium` (Amber), `Low` (Slate)
  - `Draft` (Violet), `Open` (Neutral), `In Progress` (Sky blue), `Completed` (Emerald green, struck-through title)

---

## 8. Deployment & Operations

### Production (GitHub Pages — Single Environment)
1. Preview UI changes locally or in AI Studio (`server.js`).
2. Push static changes (`index.html`, `RvSolar.html`, `DESIGN.md`, etc.) to `main` on `sodakdave-cloud/Sodakdave-site`.
3. `.github/workflows/bump-version.yml` automatically bumps the patch version and build number in `version.json`, `package.json`, and `index.html`, commits with `[skip ci]`, and pushes back to `main`.
4. GitHub Pages automatically publishes to `https://sodakdave.com` using `/CNAME`.

### Backend (Google Apps Script)
1. Update `Code.gs` in the Google Apps Script project bound to deployment `AKfycbwTQN2XN4GzrHA-j9fJMpUsLgOFoSvSarRpkx5nwfBdbklegKOpNQ6xoTeJfHhdhTLD`.
2. Ensure `IDEA_PASSCODE` is set in **Project Settings → Script Properties**.
3. Go to **Deploy → Manage deployments → Edit → New version** so the Web App URL stays unchanged (**Execute as: Me**, **Who has access: Anyone**).

### Local / AI Studio Preview & Version Scripts
```bash
npm install
npm run dev            # Launches Express static server on http://0.0.0.0:3000
npm run version:patch  # Manually bump patch version & build metadata
npm run version:minor  # Manually bump minor version & build metadata
npm run version:major  # Manually bump major version & build metadata
npm run version:date   # Set date-based build version (YYYY.MM.DD.N)
```

---

## 9. Action Items

1. **Redeploy `Code.gs` for Cloud Sync:** Publish a new version on the active Google Apps Script deployment so Idea `status` / `ai` flags, user avatars (`saveAvatar` / `getAvatar`), and manual footer version overrides (`saveVersion` / `getVersion`) sync across all devices without relying on browser `localStorage` fallbacks.
2. **ClearWater Dosing URL Sync:** Both `index.html` and `Code.gs` point ClearWater Dosing to `https://sodakdave-cloud.github.io/ClearWater-Dosing-App/`. Because the live Apps Script backend reads from Script Properties once `CUSTOM_PROJECTS_SEEDED === 'true'`, ensure the live ClearWater Dosing card matches via **Edit Projects** in the web app UI.
