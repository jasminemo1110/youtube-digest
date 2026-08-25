# YouTube Digest Roadmap

This roadmap records the next product stages for the Mobai Learning Fork. It is intentionally separate from `AGENTS.md`: the latter documents durable engineering constraints, while this file may evolve as priorities change.

The cross-product translation mechanism derived from upstream `v1.2.0` is documented separately in [REUSABLE_TRANSLATION_ARCHITECTURE.md](REUSABLE_TRANSLATION_ARCHITECTURE.md). It distinguishes the verified YouTube implementation from the proposed reusable core and future Xdigest, web-page, and Japanese Q&A adapters.

## Current baseline

The personalized learning workflow is now available on `main`:

- bilingual Overview and aligned subtitle reading;
- conservative correction of clear subtitle errors;
- context-aware Explain for words, phrases, expressions, and sentences;
- pronunciation and naturalness guidance where applicable;
- a unified local Wordbook with stable IDs, deduplication, source timestamps, and Markdown export;
- release checks and extension packaging.

The extension is already useful for normal video-based language learning. The next stage focuses on protecting accumulated learning data and making the fork easier to release and maintain, rather than adding another large AI feature.

## P1.5 — Data safety, long-term accumulation, and release readiness

### Goal

Make Notes and Wordbook records safely portable, recoverable, understandable at capacity limits, and ready for a formal Mobai Learning Fork release.

### 1. Complete JSON backup

Add a machine-readable backup that can later restore the extension state.

Include:

- Wordbook records;
- Notes;
- stable record IDs;
- video IDs, source URLs, timestamps, segment IDs, and source context;
- non-sensitive user-interface preferences needed to reproduce the learning experience;
- schema version, export time, and extension version.

Exclude:

- Supadata and AI provider API keys;
- login or browser-session information;
- reproducible translation, digest, or AI response caches;
- unrelated Chrome profile data.

The JSON backup is the canonical format for recovery. Markdown remains a human-readable export, not a lossless restore format.

### 2. Safe JSON restore

Provide a restore flow designed to avoid accidental data loss.

- Default to **Merge**, not Replace.
- Preview the file before import: schema version, Notes count, Wordbook count, new records, duplicates, and invalid records.
- Deduplicate Wordbook entries by their stable IDs and preserve existing source identities.
- Deduplicate Notes using video identity, timestamp or segment identity, and note text as appropriate.
- Create an automatic safety snapshot before applying an import.
- Validate schema, types, record sizes, collection sizes, and required identity fields before writing anything.
- Reject an invalid file atomically: a failed import must not partially change current data.
- Ignore API-key-like fields even if a third-party file includes them.
- Keep **Replace** as an advanced action with an explicit confirmation and a clear description of what will be removed.
- Introduce explicit migration functions when the backup schema changes in future versions.

Acceptance test:

1. Export a backup from a populated profile.
2. Import it into a clean test profile.
3. Confirm that record counts, stable IDs, source videos, timestamps, and Wordbook context are restored.
4. Import the same file again and confirm that Merge does not create duplicates.

### 3. Complete Markdown exports

Keep Markdown focused on reading and archival use.

- Retain the existing Wordbook Markdown export.
- Add a Notes Markdown export.
- Add a Complete Snapshot containing Wordbook and Notes.
- Keep the current-video transcript export separate so a complete learning-data snapshot does not become unexpectedly large.
- Preserve source video links and timestamp links in all relevant records.

### 4. Capacity warnings

Make current storage limits visible before silent eviction can surprise the user.

- Warn when Notes reach 90 of the current 100-record limit.
- Warn when Wordbook reaches 450 of the current 500-record limit.
- Warn when extension local storage reaches about 90% of the available quota.
- If multiple thresholds are reached, show the most urgent capacity warning rather than stacking repetitive notices.
- If a new record actually causes an old record to be evicted, state that explicitly and recommend exporting or backing up first.
- Warnings should not automatically delete, export, or modify data.

The existing limits may be revisited later, but P1.5 first makes their behavior safe and understandable.

### 5. Formal fork release

Prepare a recognizable release of the personalized fork, tentatively:

`v1.2.0 — Mobai Learning Fork`

Release work includes:

- align the version in the manifest and package metadata;
- add a concise `CHANGELOG.md`;
- create a Git tag and GitHub Release;
- attach the verified extension ZIP and publish its SHA-256 checksum;
- document release installation and upgrade steps in the README;
- keep the upstream attribution and explain which learning features belong to this fork;
- run `npm test`, `npm run check`, and `npm run package` before release;
- verify the packaged extension on a real YouTube watch page.

Creating the release and pushing tags are explicit publishing steps and should only happen after final confirmation.

### 6. Open-source contribution basics

Make it easier for users to report useful feedback without exposing private data.

- Add Bug Report and Feature Request issue templates.
- Add a short `CONTRIBUTING.md` covering setup, verification commands, and scope.
- Remind contributors not to include API keys, private transcripts, or personal learning records in issues.
- Clarify that issues and pull requests in this repository target the Mobai fork; upstream changes should be discussed with the upstream project where appropriate.

## P1.5 implementation order

1. Define the versioned backup schema and migration boundary.
2. Implement and test Complete JSON backup.
3. Implement previewed, atomic Merge restore and the safety snapshot.
4. Add Notes Markdown and Complete Snapshot exports.
5. Add capacity and eviction warnings.
6. Run automated tests and real-Chrome recovery checks.
7. Prepare version metadata, changelog, release ZIP, and checksum.
8. Create the formal GitHub Release after confirmation.
9. Add issue templates and contribution guidance.

Each independently verified step should be committed separately. Any uncertain data migration or large storage redesign should be developed on a `codex/` branch before entering `main`.

## P1.5 non-goals

The following are deliberately deferred so this stage remains focused:

- search, tags, filters, or mastery states;
- spaced repetition, Anki, or Obsidian synchronization;
- additional AI providers or prompt redesign;
- local Whisper or other no-caption speech recognition;
- cloud or multi-device synchronization;
- Chrome Web Store publication;
- broad visual redesign;
- automatic upstream synchronization.

## P2 candidates

After P1.5 is complete and real usage confirms that backup and restore are reliable, the next product discussion can consider:

1. Wordbook search, filters, tags, and learning status.
2. Review workflows such as spaced repetition or Anki-compatible export.
3. Obsidian-friendly incremental export or local-first synchronization.
4. Additional AI providers behind the existing provider boundary.
5. Better support for videos without usable native captions.
6. Selective upstream synchronization while preserving Mobai-specific learning behavior.

These are candidates, not commitments. Their order should be decided from actual usage after P1.5.
