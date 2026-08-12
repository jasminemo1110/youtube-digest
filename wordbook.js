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

  function escapeTableCell(value) {
    return cleanText(value, 10000)
      .replace(/\\/g, "\\\\")
      .replace(/\|/g, "\\|");
  }

  function escapeLinkLabel(value) {
    return cleanText(value, 1000).replace(/[\[\]]/g, "");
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
    const safeEntries = Array.isArray(entries) ? entries : [];
    const rows = safeEntries.map(wordbookEntryToMarkdownRow).join("\n");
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
      "| Date | Word / Phrase | Pronunciation / 音标 | Meaning | 中文提示 | Natural Example / 例句与翻译 | Source |",
      "| --- | --- | --- | --- | --- | --- | --- |",
      rows,
      "",
    ].join("\n");
  }

  const api = {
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
    upgradeLegacyEntry,
    validateExplanationPayload,
    wordbookEntryToMarkdownRow,
  };

  root.YTD_WORDBOOK = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
