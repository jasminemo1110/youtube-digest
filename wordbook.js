/**
 * Shared wordbook data helpers.
 *
 * The service worker uses these helpers to validate stored entries, while the
 * side panel uses them to produce an Obsidian-friendly Markdown export. Keeping
 * that contract in one file prevents the UI and storage formats from drifting.
 */
(function (root) {
  "use strict";

  const MAX_WORD = 300;
  const MAX_EXPLANATION = 2000;
  const MAX_SENTENCE = 3000;
  const CURRENT_DIAGNOSIS_VERSION = 2;
  const NOTE_ENTRY_LIMIT = 100;
  const NOTE_WARNING_COUNT = 90;
  const WORDBOOK_ENTRY_LIMIT = 500;
  const WORDBOOK_WARNING_COUNT = 450;
  const STORAGE_WARNING_RATIO = 0.9;
  const LEARNING_DATA_BACKUP_FORMAT = "youtube-digest-learning-data";
  const LEARNING_DATA_BACKUP_VERSION = 1;

  function cleanText(value, maxLength = MAX_EXPLANATION) {
    return String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLength);
  }

  function formatTimestamp(seconds) {
    const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = safeSeconds % 60;
    return `${minutes}:${String(remainder).padStart(2, "0")}`;
  }

  function normalizeEntryType(value, selectedText) {
    const allowed = new Set(["word", "phrase", "expression", "sentence", "other"]);
    const normalized = cleanText(value, 30).toLowerCase();
    if (allowed.has(normalized)) return normalized;
    return cleanText(selectedText, MAX_WORD).split(/\s+/).length === 1
      ? "word"
      : "phrase";
  }

  function normalizeAssessment(value) {
    const legacyMap = {
      correct: "as_is",
      spoken_but_valid: "as_is",
      needs_cleanup: "as_is",
      likely_caption_error: "corrected",
      incorrect: "corrected",
      uncertain: "uncertain",
    };
    const allowed = new Set(["as_is", "corrected", "uncertain"]);
    const normalized = cleanText(value, 50).toLowerCase();
    if (!normalized) return "as_is";
    if (allowed.has(normalized)) return normalized;
    return legacyMap[normalized] || "uncertain";
  }

  function stripBoundaryPunctuationForLearningForm(value) {
    const text = cleanText(value, MAX_WORD);
    const isSingleToken = text.split(/\s+/).filter(Boolean).length === 1;
    if (!isSingleToken) return text;

    const stripped = text
      .replace(/^[`'"“”‘’([{<]+/g, "")
      .replace(/[.!?,;:。！？；：，、`'"“”‘’)\]}>]+$/g, "")
      .trim();
    return stripped || text;
  }

  function normalizeExplanation(value, selectedText, sourceSentence) {
    const explanation = value && typeof value === "object" ? value : {};
    const rawSelectedText = cleanText(
      selectedText || explanation.rawSelectedText || explanation.selectedText,
      MAX_WORD,
    );
    const rawLearningForm = cleanText(
      explanation.learningForm || rawSelectedText,
      MAX_WORD,
    );
    const entryType = normalizeEntryType(explanation.entryType, rawLearningForm);
    const learningForm = stripBoundaryPunctuationForLearningForm(rawLearningForm);
    const rawSourceSentence = cleanText(
      sourceSentence ||
        explanation.rawSourceSentence ||
        explanation.sourceSentence,
      MAX_SENTENCE,
    );
    const cleanSourceSentence = cleanText(
      explanation.cleanSourceSentence ||
        rawSourceSentence,
      MAX_SENTENCE,
    );
    return {
      selectedText: learningForm,
      rawSelectedText,
      entryType,
      assessment: normalizeAssessment(explanation.assessment),
      diagnosisVersion: CURRENT_DIAGNOSIS_VERSION,
      assessmentEn: cleanText(explanation.assessmentEn, MAX_EXPLANATION),
      assessmentZh: cleanText(explanation.assessmentZh, MAX_EXPLANATION),
      pronunciation: cleanText(explanation.pronunciation, 200),
      englishExplanation: cleanText(
        explanation.englishExplanation || explanation.english,
        MAX_EXPLANATION,
      ),
      chineseExplanation: cleanText(
        explanation.chineseExplanation || explanation.chinese,
        MAX_EXPLANATION,
      ),
      usageNote: cleanText(explanation.usageNote, MAX_EXPLANATION),
      sourceSentence: cleanSourceSentence,
      rawSourceSentence,
      sourceSentenceZh: cleanText(explanation.sourceSentenceZh, MAX_SENTENCE),
    };
  }

  function validateExplanationPayload(value, selectedText, sourceSentence) {
    const explanation = value && typeof value === "object" ? value : {};
    const requiredFields = [
      "rawSelectedText",
      "learningForm",
      "assessment",
      "englishExplanation",
      "chineseExplanation",
      "rawSourceSentence",
      "cleanSourceSentence",
      "sourceSentenceZh",
    ];
    const missingField = requiredFields.find(
      (field) =>
        typeof explanation[field] !== "string" ||
        !explanation[field].trim(),
    );
    if (missingField) {
      throw new Error(
        `DeepSeek returned an incomplete transcript diagnosis: ${missingField}.`,
      );
    }
    const currentAssessments = new Set(["as_is", "corrected", "uncertain"]);
    const assessment = cleanText(explanation.assessment, 50).toLowerCase();
    if (!currentAssessments.has(assessment)) {
      throw new Error("DeepSeek returned an unsupported transcript assessment.");
    }
    if (
      assessment !== "as_is" &&
      (!cleanText(explanation.assessmentEn) || !cleanText(explanation.assessmentZh))
    ) {
      throw new Error(
        "DeepSeek returned an incomplete transcript diagnosis: assessmentEn.",
      );
    }
    return normalizeExplanation(explanation, selectedText, sourceSentence);
  }

  function createWordbookEntry(value) {
    const input = value && typeof value === "object" ? value : {};
    const timestampSeconds = Math.max(
      0,
      Math.floor(Number(input.timestampSeconds) || 0),
    );
    const videoId = cleanText(input.videoId, 100);
    const canonicalUrl = videoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
      : cleanText(input.videoUrl, 2000);
    const timestampedUrl = canonicalUrl
      ? `${canonicalUrl}${canonicalUrl.includes("?") ? "&" : "?"}t=${timestampSeconds}s`
      : "";
    const explanation = normalizeExplanation(
      input.explanation,
      input.selectedText,
      input.sourceSentence,
    );

    if (!explanation.selectedText) {
      throw new Error("The selected word or expression is empty.");
    }
    if (!explanation.englishExplanation || !explanation.chineseExplanation) {
      throw new Error("The bilingual explanation is incomplete.");
    }

    return {
      id: cleanText(input.id, 100) || `word_${Date.now()}`,
      ...explanation,
      videoId,
      videoTitle: cleanText(input.videoTitle || "Untitled Video", 500),
      channelName: cleanText(input.channelName, 300),
      timestamp: formatTimestamp(timestampSeconds),
      timestampSeconds,
      timestampedUrl,
      createdAt: Number(input.createdAt) || Date.now(),
    };
  }

  function dedupeKey(entry) {
    return [
      cleanText(
        entry?.rawSelectedText || entry?.selectedText,
        MAX_WORD,
      ).toLocaleLowerCase(),
      cleanText(entry?.videoId, 100),
      Math.max(0, Math.floor(Number(entry?.timestampSeconds) || 0)),
    ].join("::");
  }

  function canonicalRecordIdentity(entry) {
    const selectedText = cleanText(
      entry?.rawSelectedText || entry?.selectedText,
      MAX_WORD,
    )
      .normalize("NFKC")
      .toLocaleLowerCase("en-US");
    const videoId = cleanText(entry?.videoId, 100);
    const timestampSeconds = Math.max(
      0,
      Math.floor(Number(entry?.timestampSeconds) || 0),
    );
    return `ytd-record-v1\n${selectedText}\n${videoId}\n${timestampSeconds}`;
  }

  async function createStableRecordId(entry) {
    const cryptoApi = root.crypto;
    if (!cryptoApi?.subtle?.digest) {
      throw new Error("Secure record ID generation is unavailable.");
    }
    const bytes = new TextEncoder().encode(canonicalRecordIdentity(entry));
    const digest = await cryptoApi.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    // 128 bits is ample for this local collection while keeping exported
    // markers compact. The v1 prefix allows a future normalization migration.
    return `ytd-v1-${hex.slice(0, 32)}`;
  }

  async function ensureStableRecordId(entry) {
    const recordId = await createStableRecordId(entry);
    if (entry?.recordId === recordId && entry?.id === recordId) return entry;
    return { ...entry, id: recordId, recordId };
  }

  function hasTranscriptDiagnosis(entry) {
    return Boolean(
      entry?.rawSelectedText &&
        entry?.rawSourceSentence &&
        entry?.assessment,
    );
  }

  function hasCurrentTranscriptDiagnosis(entry) {
    return Boolean(
      hasTranscriptDiagnosis(entry) &&
        Number(entry?.diagnosisVersion) >= CURRENT_DIAGNOSIS_VERSION,
    );
  }

  function upgradeLegacyEntry(existing, incoming) {
    if (
      hasCurrentTranscriptDiagnosis(existing) ||
      !hasCurrentTranscriptDiagnosis(incoming)
    ) {
      return { entry: existing, upgraded: false };
    }
    return {
      entry: {
        ...incoming,
        id: existing.id || incoming.id,
        recordId: existing.recordId || incoming.recordId,
        createdAt: Number(existing.createdAt) || incoming.createdAt,
      },
      upgraded: true,
    };
  }

  function localDate(timestamp) {
    const date = new Date(Number(timestamp) || Date.now());
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function storageWarning(value = {}) {
    const usedBytes = Math.max(0, Number(value.usedBytes) || 0);
    const quotaBytes = Math.max(0, Number(value.quotaBytes) || 0);
    const noteCount = Math.max(0, Number(value.noteCount) || 0);
    const wordbookCount = Math.max(0, Number(value.wordbookCount) || 0);
    const warnings = [];

    if (quotaBytes > 0 && usedBytes / quotaBytes >= STORAGE_WARNING_RATIO) {
      const percentage = Math.min(
        100,
        Math.round((usedBytes / quotaBytes) * 100),
      );
      warnings.push(`Chrome storage is ${percentage}% full`);
    }
    if (noteCount >= NOTE_WARNING_COUNT) {
      warnings.push(`Notes has ${noteCount} of ${NOTE_ENTRY_LIMIT} entries`);
    }
    if (wordbookCount >= WORDBOOK_WARNING_COUNT) {
      warnings.push(
        `Wordbook has ${wordbookCount} of ${WORDBOOK_ENTRY_LIMIT} entries`,
      );
    }

    if (!warnings.length) return "";
    const atHardLimit =
      noteCount >= NOTE_ENTRY_LIMIT || wordbookCount >= WORDBOOK_ENTRY_LIMIT;
    const action = atHardLimit
      ? "New records are paused at the collection limit; back up your learning data before deleting or reorganizing entries."
      : "Back up your learning data now so no records are lost.";
    return `${warnings.join("; ")}. ${action}`;
  }

  function buildLearningDataBackup(notes, entries, exportedAt = new Date()) {
    return JSON.stringify(
      {
        format: LEARNING_DATA_BACKUP_FORMAT,
        version: LEARNING_DATA_BACKUP_VERSION,
        exportedAt: exportedAt.toISOString(),
        notes: Array.isArray(notes) ? notes : [],
        wordbook: Array.isArray(entries) ? entries : [],
      },
      null,
      2,
    );
  }

  function normalizeImportedWordbookEntry(value) {
    const entry = value && typeof value === "object" ? value : {};
    return createWordbookEntry({
      id: entry.id,
      selectedText: entry.rawSelectedText || entry.selectedText,
      sourceSentence: entry.rawSourceSentence || entry.sourceSentence,
      explanation: {
        rawSelectedText: entry.rawSelectedText || entry.selectedText,
        learningForm: entry.selectedText,
        entryType: entry.entryType,
        assessment: entry.assessment,
        assessmentEn: entry.assessmentEn,
        assessmentZh: entry.assessmentZh,
        pronunciation: entry.pronunciation,
        englishExplanation: entry.englishExplanation,
        chineseExplanation: entry.chineseExplanation,
        usageNote: entry.usageNote,
        rawSourceSentence: entry.rawSourceSentence || entry.sourceSentence,
        cleanSourceSentence: entry.sourceSentence,
        sourceSentenceZh: entry.sourceSentenceZh,
      },
      videoId: entry.videoId,
      videoUrl: entry.timestampedUrl,
      videoTitle: entry.videoTitle,
      channelName: entry.channelName,
      timestampSeconds: entry.timestampSeconds,
      createdAt: entry.createdAt,
    });
  }

  function splitMarkdownTableRow(line) {
    const source = String(line || "").trim();
    if (!source.startsWith("|") || !source.endsWith("|")) return [];
    const cells = [];
    let cell = "";
    const body = source.slice(1, -1);
    for (let index = 0; index < body.length; index += 1) {
      const character = body[index];
      if (character === "\\" && index + 1 < body.length) {
        const next = body[index + 1];
        if (next === "|" || next === "\\") {
          cell += next;
          index += 1;
          continue;
        }
      }
      if (character === "|") {
        cells.push(cell.trim());
        cell = "";
      } else {
        cell += character;
      }
    }
    cells.push(cell.trim());
    return cells;
  }

  function parseTimestampFromSource(sourceCell) {
    const linkMatch = String(sourceCell || "").match(
      /\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/,
    );
    const label = cleanText(linkMatch?.[1], 1000);
    const timestampedUrl = cleanText(linkMatch?.[2], 2000);
    let videoId = "";
    let timestampSeconds = 0;
    if (timestampedUrl) {
      try {
        const url = new URL(timestampedUrl);
        videoId = cleanText(url.searchParams.get("v"), 100);
        timestampSeconds = Math.max(
          0,
          Math.floor(Number(String(url.searchParams.get("t") || "0").replace(/s$/i, "")) || 0),
        );
      } catch {
        // The row still carries useful learning content even if its link is old.
      }
    }
    const videoTitle = cleanText(label.replace(/\s+·\s+\d+:\d{2}\s*$/, ""), 500);
    return { videoId, timestampSeconds, timestampedUrl, videoTitle };
  }

  function parseWordbookMarkdown(markdown) {
    const lines = String(markdown || "").split(/\r?\n/);
    const headerIndex = lines.findIndex((line) =>
      /^\|\s*Date\s*\|\s*Word \/ Phrase\s*\|/.test(line),
    );
    if (headerIndex === -1) {
      throw new Error("This is not a YouTube Digest Wordbook Markdown export.");
    }

    const entries = [];
    for (let index = headerIndex + 2; index < lines.length; index += 1) {
      if (!lines[index].trim()) break;
      const cells = splitMarkdownTableRow(lines[index]);
      if (cells.length !== 7) {
        throw new Error(`Wordbook row ${entries.length + 1} is malformed.`);
      }
      const [date, selectedText, pronunciation, meaningCell, chineseCell, exampleCell, sourceCell] = cells;
      const exampleParts = exampleCell.split(/<br\s*\/?>/i).map((part) => cleanText(part, MAX_SENTENCE));
      const rawSelectedPart = exampleParts.find((part) => part.startsWith("Raw selection:"));
      const rawSourcePart = exampleParts.find((part) => part.startsWith("Raw subtitle:"));
      const cleanExamples = exampleParts.filter(
        (part) => !part.startsWith("Raw selection:") && !part.startsWith("Raw subtitle:"),
      );
      const correctionEnMatch = meaningCell.match(/(?:^|\s)Correction note:\s*(.+)$/i);
      const correctionZhMatch = chineseCell.match(/(?:^|\s)纠正说明：\s*(.+)$/);
      const englishExplanation = cleanText(
        correctionEnMatch ? meaningCell.slice(0, correctionEnMatch.index) : meaningCell,
        MAX_EXPLANATION,
      );
      const chineseExplanation = cleanText(
        correctionZhMatch ? chineseCell.slice(0, correctionZhMatch.index) : chineseCell,
        MAX_EXPLANATION,
      );
      const rawSelectedText = cleanText(
        rawSelectedPart?.slice("Raw selection:".length) || selectedText,
        MAX_WORD,
      );
      const sourceSentence = cleanExamples[0] || selectedText;
      const rawSourceSentence = cleanText(
        rawSourcePart?.slice("Raw subtitle:".length) || sourceSentence,
        MAX_SENTENCE,
      );
      const source = parseTimestampFromSource(sourceCell);
      const corrected = Boolean(
        correctionEnMatch || correctionZhMatch || rawSelectedPart || rawSourcePart,
      );
      entries.push(
        normalizeImportedWordbookEntry({
          selectedText,
          rawSelectedText,
          pronunciation,
          englishExplanation,
          chineseExplanation,
          usageNote: "",
          sourceSentence,
          rawSourceSentence,
          sourceSentenceZh: cleanExamples[1] || "",
          assessment: corrected ? "corrected" : "as_is",
          assessmentEn: cleanText(correctionEnMatch?.[1], MAX_EXPLANATION),
          assessmentZh: cleanText(correctionZhMatch?.[1], MAX_EXPLANATION),
          ...source,
          createdAt: Date.parse(`${date}T12:00:00`) || Date.now(),
        }),
      );
    }
    if (!entries.length) throw new Error("The Wordbook export contains no entries.");
    return entries;
  }

  function parseLearningDataImport(text, fileName = "") {
    const source = String(text || "");
    const looksLikeJson = fileName.toLowerCase().endsWith(".json") || source.trim().startsWith("{");
    if (!looksLikeJson) {
      return { format: "wordbook-markdown", notes: [], wordbook: parseWordbookMarkdown(source) };
    }
    let parsed;
    try {
      parsed = JSON.parse(source);
    } catch {
      throw new Error("The learning-data backup is not valid JSON.");
    }
    if (
      parsed?.format !== LEARNING_DATA_BACKUP_FORMAT ||
      Number(parsed?.version) !== LEARNING_DATA_BACKUP_VERSION
    ) {
      throw new Error("This is not a supported YouTube Digest learning-data backup.");
    }
    const notes = Array.isArray(parsed.notes) ? parsed.notes : [];
    const wordbook = Array.isArray(parsed.wordbook)
      ? parsed.wordbook.map(normalizeImportedWordbookEntry)
      : [];
    if (!notes.length && !wordbook.length) {
      throw new Error("The learning-data backup contains no records.");
    }
    return { format: LEARNING_DATA_BACKUP_FORMAT, notes, wordbook };
  }

  function escapeTableCell(value) {
    return cleanText(value, 10000)
      .replace(/\\/g, "\\\\")
      .replace(/\|/g, "\\|");
  }

  function escapeLinkLabel(value) {
    return cleanText(value, 1000).replace(/[\[\]]/g, "");
  }

  function safeYoutubeUrl(value) {
    const source = cleanText(value, 2000);
    if (!source) return "";
    try {
      const url = new URL(source);
      if (
        url.protocol === "https:" &&
        ["www.youtube.com", "youtube.com", "youtu.be"].includes(url.hostname)
      ) {
        return url.toString();
      }
    } catch {
      // Untrusted imported links remain visible as plain metadata, not links.
    }
    return "";
  }

  function noteToMarkdown(note, index) {
    const item = note && typeof note === "object" ? note : {};
    const text = cleanText(item.text || item.rawText, MAX_SENTENCE);
    const title = escapeLinkLabel(item.videoTitle || "Untitled Video");
    const timestamp = formatTimestamp(item.timestampSeconds);
    const sourceUrl = safeYoutubeUrl(item.timestampedUrl);
    const sourceLabel = `${title} · ${timestamp}`;
    const source = sourceUrl
      ? `[${sourceLabel}](${sourceUrl})`
      : sourceLabel;
    const channel = cleanText(item.channelName, 300);
    const recordId = cleanText(item.id, 150) || `note-${index + 1}`;
    const details = [
      `- Saved: ${localDate(item.createdAt)}`,
      channel ? `- Channel: ${channel}` : "",
      `- Source: ${source}`,
    ].filter(Boolean);
    return [
      `### ${sourceLabel}`,
      `<!-- ytd-note-id:${recordId} -->`,
      ...details,
      "",
      text ? `> ${text}` : "> _Empty note._",
      "",
    ].join("\n");
  }

  function notesMarkdownBody(notes) {
    const safeNotes = Array.isArray(notes) ? notes : [];
    return safeNotes.length
      ? safeNotes.map(noteToMarkdown).join("\n")
      : "_No saved Notes._\n";
  }

  function wordbookMarkdownTable(entries) {
    const safeEntries = Array.isArray(entries) ? entries : [];
    const rows = safeEntries.map(wordbookEntryToMarkdownRow);
    return [
      "| Date | Word / Phrase | Pronunciation / 音标 | Meaning | 中文提示 | Natural Example / 例句与翻译 | Source |",
      "| --- | --- | --- | --- | --- | --- | --- |",
      ...(rows.length ? rows : ["|  | _No saved Wordbook entries._ |  |  |  |  |  |"]),
    ].join("\n");
  }

  function wordbookEntryToMarkdownRow(entry) {
    const assessment = normalizeAssessment(entry.assessment);
    const isCorrected = assessment === "corrected";
    const rawSelectedText = cleanText(
      entry.rawSelectedText || entry.selectedText,
      MAX_WORD,
    );
    const rawSourceSentence = cleanText(
      entry.rawSourceSentence || entry.sourceSentence,
      MAX_SENTENCE,
    );
    const selectedWasCorrected =
      isCorrected && rawSelectedText !== cleanText(entry.selectedText, MAX_WORD);
    const sourceWasCorrected =
      isCorrected &&
      rawSourceSentence !== cleanText(entry.sourceSentence, MAX_SENTENCE);
    const exampleParts = [
      entry.sourceSentence,
      entry.sourceSentenceZh,
      selectedWasCorrected ? `Raw selection: ${rawSelectedText}` : "",
      sourceWasCorrected ? `Raw subtitle: ${rawSourceSentence}` : "",
    ]
      .filter(Boolean)
      .map(escapeTableCell);
    const meaning = [
      entry.englishExplanation,
      entry.usageNote,
      isCorrected && entry.assessmentEn
        ? `Correction note: ${entry.assessmentEn}`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    const chineseHint = [
      entry.chineseExplanation,
      isCorrected && entry.assessmentZh
        ? `纠正说明：${entry.assessmentZh}`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    const sourceLabel = `${entry.videoTitle || "YouTube video"} · ${entry.timestamp || formatTimestamp(entry.timestampSeconds)}`;
    const source = entry.timestampedUrl
      ? `[${escapeLinkLabel(sourceLabel)}](${entry.timestampedUrl})`
      : escapeTableCell(sourceLabel);
    const recordMarker = entry.recordId
      ? ` <!-- ytd-id:${entry.recordId} -->`
      : "";

    return `| ${localDate(entry.createdAt)} | ${escapeTableCell(entry.selectedText)} | ${escapeTableCell(entry.pronunciation)} | ${escapeTableCell(meaning)} | ${escapeTableCell(chineseHint)} | ${exampleParts.join("<br>")} | ${source}${recordMarker} |`;
  }

  function buildWordbookMarkdown(entries) {
    return [
      "---",
      "title: YouTube Digest Wordbook",
      "tags:",
      "  - english-vault/wordbook",
      "  - youtube-digest",
      "---",
      "",
      "# YouTube Digest Wordbook",
      "",
      "统一收录从 YouTube 视频中保存的单词、短语、表达和句子；学习栏优先显示适合记忆的表达，只在确凿纠正时保留原始字幕说明。每条记录都带有隐藏的稳定 ID，便于后续去重。",
      "",
      wordbookMarkdownTable(entries),
      "",
    ].join("\n");
  }

  function buildNotesMarkdown(notes, exportedAt = new Date()) {
    return [
      "---",
      "title: YouTube Digest Notes",
      "tags:",
      "  - youtube-digest/notes",
      "---",
      "",
      "# YouTube Digest Notes",
      "",
      `Exported: ${exportedAt.toISOString()}`,
      "",
      notesMarkdownBody(notes),
    ].join("\n");
  }

  function buildCompleteLearningSnapshotMarkdown(notes, entries, exportedAt = new Date()) {
    return [
      "---",
      "title: YouTube Digest Complete Learning Snapshot",
      "tags:",
      "  - youtube-digest",
      "  - english-vault",
      "---",
      "",
      "# YouTube Digest Complete Learning Snapshot",
      "",
      `Exported: ${exportedAt.toISOString()}`,
      "",
      "## Notes",
      "",
      notesMarkdownBody(notes),
      "## Wordbook",
      "",
      "统一收录从 YouTube 视频中保存的单词、短语、表达和句子。JSON 备份仍是无损恢复格式；本文件用于阅读和 Obsidian 归档。",
      "",
      wordbookMarkdownTable(entries),
      "",
    ].join("\n");
  }

  const api = {
    LEARNING_DATA_BACKUP_FORMAT,
    LEARNING_DATA_BACKUP_VERSION,
    NOTE_ENTRY_LIMIT,
    NOTE_WARNING_COUNT,
    STORAGE_WARNING_RATIO,
    WORDBOOK_ENTRY_LIMIT,
    WORDBOOK_WARNING_COUNT,
    buildCompleteLearningSnapshotMarkdown,
    buildLearningDataBackup,
    buildNotesMarkdown,
    buildWordbookMarkdown,
    canonicalRecordIdentity,
    createWordbookEntry,
    createStableRecordId,
    dedupeKey,
    ensureStableRecordId,
    formatTimestamp,
    hasTranscriptDiagnosis,
    hasCurrentTranscriptDiagnosis,
    normalizeAssessment,
    normalizeExplanation,
    normalizeImportedWordbookEntry,
    parseLearningDataImport,
    parseWordbookMarkdown,
    storageWarning,
    upgradeLegacyEntry,
    validateExplanationPayload,
    wordbookEntryToMarkdownRow,
  };

  root.YTD_WORDBOOK = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
