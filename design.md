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
  - **Sleek Compact Option Buttons**: Choice buttons anchored at the bottom of the Kindle reader have been compacted (`px-3.5 py-2.5`, `rounded-xl`, `text-xs sm:text-sm font-medium`, `max-w-xl sm:max-w-2xl`) with discrete numbered badge indicators (`1`, `2`, `...`), eliminating clunky oversized blocks while preserving reading immersion.

---

## 3. Unified Single-Row Navbar
The entire top action bar is unified into a single streamlined row (56px / `h-14`):

```
[Discord Server] | [Preview v] [Raw Ink / Sheet View] ... [History] [Sun/Moon] [Fullscreen] [Publish]
```

### 3.1 Left Controls
1. **Discord Server Workspace Pill**:
   - Display-only pill with Discord logo and server name (`Discord Server` placeholder when unlinked).
   - Non-interactive display item per design specification.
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
4. **Publish Button**: Amber action pill with `Send` paper airplane icon.
   - **Publish Confirmation Modal**: Always prompts the author with a confirmation modal explicitly specifying the **Story Title**, **Number of Chapters to Publish**, **Word Count**, and **Target Revision** before syncing to cloud and alerting Discord.

---

## 4. Left Sidebar (`ChromeTabSidebar`)
- Compact Opera/Chrome-style vertical story tabs with collapsible panel (68px to 288px).
- Collapse toggle button flush beside the Garlea branding.
- **12-Color Story & Character Palette**:
  - Expanded palette: `default` (Slate Gray), `amber` (Gold), `orange` (Vivid Orange), `emerald` (Forest Green), `teal` (Mint Teal), `cyan` (Turquoise), `sky` (Sky Blue), `indigo` (Deep Indigo), `violet` (Purple), `fuchsia` (Magenta), `rose` (Crimson), and `pink` (Coral Pink).
  - Dot palette displayed in story creation, story editing, and character creation.
- **"+ New Story Tab" Modal**:
  - Prompts for **Story Title** and **Accent Dot Color** from the 12-color palette.
  - **Color Accent Isolation**: The chosen color **only modifies the tab dot** in the sidebar story list; the main editor canvas card always retains default clean surface styling.
- **Three-Dot Action Menu (`MoreVertical`)**:
  - Each story tab (both in Open Tabs and Story Library) features a 3-dots action menu:
    - **Edit Story**: Opens an Edit Story modal to rename title and change dot color.
    - **Archive Tab**: For open tabs, archives/closes the tab and sends it to the Story Library. For library stories, unarchives and opens tab.
    - **Delete**: Prompts the permanent deletion confirmation modal.
- **Search Filter**: Quickly filters through open tabs and library stories.
- **Active Story Indicator**: Amber left pill bar with subtle border highlight.
- **User Profile & Logout**: Clean avatar pill located at the bottom-left of the sidebar.

---

## 5. Main Canvas Workspace (`StoryEditor`)
- Clean workspace directly below the unified top navbar (zero duplicate toolbars).
- **Excalidraw-Style Left Floating Toolbar**:
  - Vertical formatting controls: Knot insertion, Choice insertion, **Bullet List insertion (`List`)**, AI Co-Writer, Bold, Italic, Underline, Left/Center/Right per-block alignment, and font size steppers.
  - **Complete Cast Icon Removal**: The character cast toggle button is completely removed from the canvas toolbar since the right-edge panel toggle serves this role.
- **Knot, Choice & Branch Color Differentiation**:
  - **Start & End Knots (`=== start ===`, `=== end ===`, `-> END`)**: Cohesive, subtle indigo styling (`bg-indigo-500/10 border-indigo-500/25 text-indigo-700 dark:text-indigo-300`).
  - **Intermediate Knots (`=== scene_knot ===`)**: Soft warm amber styling (`bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-200`).
  - **Choices (`* [Option] -> knot`)**: Interactive soft sky button styling (`bg-sky-500/10 border-sky-500/25 text-sky-800 dark:text-sky-200`).
  - **Diverts (`-> knot`)**: Clean neutral slate monospace tag (`bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700`).
  - Differentiated clearly without being overly loud or high-contrast.
- **Mouse-Anchored Floating Comment Tooltip (ChatGPT Style)**:
  - When the author selects text with the mouse, a floating comment pill (`<Quote /> Comment`) dynamically appears right at the mouse cursor position upon release.
  - Clicking the pill opens the Suggestions panel pre-populated with the exact selected quote and links it to that specific block.
  - Hovering over any block in Sheet View also exposes a discreet block comment button (`MessageSquarePlus`) on the far right.
- **Line-by-Line Sheet View Architecture**:
  - Sheet View tracks narrative lines individually (`lines = activeChapter.content.split('\n')`), preserving the responsive Google Keep / sheet writing workflow.
  - Clicking any line enters line editing.
  - Pressing `Enter` creates a new line immediately below and moves focus.
  - Pressing `Backspace` on an empty line removes it and focuses the preceding line.
  - Hovering between lines reveals a subtle insert indicator to insert a new line at that position.
  - "+ Add new line..." button at the bottom of the sheet for rapid additions.
  - Knots, choices, and diverts render as interactive visual cards on the sheet while remaining fully editable.
- **Per-Line Text Alignment**:
  - Toolbar alignment controls (Left, Center, Right) apply **only to the focused line** rather than altering the entire document.
- **Specific Line Targeting (No Global Word Highlighting)**:
  - Suggestions store `lineIdx`. Highlight tags (`<mark>`) only render on the exact line where the comment was created, preventing common words (e.g. character names) from inadvertently highlighting everywhere across the chapter.
- **Canvas Vertical Scroll Fix**:
  - The editor container padding is tuned to `py-3 sm:py-4`, and the card uses `min-h-full` to eliminate unwanted vertical scrollbars when empty, even while the horizontal chapters dock is open.
  - Card background maintains standard clean surface (`bg-white dark:bg-[#202124] border-gray-200/90 dark:border-gray-800`).
  - Pressing `Backspace` on an empty line removes it and returns focus to the preceding line.
  - Hovering between lines reveals an "Insert Line" indicator; clicking it instantly splices a new text box between the two lines.
  - "+ Add Line Block" button at the bottom of the sheet for rapid additions.
- **@ Character Mentions in Sheet View & Raw Ink**:
  - Typing `@` opens an autocomplete dropdown listing available characters from the current story cast.
  - Autocomplete filters dynamically as the author types and shows character archetypes and avatar badges.
  - Selecting a character inserts `@CharacterName`.

---

## 6. Stacked Right-Edge Drawers (No Overlap)
The workspace layout places the Editor and Chapter Dock in a shared left/center column, while Drawers sit in a dedicated right column spanning the full height. **The chapters dock never overlaps the drawers.**

### 6.1 Right Edge Collapsed Tabs (Mutual Auto-Hide)
When neither drawer is open, two sleek vertical tabs sit neatly along the right edge of the screen:
1. **Characters (N)** (`top-[38%]`, amber accent, `Users` icon).
2. **Suggestions (N)** (`top-[58%]`, sky accent, `MessageSquarePlus` icon).
- **Auto-Hide Behavior**: Whenever ANY side panel is expanded (either Characters or Suggestions), the other collapsed button is completely hidden, preventing floating button overlap. Closing the open panel restores both tabs.

### 6.2 Suggestions Drawer (`SuggestionsDrawer`)
- Notion-style inline commenting linked to exact highlighted quotes.
- Submission action button clearly labeled **"Comment"**.
- Active suggestions render inline `<mark>` tags in the story.
- **Announce Suggestions**: Located at the bottom-left of the drawer footer.
  - Clicking triggers a confirmation modal stating: *"This will be announced in {server_name}'s #announcements channel"* and displays the count of open suggestions.
  - Confirms and broadcasts without unformatted alerts.

### 6.3 Characters Drawer (`CharactersDrawer`)
- Dedicated `+ Add Character` button at the top (no cluttered permanent form).
- Clicking opens a **New Character Pop-up Modal** with fields:
  - **Character Name** (required)
  - **Role / Archetype**
  - **Persona / Voice**
  - **Description / Backstory**
  - **Badge Color Picker**
- **Case-Insensitive Uniqueness Validation**:
  - Validates that character names are strictly unique within the story (e.g., `DUKE` === `duke`).
  - Displays a clean error banner if a duplicate name is entered, ensuring `@` mention references remain unambiguous.
- Character cards display archetype badges, persona voice notes, backstory, and deletion controls.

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

---

## 9. Confirmation Modals & React Toast Architecture
Browser-native `window.confirm()` and `alert()` calls have been replaced with a unified modern React dialog and toast system:
- **Confirmation Modals (`ConfirmationModal`)**:
  - **Publish**: Details story title, number of chapters, word count, and target revision.
  - **Announce Suggestions**: Clearly specifies target server name, the `#announcements` channel, and active suggestion count.
  - **Delete Story**: Confirms permanent deletion with warning of snapshot loss.
- **React Toast Notifications**:
  - Glassmorphic card rendered at bottom-right (`fixed bottom-5 right-5 z-50`).
  - Multi-status styles with semantic icons:
    - **Success** (`CheckCircle2` in emerald badge)
    - **Error** (`AlertCircle` in rose badge)
    - **Warning** (`AlertTriangle` in amber badge)
    - **Info** (`Sparkles` in sky badge)
  - Auto-dismissal timer with manual dismissal button.

---

## 10. Mentions & Granular Comment Selection
- **Character-Aware `@` Mentions**:
  - The mention parser uses the active story's character roster to build a dynamic, non-greedy regex pattern `@(?:CharName1|CharName2|[a-zA-Z0-9_-]+)`.
  - Mentions no longer swallow trailing spaces or adjacent text into badges.
- **Line-Indexed Comment Highlighting**:
  - Selected text comments now preserve the exact `lineIdx`.
  - Highlights strictly target the line they were created on and highlight only the specific target match (`indexOf`), preventing duplicate substring matches (e.g., highlighting `tinue` in `continue` will not accidentally highlight `tinue` in `sontinue` or across other lines).
- **Streamlined Chapter Header**:
  - The redundant `Highlighted threads:` chip bar under the chapter title has been removed, keeping the header clean and allowing comments to live contextually inside the manuscript text.

---

## 11. Discord Rich Embed Notifications (`discordService.ts`)
All Discord webhook alerts sent by Garlea (via `VITE_GARLEA_WEBHOOK_URL` in `.env` or custom webhook in Settings) are formatted into Discord Rich Embed cards with colored side accents:
- **Action Accents**:
  - **Uploaded / Published**: Emerald Green (`#10b981` / `0x10b981`)
  - **Edited / Updated**: Warm Amber / Gold (`#f59e0b` / `0xf59e0b`)
  - **Rolled Back Snapshot**: Discord Indigo / Blurple (`#6366f1` / `0x6366f1`)
  - **Suggestions Broadcast**: Sky Blue (`#3b82f6` / `0x3b82f6`)
- **Card Fields**:
  - Title: `📖 <Story Title>`
  - Description: `**<Author Name>** has uploaded a new story on **<Date, Time>**.`
  - Inline Fields: `Active Chapter`, `Total Words`, `Revision`
  - Footer: `Garlea Collaborative Engine • <user_email_or_name>` + timestamp ISO string
- **Deduplication**: If both `.env` and settings point to the same webhook endpoint, the payload is sent once to prevent duplicated messages.
