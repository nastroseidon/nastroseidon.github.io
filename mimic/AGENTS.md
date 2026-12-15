# AGENTS.md: The Mimic (web app for the Doppelganger vault)

Read this file first. Then read `CHANGELOG.md`. Keep both current (see "Maintenance rules").

## What this is
"The Mimic" is a single-file web app (`index.html`) that sits on top of Nick's Obsidian vault (called `Doppelganger`, PARA layout). It reads and writes the same markdown files Obsidian does, directly in the browser. It is a command center: home feed, tasks, projects, daily notes, library, quick capture, upload and ingestion of documents, and small local "workflows."

This repo is public (GitHub Pages). Keep it generic: no vault content, names, or personal or workplace details in any file here, including docs and examples. Nothing in the app makes network calls with vault content.

## The two repos
| Repo | What it holds | Where an LLM sees it |
|---|---|---|
| `nastroseidon/nastroseidon.github.io`, folder `mimic/` | This app (`index.html` and friends). Served at `https://nastroseidon.github.io/mimic/`. Other folders in the repo are unrelated; do not touch them. | The session working on the app |
| `nastroseidon/doppelganger` | The Obsidian vault (`Doppelganger`): the data the app reads and writes. Has its own root `AGENTS.md` that defines folders, note types and rules. | The session working on the vault |

The app never lives in the vault repo and the vault never lives here. They are linked only by the contract below, which both repos document. If you change the contract from either side, update the `AGENTS.md` in **both** repos (or tell Nick which one still needs the update).

## Files (all inside the `mimic/` folder)
| File | Purpose |
|---|---|
| `index.html` | The entire app: CSS, JS, markup. Vanilla JS, no framework, no build step. |
| `sw.js` | Service worker (network-first, cache fallback). Cache name `V` must change when the app changes. |
| `manifest.json` | PWA manifest. |
| `mimic-player.js` | Music player add-on (see "Music player add-on" below). Loaded by `<script src="mimic-player.js"></script>` after the main script, just before `</body>`. **Never remove that tag.** |
| `icon-512.png`, `mimic-hero.png`, `mimic-side.png` | Artwork used by the manifest, service worker and UI. |
| `icon-1024.png`, `mimic-icon.png` | Present in the repo but not referenced by `index.html`, `manifest.json` or `sw.js`. Safe to leave; do not delete without asking. |
| `AGENTS.md`, `CHANGELOG.md`, `CLAUDE.md` | LLM instructions and history. |

## How it works
- **No server.** The user picks the vault folder once (File System Access API, Edge or Chrome only). The handle is stored in IndexedDB. Everything runs locally. If the vault folder is renamed or moved, the saved handle breaks and the user must choose the folder again (the boot code shows the "Choose vault folder" screen in that case).
- **State** is one object `S`. `render()` rebuilds the whole UI from `S`; view functions are `vHome`, `vTasks`, `vLibrary`, etc., registered in `VIEWS`.
- **Vault I/O:** `loadVault()` walks the folder tree (skipping dot-folders), parses every `.md` with `parseNote()` (simple `key: value` frontmatter regex; list values are ignored), and also collects non-markdown source files (`pdf, docx, xlsx, pptx, csv, txt`) into `S.srcs`. Writes go through file handles (`putFile`, `writeLines`).
- **Clicks and forms** are handled by delegated listeners at the bottom of the script. Anything with `data-act` is routed in the `switch`. Forms that need native submit handling must also be listed in the skip list in the click handler.
- **Language-model features are prompts, not calls.** The app has no AI. It builds paste-ready prompts for Copilot or Claude (`buildPrompt`, `ingestPrompt`).

## Contract with the vault (do not break these)
The app finds things by name and heading, so changing the vault changes the app.
- **Folders** (constants at the top of the script): `00 Inbox`, `10 Projects`, `20 Areas`, `30 Resources`, `50 Daily`, `70 Attachments`, `80 Machine`. Also `40 Archive`, `60 Knowledge`, `Templates` by name. If a folder is renamed, change the constants and this file. The name of the vault's top folder (`Doppelganger`) does not matter to the app.
- **Daily notes** are `50 Daily/YYYY-MM-DD.md`, `type: daily`. Sections are found by heading text: Top 3 priorities, Schedule / meetings, Open tasks across my projects, Carried over from yesterday, Notes & captures, Tasks that came up, End of day. `ensureDaily()` must stay identical to `Templates/Daily Note.md` in the vault.
- **Query blocks:** notes may contain an Obsidian ```query block. The app renders only `path:"Folder"` (open tasks under that folder). Other operators are ignored.
- **Projects:** `type: project`, `status`, `area`, `target`; tasks are `- [ ]` lines; empty checkboxes are ignored.
- **Resources ingestion:**
  - Originals live in `70 Attachments/<topic>/`. Companion note lives in `30 Resources/<topic>/` with the same name and `.md`.
  - Stub frontmatter: `type: resource`, `title`, `source_file`, `source_path`, `source_type`, `source_modified`, `uploaded`, `status: pending`, `tags`.
  - A file is "pending" if no companion note is found, or the note has `status: pending`. Notes are matched by same-folder name, by `source_file`, by the mirrored `30 Resources` path, or by name inside `30 Resources`.
  - Finished notes must not contain `status: pending`.
- **Inbox:** "Inbox (sort later)" capture writes `00 Inbox/YYYY-MM-DD HHmm.md` with `type: capture`.
- Notes of `type: agents` and files named `About *` are metadata. The Library and Recent lists hide them.

## Decisions and why
- **One file, no build, no CDN:** it must work from a plain folder or GitHub Pages on a locked-down work computer. Do not add external scripts, fonts or libraries to the app. If a library is truly needed, bundle it in the repo. The single exception is the music player add-on, which loads YouTube's own embed API (see below); it is isolated in `mimic-player.js` and none of the vault features depend on it.
- **No text extraction from PDF or Office files in the browser.** Document understanding is done by Copilot (has OneDrive access). The app creates a pending stub and a ready prompt, and receives the finished note.
- **Summaries are "pending" by design:** Nick runs the ingestion at a capable computer, then pastes results back.
- **The app never edits Nick's prose.** It adds tasks, sections and notes; it overwrites a note only when saving a pending stub or when Nick edits in the drawer and presses Save.
- **Copy, don't duplicate tasks:** project tasks live in the project note. The daily note shows open project tasks through the query block.

## Maintenance rules (for every LLM and session)
1. **Update this file and `CHANGELOG.md` in the same change** whenever you alter behavior, file layout, vault conventions, or any "Contract with the vault" item. Do not leave it for later.
2. **Bump the version** each time `index.html` changes: `APP_VERSION` in the script (patch for fixes, minor for features) and the cache name `V` in `sw.js`.
3. Make the smallest change that works. Keep the single-file structure. Preserve `<script src="mimic-player.js"></script>` and any existing add-on hooks.
4. If a task changes the vault's folders, headings or templates, say so, and make (or hand Nick) the matching update to the vault repo's root `AGENTS.md` in `nastroseidon/doppelganger`. Never put real vault content in this public repo.
5. If you cannot edit the file in place, write a complete modified copy and say so. Re-read the target file before editing; it may have changed since your last session.
6. Never add network calls, analytics, or anything that sends vault content off the computer.
7. Test by reasoning through these flows after any change: connect vault, open today's note, toggle a task, capture to daily and to Inbox, upload a file, view Files pending, paste a note back, open the Library tabs.

## Music player add-on (`mimic-player.js`, v1.0)
A self-contained widget, fixed bottom-right beside the dock, that plays YouTube or YouTube Music links (song or playlist) with YouTube's official embed player. It builds its own UI inside a shadow DOM so it does not touch the app's CSS or state.
- It loads `https://www.youtube.com/iframe_api` from YouTube. That is the only external script in the project. If the network blocks it, the player shows "Couldn't reach YouTube" and the rest of the app works normally.
- Its own `localStorage` keys: `mimicPlayerLink`, `mimicPlayerVol`, `mimicPlayerMin`, `mimicPlayerMode`. It never reads or writes vault data.
- `sw.js` deliberately skips cross-origin requests, so YouTube traffic is not cached.
- Auto-generated YouTube mixes (list ids starting `RD`) cannot be embedded; the player falls back to the single song or reports it.
- Keep it independent: do not couple it to `S`, `render()` or vault code. If it must change, bump the version in its header comment and note it in `CHANGELOG.md`.

## Open items
- Workflows view uses built-in local actions (Plan the day, Weekly review, Project health check, Workspace check). It is not connected to the vault's `80 Machine/Workflows/` rules. Connecting them is optional future work.
- Upload for `.md` files saves into `30 Resources/<topic>`. Raw captures should use the Inbox capture instead.
- `Templates/AGENTS.md` in the vault is out of date (lists three templates; there are nine).
- The PNG artwork is large (about 2 MB each for `mimic-hero.png`, `mimic-side.png`, and the two unreferenced icons). Compressing them would speed first load. Optional.
