# Garlea UI & Workspace Design Specification

## 1. Overview & Aesthetic Vision
Garlea is an interactive fiction authoring studio and Ink narrative compiler workspace. The design marries Google Keep tactile cards with Notion-style structured writing blocks, Excalidraw floating canvas toolbars, and Amazon Kindle distraction-free reading comfort.

---

## 2. Global Theme & Play Mode Comfort
Garlea uses a high-contrast, clean theme system:
- **Main Workspace (App-wide):** Single dynamic toggle between **Google Keep Light** (`#f8f9fa` canvas, `#ffffff` surface, `#202124` text) and **Midnight Dark** (`#17181b` canvas, `#202124` surface, `#e8eaed` text).
- **Play Mode Reader Comfort (`InkPlaytestModal`):** Offers 3 dedicated reading themes:
  - Paperwhite Light
  - Warm Sepia (`#f4ecd8` canvas, `#ede4d0` surface, `#443525` text)
  - Charcoal Dark

---

## 3. Unified Single-Row Navbar
The entire top action bar is unified into a single streamlined row (56px / `h-14`):

```
[Discord Server v] | [Preview v] [Raw Ink / Sheet View] ... [History] [Sun/Moon] [Fullscreen] [Publish]
```

### 3.1 Left Controls
1. **Discord Server Workspace Pill**:
   - Displays active server name with Discord icon and a dropdown chevron (`ChevronDown`).
   - Clicking allows the author to connect or rename their server workspace.
   - Clean, zero-placeholder default (`activeDiscordServer || 'Connect Server'`).
2. **Subtle Vertical Divider**: Separates workspace identity from canvas view actions.
3. **Preview Dropdown**:
   - Soft green pill (`Play` icon + "Preview" + `ChevronDown`).
   - Dropdown options:
     - **Play Story**: Fullscreen Kindle-style reader.
     - **Flowchart Export**: Graph visualization modal with `.excalidraw` and `.svg` export.
4. **View Mode Switcher**:
   - Single click toggles between **Sheet View** (rich blocks, branch chips, cards) and **Raw Ink** (raw Inky syntax textarea).

### 3.2 Right Controls
1. **History Button**: 7-day rolling snapshot timeline and Firestore JSON document inspector.
2. **Dynamic Light/Dark Toggle**: One-click switch with `Sun` / `Moon` icons.
3. **Fullscreen Toggle**: Zen fullscreen mode with `Maximize2` / `Minimize2`.
4. **Publish Button**: Amber action pill with `Send` paper airplane icon. Publishes revisions and alerts Discord webhooks.

---

## 4. Left Sidebar (`ChromeTabSidebar`)
- Compact Opera/Chrome-style vertical story tabs with collapsible panel (68px to 288px).
- Collapse toggle button flush beside the Garlea branding.
- "+ New Story Tab" button and search filter.
- Active story highlights with warm amber tint (`bg-amber-50/90 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 ring-1 ring-amber-300/50`).
- **User Profile & Logout**: Located at the bottom-left of the sidebar.

---

## 5. Main Canvas Workspace (`StoryEditor`)
- Clean workspace directly below the unified top navbar (zero duplicate toolbars).
- **Excalidraw-Style Left Floating Toolbar**:
  - Vertical formatting controls: Characters drawer toggle, Knot, Choice, Bold, Italic, Underline, Left/Center/Right align, and font steppers.
- **Canvas Action Bar**:
  - Direct `+ Knot` and `+ Choice` buttons (clean, without redundant "Canvas Insert:" prefix).
  - Pinned "Suggest on Selection" pill when text is highlighted.
- **Default View is Sheet View**: Formatted blocks, knots as chips, choices as cards, inline highlight tags. Click any block to edit inline.
- **@ Character Mentions**: Typing `@` triggers an autocomplete popover with characters from the story cast.

---

## 6. Stacked Right-Edge Drawers (No Overlap)
The workspace layout places the Editor and Chapter Dock in a shared left/center column, while Drawers sit in a dedicated right column spanning the full height. **The chapters dock never overlaps the drawers.**

### 6.1 Right Edge Collapsed Tabs
When closed, two sleek vertical tabs sit neatly along the right edge of the screen:
1. **Characters (N)** (`top-[38%]`, amber accent, `Users` icon).
2. **Suggestions (N)** (`top-[58%]`, sky accent, `MessageSquarePlus` icon).

### 6.2 Suggestions Drawer (`SuggestionsDrawer`)
- Notion-style inline commenting linked to exact highlighted quotes.
- Active suggestions render inline `<mark>` tags in the story.
- **Announce Suggestions Button**: Located at the bottom-left of the drawer footer for instant broadcast to Discord channels or co-writers.

### 6.3 Characters Drawer (`CharactersDrawer`)
- Slides out on click of either the right-edge `Characters` tab or the left toolbar `Users` button.
- Profile cards with archetypes, traits, backstories, and color accents.

---

## 7. Bottom Horizontal Chapters Dock (`ChapterList`)
- Horizontal collapsible dock at the bottom of the editor canvas.
- **Always visible** in both standard mode and Zen fullscreen mode.
- Chapter cards with word counts, rename, reorder, and delete controls.
- Active chapter receives warm amber tint ring.

---

## 8. Zero-Placeholder Data Policy
All dummy, mock, and meme placeholder content has been removed across storage and auth:
- No hardcoded server names (`"GU-GU GA-GA Gamers"` removed).
- No placeholder usernames (`"GU-GU Gamer Writer"` removed).
- No placeholder stories seeded on launch (`"The Clockwork Harbor of Aethel"` and `"Neon Protocol"` removed).
- New stories start clean as `"Untitled Story"` with a blank `Chapter 1`.
