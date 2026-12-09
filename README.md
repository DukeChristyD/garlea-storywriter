# Garlea — Production Interactive Storywriter Studio

**Garlea** is a collaborative interactive fiction and narrative studio inspired by Inky, with Firebase sync, Discord server membership sign-in, webhook alerts, and 7-day story version history.

---

## Key Features

1. **Garlea Intro & Discord Authentication**:
   - Sign in with Discord and verify membership in the configured server before opening the workspace.
2. **Chrome / Opera Vertical Story Tabs**:
   - Left vertical tab rail displaying open stories, active indicators, accent dots, and instant one-click switching into the right-hand story canvas.
3. **Google Keep & Google Tasks UI (Light & Dark Modes)**:
   - Crisp elevated cards, subtle borders, task-style suggestion checklists, and instantaneous Light / Dark mode switching.
4. **Multi-Chapter Architecture & Inky-Compatible Interactive Engine**:
   - Organize stories into chapters, reorder/add/delete chapters, write narrative prose or Ink-inspired branching scripts (`=== knot ===`, `* [Choice] -> knot`), and playtest live in the **Interactive Playtest Modal**.
5. **Slide-Over Character & User Suggestions Drawers**:
   - Smooth animated drawers on the right side of every story for managing **Characters** (archetypes, traits, bios) and **User Suggestions** (task-like review queue with Open / Resolved states).
6. **Autosave & Conflict-Free Firebase Sync**:
   - Every change autosaves; there is no "pull changes" dialog. Story metadata, chapters, characters and comments are stored as per-item maps, so each edit writes only the field it touched and concurrent edits by different people never overwrite each other.
7. **Discord Webhook Notifications**:
   - Automatically dispatches formatted Discord embed notifications whenever a story is uploaded or edited (`"Person A uploaded/edited [Story] at [Timestamp]"`).
8. **1-Week (7-Day) Version History & Rollback**:
   - Automatically snapshots revisions and purges versions older than **7 days**. Preview any revision from the past week and roll back with one click.
9. **Fullscreen Focus Mode (`Alt + Enter` / `Alt + Tab` / Toolbar Toggle)**:
   - Smoothly enters and exits distraction-free fullscreen writing mode. *(Note: Modern operating systems reserve `Alt + Tab` at the kernel level for window switching; Garlea listens for `Alt + Tab` where permitted and provides `Alt + Enter`, `F11`, and a header Fullscreen toggle for instant one-step activation.)*
10. **Custom API & Settings Studio**:
    - Configure Firebase credentials, Discord Webhooks, Custom AI/External API endpoints, typography (Sans, Serif, Mono), font size, and story card accents directly inside Settings.
11. **Realtime Chapter Collaboration**:
     - The open chapter is a Yjs document synced through Firebase Realtime Database: live text, carets, pointers and presence avatars (click an avatar to follow that person to their chapter).
     - Comments are anchored with Yjs relative positions, so highlights follow the quoted text while others edit. Threads support replies and resolve/reopen.
     - The Sheet view is a paragraph block editor: click anywhere to place the caret, Enter splits, Backspace/Delete merge, arrows move between paragraphs, `/` inserts Ink blocks, `@` mentions characters.
12. **Scenes, Characters & Comments drawers**: one consistent right-hand panel family (edge tabs on the right). Scenes can be added, renamed (diverts update too), reordered by drag, focused, or deleted.

---

## Sync architecture & free-tier budget

| Data | Where | When it's written |
|---|---|---|
| Live chapter text | RTDB `collaboration/{story}/{chapter}` | Edits batched every ~50 ms. The update log is compacted into one `state` snapshot when it grows, so opening a chapter downloads one small snapshot, not its whole history. |
| Plain-text chapter copy | Firestore `stories/{id}` | At most once per autosave interval (Settings, default 30 s) while typing, plus on chapter switch, tab hide and Save/Publish. |
| Title, comments, characters, notes | Firestore `stories/{id}` (field patches) | Coalesced: a burst of edits becomes one write ~1.5 s later. Comments and characters are sent immediately. |
| Presence | RTDB `presence/{story}` | Throttled partial updates (100–150 ms) and a 25 s heartbeat. `onDisconnect` is registered once. |
| Version history | Firestore `servers/{guild}/versions` | One write per Publish. History is read only when the History dialog opens; expired versions are purged at most once a day. |

Firestore uses an IndexedDB cache, so reloading the page doesn't re-read every story.

### Deploying security rules

The realtime sync writes `state` and `lock` nodes, which need the current `database.rules.json`:

```bash
firebase deploy --only database,firestore:rules
```

Until the new rules are deployed the app still works, but it falls back to the old behavior (no log compaction).

### Local multi-user testing

Set `VITE_ENABLE_TEST_AUTH=true` in your local `.env` to show the **Test sign-in** button (requires Anonymous auth enabled in Firebase). Open the app in two different browsers, or one normal and one private window, to collaborate with yourself. Never enable this in production.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (or enter them in the in-app Settings modal)
cp .env.example .env

# 3. Start development server
npm run dev

# 4. Build for production
npm run build
```

### Local Discord OAuth

Set `VITE_DISCORD_REDIRECT_URI=http://localhost:5173/` in your local `.env` and register that exact URL in the Discord Developer Portal under OAuth2 Redirects. Also register `https://garlea-storywriter.onrender.com/` for production. Set Render's `VITE_DISCORD_REDIRECT_URI` to the production URL and redeploy; Vite embeds environment variables during the build. Keep the trailing slash consistent. Local and production environments use separate redirect values.
