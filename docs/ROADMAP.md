# YouTube Digest Roadmap

This roadmap records evolving product stages for the Mobai Learning Fork. It is
intentionally separate from `AGENTS.md`: that file contains durable engineering
constraints, while this document tracks completed stages, release work, and
candidate directions.

The cross-product translation mechanism derived from upstream `v1.2.0` is
documented separately in
[REUSABLE_TRANSLATION_ARCHITECTURE.md](REUSABLE_TRANSLATION_ARCHITECTURE.md).
It distinguishes the verified YouTube implementation from the proposed reusable
core and future X Digest, web-page, and Japanese Q&A adapters.

## Status snapshot — 2026-08-26

The integrated Mobai Learning Fork is published as
[`v1.3.0`](https://github.com/jasminemo1110/youtube-digest/releases/tag/v1.3.0)
on `main`. The verified ZIP and SHA-256 checksum are attached to the GitHub
Release; the upstream `v1.2.0` tag remains unchanged.

The release integrates upstream `v1.2.0` while preserving the fork's learning
workflow:

- transcript search and one Original, Chinese, or bilingual display control;
- progressive, cached translation for visible Transcript rows and Notes;
- stored aligned bilingual fields for Overview, without a second translation
  request;
- conservative subtitle diagnosis, explicit naturalness status, and a suggested
  learning form;
- timestamped Notes and a unified Wordbook with stable IDs, duplicate handling,
  source evidence, and Obsidian-friendly Markdown export;
- lossless learning-data backup, safe Merge import, capacity warnings, release
  checks, and extension packaging.

The release passes 76 automated tests, `npm run check`, and `npm run package`.
A real-Chrome recovery rehearsal restored one disposable Note and one disposable
Wordbook record, automatically downloaded the pre-restore safety backup, and
confirmed that importing the same file again adds no duplicates. JSON backup
and the complete Markdown export both downloaded successfully. Destructive
capacity-limit testing remains automated so the user's real learning collection
is not filled with synthetic records.

## Completed in `v1.3.0`

### 1. Upstream `v1.2.0` integration

- Added transcript search and global language display.
- Reused progressive small-batch translation for Transcript and Notes.
- Kept Overview's existing bilingual schema instead of translating its rendered
  interface a second time.
- Preserved stable subtitle, timestamp, Note, and Wordbook identities.
- Combined upstream selection behavior with the fork's Explain, Note, and
  Wordbook learning flow.

### 2. Learning-data safety foundation

- Notes warn at 90 records and stop accepting new records at 100.
- Wordbook warns at 450 records and stops accepting new records at 500.
- Chrome local extension storage warns at 90% of its reported quota.
- Hard limits pause new saves; they never silently evict the oldest learning
  records.
- A versioned JSON backup stores Notes and Wordbook with export time and stable
  source identity while excluding API keys, settings, caches, and browser data.
- Import accepts the JSON backup and earlier YouTube Digest Wordbook Markdown
  exports.
- Import defaults to Merge, asks for confirmation, keeps existing records on
  duplicate identity, validates and normalizes input, and stops without writing
  if the merged collection would exceed a hard limit.
- Markdown remains the readable Obsidian archive; JSON is the canonical lossless
  recovery format.

### 3. Durable implementation notes

- The reusable translation architecture is recorded independently from product
  UI code.
- `AGENTS.md` now records the data-loss boundaries and safe unpacked-extension
  upgrade procedure.
- The README explicitly warns users to Reload an installed extension instead of
  uninstalling it, because uninstalling clears `chrome.storage.local`.

### 4. Recovery and export verification

- Added automatic current-state JSON backup before every confirmed import.
- Restored a disposable Note and Wordbook record in the real unpacked extension.
- Repeated the same import and confirmed that both stable identities were
  skipped instead of duplicated.
- Consolidated human-readable archiving into one **Export Markdown** action for
  the complete Notes + Wordbook snapshot.
- Kept legacy Wordbook Markdown import compatibility without retaining a
  duplicate Wordbook-only export button.
- Confirmed the unified Settings, Export Markdown, Backup Data, and Import
  toolbar in the fixed real-Chrome extension folder; narrow panels wrap long
  labels instead of truncating them.

### 5. Formal fork release

- Released `v1.3.0` from the final verified `main` commit without rewriting
  public history.
- Published `youtube-digest-v1.3.0.zip` and its SHA-256 checksum file.
- The final ZIP digest is
  `8a2b4607b9a8532e1be8aedb79cdc925eb0e48c0a196510d7a6604d39141fae7`.
- Retained upstream attribution, added `CHANGELOG.md`, and documented safe
  Reload-based updates for the permanent unpacked-extension folder.

## Post-release maintenance

### 1. Restore preview and migration boundary

The current confirmation shows the file's total Notes and Wordbook counts. A
future refinement should preview:

- records that will be added;
- duplicate records that will be kept unchanged;
- invalid records and the reason each one is rejected;
- the projected post-import collection counts.

Before the backup schema changes, add explicit version-to-version migration
functions and fixtures. The automatic pre-import safety backup is now part of
the verified recovery boundary. A destructive
**Replace** mode is deliberately not planned unless a concrete recovery use case
requires it; Merge remains the product default and safety boundary.

### 2. Open-source contribution basics

- Add Bug Report and Feature Request issue templates.
- Add a concise `CONTRIBUTING.md` covering setup, verification, and scope.
- Remind contributors not to include API keys, private transcripts, or personal
  learning records in issues.
- Clarify that issues and pull requests in this repository target the Mobai
  fork; upstream changes should be discussed with the upstream project when
  appropriate.

## Recommended maintenance order

1. Add contribution templates and guidance.
2. Add richer import previews before the backup schema needs a migration.
3. Let real usage of `v1.3.0` determine which P2 candidate should come next.

Each independent verified step should be committed separately. Any uncertain
migration, storage redesign, or destructive import behavior belongs on a
`codex/` branch before entering `main`.

## P1.5 non-goals

The following remain deferred so release readiness stays focused:

- search, tags, filters, mastery states, or spaced repetition;
- automatic Obsidian synchronization;
- cloud or multi-device synchronization;
- local Whisper or other no-caption speech recognition;
- Chrome Web Store publication;
- broad visual redesign;
- automatic upstream synchronization.

## P2 candidates

After backup and restore are verified in real Chrome and the integrated fork is
released, the next product discussion can consider:

1. Wordbook search, filters, tags, and learning status.
2. Review workflows such as spaced repetition or Anki-compatible export.
3. Obsidian-friendly incremental export or local-first synchronization.
4. Extracting the reusable translation core for X Digest, general web pages,
   and the AI Japanese Q&A assistant.
5. Additional target languages and AI providers behind the existing provider
   boundary.
6. Better support for videos without usable native captions.
7. Selective upstream synchronization while preserving Mobai-specific learning
   behavior.

These are candidates, not commitments. Their order should be decided from
actual usage after P1.5.
