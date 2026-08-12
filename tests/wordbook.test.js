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
    entryType: "word",
    pronunciation: "/ruːl/",
    englishExplanation: "To decide something is not possible.",
    chineseExplanation: "排除某种可能。",
    usageNote: "Often followed by a noun.",
    sourceSentence: "We cannot rule out that possibility yet.",
    sourceSentenceZh: "我们还不能排除这种可能。",
  });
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
  assert.equal(first.timestamp, "0:42");
  assert.equal(
    first.timestampedUrl,
    "https://www.youtube.com/watch?v=abc123&t=42s",
  );
});

test("Markdown export keeps one table and embeds a hidden stable ID", async () => {
  const entry = await wordbook.ensureStableRecordId(wordbook.createWordbookEntry({
    explanation: {
      selectedText: "cut | corners",
      entryType: "expression",
      pronunciation: "",
      englishExplanation: "To save effort in a way that reduces quality.",
      chineseExplanation: "为了省事而牺牲质量。",
      usageNote: "Often critical.",
      sourceSentence: "We should not cut | corners.",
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
  assert.match(markdown, /cut \\\| corners/);
  assert.match(markdown, /We should not cut \\\| corners\.<br>我们不应该偷工减料。/);
  assert.match(
    markdown,
    /\[Building Carefully · 1:15\]\(https:\/\/www\.youtube\.com\/watch\?v=abc123&t=75s\)/,
  );
});

test("side panel and service worker expose the complete wordbook flow", () => {
  const html = read("sidepanel.html");
  const panel = read("sidepanel.js");
  const background = read("background.js");
  const prompt = read("prompts/explain.md");

  assert.match(html, /data-tab="wordbook"/);
  assert.match(html, /id="exportWordbookBtn"/);
  assert.match(panel, /sourceSentence: segment\?\.text/);
  assert.match(panel, /action: "saveWordbookEntry"/);
  assert.match(background, /WORDBOOK_ENTRY_LIMIT = 500/);
  assert.match(background, /responseFormat: \{ type: "json_object" \}/);
  assert.match(prompt, /"englishExplanation"/);
  assert.match(prompt, /"chineseExplanation"/);
  assert.match(prompt, /"sourceSentenceZh"/);
});
