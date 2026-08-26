const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const wordbook = require("../wordbook.js");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("bilingual explanations normalize into a stable learning record", () => {
  const explanation = wordbook.normalizeExplanation(
    {
      selectedText: "AI-rewritten selection",
      entryType: "word",
      pronunciation: " /ruːl/ ",
      englishExplanation: "  To decide something is not possible. ",
      chineseExplanation: " 排除某种可能。 ",
      usageNote: "Often followed by a noun.",
      sourceSentenceZh: "我们还不能排除这种可能。",
      sourceSentence: "AI-rewritten source sentence.",
    },
    "rule out",
    "We cannot rule out that possibility yet.",
  );

  assert.deepEqual(explanation, {
    selectedText: "rule out",
    rawSelectedText: "rule out",
    entryType: "word",
    assessment: "as_is",
    diagnosisVersion: 2,
    assessmentEn: "",
    assessmentZh: "",
    pronunciation: "/ruːl/",
    englishExplanation: "To decide something is not possible.",
    chineseExplanation: "排除某种可能。",
    usageNote: "Often followed by a noun.",
    sourceSentence: "We cannot rule out that possibility yet.",
    rawSourceSentence: "We cannot rule out that possibility yet.",
    sourceSentenceZh: "我们还不能排除这种可能。",
  });
});

test("transcript diagnosis preserves raw evidence and promotes a clean learning form", () => {
  const payload = {
    rawSelectedText: "AI must not overwrite the real selection",
    learningForm: "What we're effectively doing",
    entryType: "expression",
    assessment: "corrected",
    assessmentEn: "Added the missing auxiliary verb are.",
    assessmentZh: "字幕可能漏掉了助动词 are。",
    pronunciation: "",
    englishExplanation: "A way to state what an action means in practice.",
    chineseExplanation: "用于说明一项行动实际上意味着什么。",
    usageNote: "",
    rawSourceSentence: "AI must not overwrite the real subtitle.",
    cleanSourceSentence:
      "What we're effectively doing is giving the trademarks away.",
    sourceSentenceZh: "我们实际上是在放弃这些商标。",
  };
  const explanation = wordbook.validateExplanationPayload(
    payload,
    "What we effectively doing",
    "What we effectively doing is we're giving the trademarks away.",
  );

  assert.equal(explanation.selectedText, "What we're effectively doing");
  assert.equal(explanation.rawSelectedText, "What we effectively doing");
  assert.equal(explanation.assessment, "corrected");
  assert.equal(explanation.diagnosisVersion, 2);
  assert.equal(
    explanation.sourceSentence,
    "What we're effectively doing is giving the trademarks away.",
  );
  assert.equal(
    explanation.rawSourceSentence,
    "What we effectively doing is we're giving the trademarks away.",
  );
  assert.throws(
    () =>
      wordbook.validateExplanationPayload(
        { ...payload, learningForm: "" },
        "What we effectively doing",
        "What we effectively doing is we're giving the trademarks away.",
      ),
    /incomplete transcript diagnosis: learningForm/,
  );
  assert.throws(
    () =>
      wordbook.validateExplanationPayload(
        { ...payload, assessment: "definitely_wrong" },
        "What we effectively doing",
        "What we effectively doing is we're giving the trademarks away.",
      ),
    /unsupported transcript assessment/,
  );
  const asIsExplanation = wordbook.validateExplanationPayload(
    {
      rawSelectedText: "accurate",
      learningForm: "accurate",
      entryType: "word",
      assessment: "as_is",
      assessmentEn: "",
      assessmentZh: "",
      pronunciation: "/ˈækjərət/",
      englishExplanation: "It means correct or exact in this context.",
      chineseExplanation: "这里表示准确、贴切。",
      usageNote: "",
      rawSourceSentence:
        "I think all metaphors they have like some slight problems and it's not perfectly accurate.",
      cleanSourceSentence:
        "I think all metaphors have some slight problems, and it's not perfectly accurate.",
      sourceSentenceZh: "我觉得所有比喻都有一点小问题，并不是完全准确。",
    },
    "accurate",
    "I think all metaphors they have like some slight problems and it's not perfectly accurate.",
  );
  assert.equal(asIsExplanation.assessment, "as_is");
  assert.equal(asIsExplanation.assessmentEn, "");
  assert.equal(
    asIsExplanation.sourceSentence,
    "I think all metaphors have some slight problems, and it's not perfectly accurate.",
  );
});

test("single-word learning forms trim terminal punctuation but preserve raw text", () => {
  const entry = wordbook.createWordbookEntry({
    selectedText: "MCP.",
    explanation: {
      rawSelectedText: "MCP.",
      learningForm: "MCP.",
      entryType: "word",
      assessment: "as_is",
      assessmentEn: "",
      assessmentZh: "",
      pronunciation: "",
      englishExplanation: "An acronym used as the term in this context.",
      chineseExplanation: "这里作为一个缩写术语使用。",
      usageNote: "",
      rawSourceSentence: "The next thing is MCP.",
      cleanSourceSentence: "The next thing is MCP.",
      sourceSentenceZh: "接下来是 MCP。",
    },
    videoId: "abc123",
    videoTitle: "A Test Video",
    timestampSeconds: 10,
  });

  assert.equal(entry.selectedText, "MCP");
  assert.equal(entry.rawSelectedText, "MCP.");
  assert.equal(wordbook.canonicalRecordIdentity(entry), "ytd-record-v1\nmcp.\nabc123\n10");
});

test("saving the same context upgrades a legacy entry without changing its identity", () => {
  const legacy = {
    id: "ytd-v1-existing",
    recordId: "ytd-v1-existing",
    selectedText: "What we effectively doing",
    sourceSentence: "What we effectively doing is this.",
    createdAt: 123,
  };
  const incoming = {
    id: "ytd-v1-incoming",
    recordId: "ytd-v1-incoming",
    selectedText: "What we're effectively doing",
    rawSelectedText: "What we effectively doing",
    sourceSentence: "What we're effectively doing is this.",
    rawSourceSentence: "What we effectively doing is this.",
    assessment: "corrected",
    diagnosisVersion: 2,
    assessmentEn: "Added the missing auxiliary verb are.",
    assessmentZh: "字幕可能漏掉了 are。",
    createdAt: 999,
  };

  const upgraded = wordbook.upgradeLegacyEntry(legacy, incoming);
  assert.equal(upgraded.upgraded, true);
  assert.equal(upgraded.entry.id, legacy.id);
  assert.equal(upgraded.entry.recordId, legacy.recordId);
  assert.equal(upgraded.entry.createdAt, legacy.createdAt);
  assert.equal(upgraded.entry.selectedText, incoming.selectedText);

  const repeated = wordbook.upgradeLegacyEntry(upgraded.entry, {
    ...incoming,
    selectedText: "A different AI answer",
  });
  assert.equal(repeated.upgraded, false);
  assert.equal(repeated.entry.selectedText, incoming.selectedText);
});

test("wordbook creates one stable ID per expression, video, and timestamp", async () => {
  const base = {
    explanation: {
      selectedText: "packed",
      entryType: "word",
      pronunciation: "/pækt/",
      englishExplanation: "Very crowded.",
      chineseExplanation: "非常拥挤。",
      usageNote: "",
      sourceSentence: "The station was packed.",
      sourceSentenceZh: "车站里挤满了人。",
    },
    videoId: "abc123",
    videoTitle: "A Test Video",
    timestampSeconds: 42,
  };
  const first = wordbook.createWordbookEntry(base);
  const duplicate = wordbook.createWordbookEntry({ ...base, id: "another" });
  const newContext = wordbook.createWordbookEntry({
    ...base,
    timestampSeconds: 90,
  });

  assert.equal(wordbook.dedupeKey(first), wordbook.dedupeKey(duplicate));
  assert.notEqual(wordbook.dedupeKey(first), wordbook.dedupeKey(newContext));
  const stableFirst = await wordbook.ensureStableRecordId(first);
  const stableDuplicate = await wordbook.ensureStableRecordId(duplicate);
  const stableNewContext = await wordbook.ensureStableRecordId(newContext);
  assert.match(stableFirst.recordId, /^ytd-v1-[a-f0-9]{32}$/);
  assert.equal(stableFirst.id, stableFirst.recordId);
  assert.equal(stableFirst.recordId, stableDuplicate.recordId);
  assert.notEqual(stableFirst.recordId, stableNewContext.recordId);

  const normalizedVariant = await wordbook.ensureStableRecordId(
    wordbook.createWordbookEntry({
      ...base,
      selectedText: "  PACKED  ",
    }),
  );
  assert.equal(stableFirst.recordId, normalizedVariant.recordId);
  const correctedVariant = await wordbook.ensureStableRecordId(
    wordbook.createWordbookEntry({
      ...base,
      selectedText: "packed",
      explanation: {
        ...base.explanation,
        learningForm: "packed with people",
      },
    }),
  );
  assert.equal(stableFirst.recordId, correctedVariant.recordId);
  assert.equal(correctedVariant.selectedText, "packed with people");
  assert.equal(first.timestamp, "0:42");
  assert.equal(
    first.timestampedUrl,
    "https://www.youtube.com/watch?v=abc123&t=42s",
  );
});

test("Markdown export keeps one table and embeds a hidden stable ID", async () => {
  const entry = await wordbook.ensureStableRecordId(wordbook.createWordbookEntry({
    explanation: {
      rawSelectedText: "cut | corner",
      learningForm: "cut corners",
      entryType: "expression",
      assessment: "corrected",
      assessmentEn: "Added the missing plural ending.",
      assessmentZh: "字幕可能漏掉了复数词尾。",
      pronunciation: "",
      englishExplanation: "To save effort in a way that reduces quality.",
      chineseExplanation: "为了省事而牺牲质量。",
      usageNote: "Often critical.",
      rawSourceSentence: "We should not cut | corner.",
      cleanSourceSentence: "We should not cut corners.",
      sourceSentenceZh: "我们不应该偷工减料。",
    },
    videoId: "abc123",
    videoTitle: "Building [Carefully]",
    timestampSeconds: 75,
    createdAt: new Date(2026, 7, 12).getTime(),
  }));
  const markdown = wordbook.buildWordbookMarkdown([entry]);

  assert.match(
    markdown,
    /\| Date \| Word \/ Phrase \| Pronunciation \/ 音标 \| Meaning \| 中文提示 \| Natural Example \/ 例句与翻译 \| Source \|/,
  );
  assert.match(markdown, /english-vault\/wordbook/);
  assert.match(markdown, /<!-- ytd-id:ytd-v1-[a-f0-9]{32} -->/);
  assert.match(markdown, /\| cut corners \|/);
  assert.match(markdown, /Correction note: Added the missing plural ending\./);
  assert.match(markdown, /纠正说明：字幕可能漏掉了复数词尾。/);
  assert.match(
    markdown,
    /We should not cut corners\.<br>我们不应该偷工减料。<br>Raw selection: cut \\\| corner<br>Raw subtitle: We should not cut \\\| corner\./,
  );
  assert.match(
    markdown,
    /\[Building Carefully · 1:15\]\(https:\/\/www\.youtube\.com\/watch\?v=abc123&t=75s\)/,
  );
});

test("Markdown export keeps shortened as-is examples quiet", async () => {
  const entry = await wordbook.ensureStableRecordId(wordbook.createWordbookEntry({
    explanation: {
      rawSelectedText: "accurate",
      learningForm: "accurate",
      entryType: "word",
      assessment: "as_is",
      assessmentEn: "",
      assessmentZh: "",
      pronunciation: "/ˈækjərət/",
      englishExplanation: "Correct or exact.",
      chineseExplanation: "准确的，贴切的。",
      usageNote: "",
      rawSourceSentence:
        "I think all metaphors they have like some slight problems and it's not perfectly accurate.",
      cleanSourceSentence:
        "I think all metaphors have some slight problems, and it's not perfectly accurate.",
      sourceSentenceZh: "我觉得所有比喻都有一点小问题，并不是完全准确。",
    },
    videoId: "abc123",
    videoTitle: "Building Carefully",
    timestampSeconds: 16,
    createdAt: new Date(2026, 7, 12).getTime(),
  }));
  const markdown = wordbook.buildWordbookMarkdown([entry]);

  assert.match(markdown, /\| accurate \|/);
  assert.match(markdown, /not perfectly accurate/);
  assert.doesNotMatch(markdown, /Correction note:/);
  assert.doesNotMatch(markdown, /Raw subtitle:/);
  assert.doesNotMatch(markdown, /Raw selection:/);
});

test("learning-data warnings cover collection counts and Chrome quota", () => {
  assert.equal(
    wordbook.storageWarning({
      usedBytes: 8_900_000,
      quotaBytes: 10_000_000,
      noteCount: 89,
      wordbookCount: 449,
    }),
    "",
  );
  assert.match(
    wordbook.storageWarning({ wordbookCount: 450 }),
    /Wordbook has 450 of 500 entries/,
  );
  assert.match(
    wordbook.storageWarning({ noteCount: 90 }),
    /Notes has 90 of 100 entries/,
  );
  assert.match(
    wordbook.storageWarning({
      usedBytes: 9_100_000,
      quotaBytes: 10_000_000,
      wordbookCount: 460,
    }),
    /Chrome storage is 91% full; Wordbook has 460 of 500 entries/,
  );
  assert.match(
    wordbook.storageWarning({ wordbookCount: 500 }),
    /New records are paused/,
  );
});

test("Wordbook Markdown exports can be imported without losing learning identity", async () => {
  const entry = await wordbook.ensureStableRecordId(wordbook.createWordbookEntry({
    selectedText: "cut corner",
    explanation: {
      rawSelectedText: "cut corner",
      learningForm: "cut corners",
      entryType: "expression",
      assessment: "corrected",
      assessmentEn: "The idiom normally uses the plural noun.",
      assessmentZh: "这个习语通常使用复数名词。",
      pronunciation: "/kʌt ˈkɔːrnərz/",
      englishExplanation: "To do something too cheaply or quickly.",
      chineseExplanation: "偷工减料。",
      usageNote: "Common in work contexts.",
      rawSourceSentence: "We should not cut corner.",
      cleanSourceSentence: "We should not cut corners.",
      sourceSentenceZh: "我们不应该偷工减料。",
    },
    videoId: "abc123",
    videoTitle: "Building Carefully",
    timestampSeconds: 75,
    createdAt: new Date(2026, 7, 12).getTime(),
  }));
  const parsed = wordbook.parseLearningDataImport(
    wordbook.buildWordbookMarkdown([entry]),
    "wordbook.md",
  );

  assert.equal(parsed.wordbook.length, 1);
  assert.equal(parsed.wordbook[0].selectedText, "cut corners");
  assert.equal(parsed.wordbook[0].rawSelectedText, "cut corner");
  assert.equal(parsed.wordbook[0].videoId, "abc123");
  assert.equal(parsed.wordbook[0].timestampSeconds, 75);
  assert.equal(parsed.wordbook[0].assessment, "corrected");
});

test("JSON learning-data backups round-trip Notes and Wordbook", () => {
  const notes = [{ id: "note-1", text: "Keep this note." }];
  const entries = [{
    selectedText: "reliable",
    rawSelectedText: "reliable",
    entryType: "word",
    assessment: "as_is",
    englishExplanation: "Able to be trusted.",
    chineseExplanation: "可靠的。",
    sourceSentence: "The result is reliable.",
    rawSourceSentence: "The result is reliable.",
    sourceSentenceZh: "这个结果是可靠的。",
    videoId: "video1",
    timestampSeconds: 12,
  }];
  const backup = wordbook.buildLearningDataBackup(
    notes,
    entries,
    new Date("2026-08-25T00:00:00.000Z"),
  );
  const parsed = wordbook.parseLearningDataImport(backup, "backup.json");

  assert.equal(parsed.notes[0].text, "Keep this note.");
  assert.equal(parsed.wordbook[0].selectedText, "reliable");
  assert.equal(parsed.wordbook[0].videoId, "video1");
});

test("the complete Markdown export preserves Notes and Wordbook source context", async () => {
  const notes = [{
    id: "note-1",
    text: "Keep this timestamped idea.",
    videoId: "video1",
    videoTitle: "A Useful Video",
    channelName: "Learning Channel",
    timestampSeconds: 12,
    timestampedUrl: "https://www.youtube.com/watch?v=video1&t=12s",
    createdAt: Date.parse("2026-08-25T00:00:00.000Z"),
  }];
  const entries = [await wordbook.ensureStableRecordId(wordbook.createWordbookEntry({
    selectedText: "reliable",
    explanation: {
      rawSelectedText: "reliable",
      learningForm: "reliable",
      entryType: "word",
      assessment: "as_is",
      englishExplanation: "Able to be trusted.",
      chineseExplanation: "可靠的。",
      rawSourceSentence: "The result is reliable.",
      cleanSourceSentence: "The result is reliable.",
      sourceSentenceZh: "这个结果很可靠。",
    },
    videoId: "video1",
    videoTitle: "A Useful Video",
    timestampSeconds: 12,
  }))];
  const exportedAt = new Date("2026-08-26T00:00:00.000Z");
  const snapshot = wordbook.buildCompleteLearningSnapshotMarkdown(notes, entries, exportedAt);

  assert.match(snapshot, /# YouTube Digest Complete Learning Snapshot/);
  assert.match(snapshot, /## Notes[\s\S]*Keep this timestamped idea\./);
  assert.match(snapshot, /ytd-note-id:note-1/);
  assert.match(snapshot, /A Useful Video · 0:12/);
  assert.match(snapshot, /youtube\.com\/watch\?v=video1&t=12s/);
  assert.match(snapshot, /## Wordbook[\s\S]*reliable/);
  assert.match(snapshot, /ytd-v1-[a-f0-9]{32}/);
});

test("side panel and service worker expose the complete wordbook flow", () => {
  const html = read("sidepanel.html");
  const panel = read("sidepanel.js");
  const css = read("sidepanel.css");
  const background = read("background.js");
  const prompt = read("prompts/explain.md");

  assert.match(html, /data-tab="wordbook"/);
  assert.match(
    html,
    /id="learningDataToolbar"[\s\S]*id="settingsBtn"[\s\S]*id="exportMarkdownBtn"[\s\S]*id="backupLearningDataBtn"[\s\S]*id="importLearningDataBtn"[\s\S]*id="learningDataStatus"/,
  );
  assert.doesNotMatch(html, /id="exportWordbookBtn"|id="exportNotesBtn"|id="exportLearningSnapshotBtn"/);
  assert.match(html, /id="importLearningDataInput"/);
  assert.match(html, /id="dataSafetyNotice"[^>]*role="alert"/);
  assert.match(panel, /sourceSentence: segment\?\.text/);
  assert.match(panel, /action: "saveWordbookEntry"/);
  assert.match(panel, /youtube-digest-before-restore/);
  assert.match(panel, /downloadLearningDataBackupJson/);
  assert.match(panel, /learningDataToolbar/);
  assert.match(panel, /setLearningDataStatus/);
  assert.match(css, /\.learning-data-actions \.settings-btn[\s\S]*white-space: normal/);
  assert.match(css, /@media \(max-width: 380px\)/);
  assert.match(background, /NOTE_ENTRY_LIMIT = 100/);
  assert.match(background, /WORDBOOK_ENTRY_LIMIT = 500/);
  assert.equal(wordbook.NOTE_ENTRY_LIMIT, 100);
  assert.equal(wordbook.WORDBOOK_ENTRY_LIMIT, 500);
  assert.match(background, /getBytesInUse\(null\)/);
  assert.match(background, /handleImportLearningData/);
  assert.doesNotMatch(background, /entries\.splice\(WORDBOOK_ENTRY_LIMIT\)/);
  assert.doesNotMatch(background, /notes\.splice\(100\)/);
  assert.match(background, /responseFormat: \{ type: "json_object" \}/);
  assert.match(prompt, /"englishExplanation"/);
  assert.match(prompt, /"chineseExplanation"/);
  assert.match(prompt, /"assessment"/);
  assert.match(prompt, /"learningForm"/);
  assert.match(prompt, /"rawSourceSentence"/);
  assert.match(prompt, /"cleanSourceSentence"/);
  assert.match(prompt, /"sourceSentenceZh"/);
  assert.match(panel, /Suggested learning form · 建议学习表达/);
  assert.match(panel, /as_is: \{ en: "Natural", zh: "自然可学" \}/);
  assert.match(panel, /const assessmentLabel = getAssessmentLabel\(assessment\)/);
  assert.doesNotMatch(panel, /const showAssessment = assessment !== "as_is"/);
  assert.match(panel, /Raw subtitle · 原始字幕/);
  assert.match(prompt, /as_is, corrected, uncertain/);
});
