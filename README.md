<div align="center">

<img src="app-icon.svg" width="88" alt="HangTask icon" />

# HangTask

**Your tasks, hanging on your desktop.**

Small task tags hang on strings from the top-right corner of your screen.
Click one to see its progress, subtasks, team, deadline, charts and project files in a compact popup.

Windows 10 / 11 · Offline · ~3 MB installer · Tauri 2 + React

<img src="docs/screenshots/hanging-cards-popup.png" width="520" alt="Hanging task cards with the task popup open" />

</div>

---

## Features

**Hanging desktop cards**
- Glass, paper, solid or outline tags with a gentle swing animation, chosen per category
- Each card shows a progress ring, icon / image / first-letter avatar, status, deadline and priority
- Transparent, always on top and hidden from the taskbar. The window shrinks to fit the cards, so it barely takes any desktop space
- Drag the rod at the top to move the cards anywhere. Compact mode shows tiny round tags

**Task popup** (click any card)
- **Overview:** overall %, total / done / pending / overdue counts, start date, deadline, days remaining or overdue warning, completion donut, subtasks-by-status chart
- **Subtasks:** add, tick off, edit, assign, set status, deadline and progress
- **Team:** members with photo or initials, assigned and completed counts, what each person is working on, workload chart
- **Files:** linked folders and documents. Opens folders in Explorer and documents in their default apps, and flags moved or deleted files with a **Locate** button
- Clicking outside or pressing Esc closes it. ⤢ opens the full task in the dashboard

**Dashboard window**
- All / Active / Completed / Overdue views with search, status filter and sorting by deadline, priority, progress or name
- Create, edit and delete tasks. Pick categories, accent colors, built-in icons or your own image
- Team members and categories management
- Settings: show/hide cards, start with Windows, position, size, opacity, animations, theme, visible-card limit, string length, spacing, compact mode

**Under the hood**
- All data stays on your PC in a local SQLite database, with versioned migrations
- Task progress is calculated automatically from subtasks, and **Overdue** is derived from deadlines
- Linked files are never copied. Only their paths are stored
- Single instance, system-tray menu, start-with-Windows support (cards only, no dashboard), crash log

## Screenshots

| Dashboard | Task details |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Task detail](docs/screenshots/task-detail.png) |
| **Task editor** | **Settings** |
| ![Task editor](docs/screenshots/task-editor.png) | ![Settings](docs/screenshots/settings.png) |

| Popup – Subtasks | Popup – Team | Popup – Files |
|---|---|---|
| ![Subtasks](docs/screenshots/popup-subtasks.png) | ![Team](docs/screenshots/popup-team.png) | ![Files](docs/screenshots/popup-files.png) |

> The screenshots use example data. A fresh install starts empty.

## Install

Download `HangTask_x.y.z_x64-setup.exe` from the [Releases](../../releases) page and run it.
It installs per-user (no admin needed). WebView2 is already part of Windows 10/11; if it is missing, the installer fetches it.

After installing:
1. Open **HangTask** and click **New task**. The task appears as a hanging card at the top-right.
2. Go to **Settings → Start with Windows** to have your cards waiting every time you sign in.
3. Closing the dashboard keeps the cards running. Use the **tray icon** to reopen the dashboard, show or hide the cards, or quit.

## Build from source

### Prerequisites

| Tool | Notes |
|---|---|
| [Node.js](https://nodejs.org) 18+ | |
| [Rust](https://rustup.rs) (stable, MSVC) | `rustup-init.exe --profile minimal` is enough |
| Microsoft C++ Build Tools | Only the **MSVC x64/x86 build tools** and a **Windows 11 SDK** are needed |

Minimal install with `winget` (≈ 2.5 GB for the Build Tools):

```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--wait --passive --add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 --add Microsoft.VisualStudio.Component.Windows11SDK.22621"
winget install --id Rustlang.Rustup -e
```

> **Short on space on C:?** Set the `RUSTUP_HOME` and `CARGO_HOME` environment variables to a folder on another drive (e.g. `D:\dev\rustup`, `D:\dev\cargo`) **before** installing Rust, and add `%CARGO_HOME%\bin` to `PATH`.

### Run

```powershell
git clone https://github.com/<your-username>/hangtask.git
cd hangtask
npm install
npm run tauri dev      # development (first Rust build takes a few minutes)
```

### Build the installer

```powershell
npm run tauri build
```

The installer is written to `src-tauri/target/release/bundle/nsis/HangTask_<version>_x64-setup.exe`.

The `src-tauri/target` folder grows to a few GB during builds and is safe to delete afterwards.

## How it works

```
┌──────────────────────┐   click   ┌──────────────────────┐
│  floating window     │ ────────▶ │  popup window        │
│  (transparent cards) │           │  (task dashboard)    │
└──────────┬───────────┘           └──────────┬───────────┘
           │        "data-changed" event      │
           └──────────────┬───────────────────┘
                          ▼
              ┌───────────────────────┐        ┌──────────────┐
              │  main window          │ ─────▶ │ SQLite (local)│
              │  (management)         │        └──────────────┘
              └───────────────────────┘
```

- **Three Tauri windows, one React bundle.** Each window loads only its own code by window label, so the always-on cards window stays light. The charts library is loaded only by the popup and dashboard.
- **Popup** is created hidden at startup and moved next to the clicked card, so it opens instantly. It hides on blur (click outside).
- **Sync:** every write goes through `src/lib/repo.ts`, which then broadcasts a `data-changed` event. Each window's Zustand store reloads from SQLite.
- **Rust side** (`src-tauri/src/lib.rs`): SQL / autostart / dialog / opener / single-instance plugins, tray menu, a panic hook that writes `crash.log`, and small commands to open, reveal and check file paths.

### Data location

| What | Where |
|---|---|
| Database | `%APPDATA%\com.hangtask.desktop\hangtask.db` |
| Crash log | `%LOCALAPPDATA%\com.hangtask.desktop\logs\crash.log` |

### Database tables

`tasks`, `subtasks`, `team_members`, `task_assignments`, `categories`, `linked_folders`, `linked_documents`, `application_settings`. See [`src-tauri/migrations/0001_init.sql`](src-tauri/migrations/0001_init.sql). Deleting a task cascades to its subtasks, assignments and links. Deleting a member or category un-assigns rather than deletes.

To change the schema, add a new `000N_*.sql` file and register it in `migrations()` in `src-tauri/src/lib.rs`. Never edit an already-released migration.

## Project structure

```
src/
  lib/            db access, repository (all writes), progress & deadline logic, types
  store/          Zustand store + cross-window sync
  components/     shared UI, charts, task panels (used by popup and dashboard)
  windows/
    floating/     hanging cards window
    popup/        compact task popup
    main/         management window and its views
src-tauri/
  migrations/     SQLite schema
  capabilities/   window permissions
  src/lib.rs      plugins, tray, file commands, crash log
docs/screenshots/ README images
```

## Tech stack

[Tauri 2](https://tauri.app) · [React 18](https://react.dev) + TypeScript · [Tailwind CSS 4](https://tailwindcss.com) · SQLite via [tauri-plugin-sql](https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/sql) · [Recharts](https://recharts.org) · [Zustand](https://github.com/pmndrs/zustand) · [Lucide](https://lucide.dev)

## Troubleshooting

- **Cards disappeared:** right-click the tray icon → *Show / Hide Hanging Cards*, or turn on *Settings → Show hanging task cards*.
- **Cards are off-screen after changing monitors:** choose *Top right* in *Settings → Panel position*.
- **A linked file shows "Locate":** it was moved or deleted. Click *Locate* to point to its new place.
