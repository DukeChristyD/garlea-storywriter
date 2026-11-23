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
6. **Firebase Sync & Collaborative Conflict Prompt**:
   - Listens to Firestore updates in real time. When Person A uploads or edits a story, Person B is prompted with a **Sync Story Changes** dialog to review and pull the latest changes cleanly before overwriting.
7. **Discord Webhook Notifications**:
   - Automatically dispatches formatted Discord embed notifications whenever a story is uploaded or edited (`"Person A uploaded/edited [Story] at [Timestamp]"`).
8. **1-Week (7-Day) Version History & Rollback**:
   - Automatically snapshots revisions and purges versions older than **7 days**. Preview any revision from the past week and roll back with one click.
9. **Fullscreen Focus Mode (`Alt + Enter` / `Alt + Tab` / Toolbar Toggle)**:
   - Smoothly enters and exits distraction-free fullscreen writing mode. *(Note: Modern operating systems reserve `Alt + Tab` at the kernel level for window switching; Garlea listens for `Alt + Tab` where permitted and provides `Alt + Enter`, `F11`, and a header Fullscreen toggle for instant one-step activation.)*
10. **Custom API & Settings Studio**:
    - Configure Firebase credentials, Discord Webhooks, Custom AI/External API endpoints, typography (Sans, Serif, Mono), font size, and story card accents directly inside Settings.
11. **Realtime Chapter Collaboration**:
     - Active chapters use Yjs updates relayed through Firebase Realtime Database.
     - Firestore stores durable chapter snapshots and Realtime Database handles presence and live cursor state.
     - Collaborators are shown as live presence avatars in the top workspace bar.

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
