import { hsk30WordsLevel1, hsk30WordsLevel2, hsk30WordsLevel3 } from "@leonsilicon/hsk3.0";
import translate from "google-translate-api-x";
import { pinyin } from "pinyin-pro";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const outputPath = new URL("../src/data/hsk3-vocabulary.json", import.meta.url);
const cachePath = new URL("./hsk3-thai-cache.json", import.meta.url);
const source = [
  ...hsk30WordsLevel1.map((hanzi) => ({ hanzi, level: 1 })),
  ...hsk30WordsLevel2.map((hanzi) => ({ hanzi, level: 2 })),
  ...hsk30WordsLevel3.map((hanzi) => ({ hanzi, level: 3 })),
];

let cache = {};
try {
  cache = JSON.parse(await readFile(cachePath, "utf8"));
} catch {
  // The first run starts with an empty translation cache.
}

const uniqueWords = [...new Set(source.map(({ hanzi }) => hanzi))];
const missing = uniqueWords.filter((hanzi) => !cache[hanzi]);

for (let index = 0; index < missing.length; index += 40) {
  const batch = missing.slice(index, index + 40);
  let translated;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      translated = await translate(batch, { from: "zh-CN", to: "th", forceBatch: true });
      break;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1200));
    }
  }
  const results = Array.isArray(translated) ? translated : [translated];
  batch.forEach((hanzi, offset) => {
    cache[hanzi] = results[offset]?.text?.trim() || hanzi;
  });
  await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, "utf8");
  console.log(`Translated ${Math.min(index + batch.length, missing.length)} / ${missing.length}`);
}

const seen = new Map();
const words = source.map(({ hanzi, level }, sourceIndex) => {
  const occurrence = (seen.get(hanzi) ?? 0) + 1;
  seen.set(hanzi, occurrence);
  return {
    id: `hsk3-${level}-${String(sourceIndex + 1).padStart(4, "0")}${occurrence > 1 ? `-${occurrence}` : ""}`,
    hanzi,
    pinyin: pinyin(hanzi, { toneType: "symbol", type: "array" }).join(" "),
    thai: cache[hanzi],
    level,
  };
});

await mkdir(new URL("../src/data/", import.meta.url), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(words, null, 2)}\n`, "utf8");
console.log(`Wrote ${words.length} entries (${uniqueWords.length} unique words) to ${outputPath.pathname}`);
