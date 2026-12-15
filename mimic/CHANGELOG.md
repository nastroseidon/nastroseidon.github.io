# Changelog

Newest first. Add an entry with every change to `index.html` or to the vault conventions it depends on.

## v1.6.1, 2026-12-15
- The vault folder is now named `Doppelganger` (it was `SecondBrain`). Start-up text says Doppelganger.
- Fix: if the saved vault folder can no longer be opened (renamed or moved), the app now shows the "Choose vault folder" screen instead of a blank page.
- `sw.js` cache `mimic-v5`. `AGENTS.md` updated to use the new vault name.

## v1.6, 2026-12-15
- Release that includes the music player add-on (`mimic-player.js` v1.0, YouTube embed, loaded after the main script). Deployed to GitHub Pages and verified live.
- `sw.js` cache `mimic-v4`.
- Added `AGENTS.md`, `CHANGELOG.md`, `CLAUDE.md` (documentation only; no code change).

## v1.5, 2026-12-15
- Upload: originals to `70 Attachments/<topic>`, companion note to `30 Resources/<topic>`; topic suggested from file name; optional new subfolder.
- Files pending: finds notes by name, `source_file`, or mirrored path; ignores `Templates`, `50 Daily`, `80 Machine`. Prompt lists real file paths and the exact note save path.
- Inbox: "Inbox (sort later)" capture, Library Inbox tab, "Sort N captures" item in Needs you and the feed, Inbox count on the Library dock button.
- Library and recent lists hide `type: agents` and `About *` notes; `60 Knowledge` notes appear in Resources.
- Daily notes created by the app match `Templates/Daily Note.md`.
- Workspace check: ignores root-level notes with no type, reports files without notes. Weekly review reports Inbox count.
- Constants renamed for the vault: `80 Machine` (was `60 Machine`).

## v1.4, 2026-12-14
- Upload files with a per-file folder choice; companion `.md` stub with `status: pending`.
- Files pending chip, modal with Copilot ingestion prompt, and a form to paste finished notes back.
- Library shows "Pending summary".

## v1.3, 2026-12-11
- Query blocks in notes render live as open-task lists.
- New daily notes carry over unchecked tasks from the latest earlier daily note.

## v1.2
- Baseline version before maintenance docs were added.

## Vault changes that affect the app
- 2026-12-15: vault folder renamed from `SecondBrain` to `Doppelganger`. The saved folder link breaks; choose the folder again once. No folder constants changed.
- 2026-12-15: `60 Machine` renamed `80 Machine`; added `AGENTS.md` for `00 Inbox`, `60 Knowledge`, `70 Attachments`; added `Style Guides` folder.
- 2026-12-15: added `80 Machine/AI` (AI project workspaces). The app ignores `80 Machine`.
