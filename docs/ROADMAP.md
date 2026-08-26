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

The current release candidate is on
`codex/integrate-upstream-v1.2.0`. It has been pushed to `origin`, but has not
yet been merged into `main` or published as a GitHub Release.

The candidate integrates upstream `v1.2.0` while preserving the fork's learning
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

The candidate passes 76 automated tests, `npm run check`, and `npm run package`.
A real-Chrome recovery rehearsal restored one disposable Note and one disposable
Wordbook record, automatically downloaded the pre-restore safety backup, and
confirmed that importing the same file again adds no duplicates. JSON backup
and the complete Markdown export both downloaded successfully. Destructive
capacity-limit testing remains automated so the user's real learning collection
is not filled with synthetic records.

## Completed in the current candidate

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

### 3. Recovery and export verification

- Added automatic current-state JSON backup before every confirmed import.
- Restored a disposable Note and Wordbook record in the real unpacked extension.
- Repeated the same import and confirmed that both stable identities were
  skipped instead of duplicated.
- Consolidated human-readable archiving into one **Export Markdown** action for
  the complete Notes + Wordbook snapshot.
- Kept legacy Wordbook Markdown import compatibility without retaining a
  duplicate Wordbook-only export button.

## P1.5 — Remaining release readiness

### 1. Remaining Chrome checks

- Reload the final unified toolbar build in the fixed unpacked-extension folder
  and confirm Settings, Export Markdown, Backup Data, and Import appear in one
  row above the content tabs.
- Keep the 90/100 Notes, 450/500 Wordbook, and 90% storage warning thresholds
  covered by automated tests; do not fill the user's real collection merely to
  exercise those destructive boundary states.

### 2. Restore preview and migration boundary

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

### 3. Complete human-readable exports

- Use one **Export Markdown** action for a complete Notes + Wordbook snapshot;
  individual Markdown buttons were deliberately removed to avoid duplicate
  exports and UI ambiguity.
- Keep the current-video transcript export separate so a learning-data snapshot
  does not unexpectedly include large transcript caches.
- Preserve source video and timestamp links in every relevant record.

### 4. Formal fork release

Prepare a recognizable first release of the integrated fork:

- decide the final version and release name rather than reusing the upstream tag
  ambiguously;
- align the manifest and package metadata;
- add a concise `CHANGELOG.md`;
- merge the verified candidate into `main` without rewriting public history;
- create a Git tag and GitHub Release;
- attach the verified extension ZIP and SHA-256 checksum;
- document installation and safe Reload-based upgrades;
- retain upstream attribution and identify the Mobai learning additions;
- run `npm test`, `npm run check`, and `npm run package` from the final commit;
- verify the packaged extension on a real YouTube watch page.

Tagging, creating a GitHub Release, attaching assets, and merging to `main` are
explicit publishing steps and require final confirmation.

### 5. Open-source contribution basics

- Add Bug Report and Feature Request issue templates.
- Add a concise `CONTRIBUTING.md` covering setup, verification, and scope.
- Remind contributors not to include API keys, private transcripts, or personal
  learning records in issues.
- Clarify that issues and pull requests in this repository target the Mobai
  fork; upstream changes should be discussed with the upstream project when
  appropriate.

## P1.5 recommended order

1. Reload and verify the final unified data toolbar in Chrome.
2. Merge the verified candidate into `main`.
3. Package from the final `main` commit and create the `v1.3.0` release.
4. Add contribution templates and guidance in the next maintenance pass.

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
