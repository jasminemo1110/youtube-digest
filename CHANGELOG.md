# Changelog

All notable changes to the maintained Mobai Learning Fork are recorded here.

## 1.3.0 - 2026-08-26

This is the first formal integrated release of the Mobai Learning Fork. It
combines Zara Zhang's upstream `v1.2.0` transcript search and universal display
translation with the fork's bilingual learning workflow and data-safety rules.

### Added

- Transcript search with previous and next match navigation.
- One Original, Chinese, or bilingual display mode across Transcript, Overview,
  and Notes.
- Progressive cached translation for visible Transcript rows and Notes.
- Lossless JSON backup and non-destructive Merge restore for Notes and Wordbook.
- Automatic pre-restore JSON safety backup.
- One **Export Markdown** action for a complete Notes + Wordbook snapshot.
- Capacity warnings at 90 of 100 Notes, 450 of 500 Wordbook entries, or 90% of
  Chrome's reported local extension storage quota.

### Preserved and strengthened

- Bilingual Overview fields without a second translation request.
- Conservative transcript naturalness checks, original subtitle evidence, and
  a visible suggested learning form.
- Stable Wordbook record IDs and duplicate-safe upgrades.
- Obsidian-friendly Wordbook fields, source videos, and timestamp links.
- Local bring-your-own-key storage with no developer-operated backend,
  analytics, or telemetry.

### Data safety

- Notes and Wordbook never silently discard old records at their hard limits.
- JSON backups exclude API keys, settings, caches, and browser data.
- Import validates the complete file before writing, keeps existing matching
  identities unchanged, and stops the entire operation if a hard limit would be
  exceeded.
- Unpacked-extension updates use the same permanent source folder and Chrome's
  Reload action; uninstalling the extension clears its local learning data.
- Settings, Markdown export, backup, and import share one toolbar above the
  content tabs so data management is independent from the active learning view.
