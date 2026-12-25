import data from "../src/data/hsk3-vocabulary.json" with { type: "json" };
import examples from "../src/data/example-sentences.json" with { type: "json" };

const levelCounts = data.reduce((counts, word) => {
  counts[word.level] = (counts[word.level] ?? 0) + 1;
  return counts;
}, {});
const uniqueIds = new Set(data.map((word) => word.id));
const emptyEntries = data.filter((word) => !word.id || !word.hanzi || !word.pinyin || !word.thai || ![1, 2, 3].includes(word.level));
// ทุกคำต้องมีประโยคตัวอย่างที่ยาวกว่าตัวคำ และมีคำนั้นอยู่ในประโยค
const wordsWithoutExample = data.filter((word) => {
  const example = examples.sentences[examples.byWordId[word.id]];
  const hanzi = word.hanzi.split("|")[0].replace(/（.*?）|[…\d]/gu, "");
  return !example?.pinyin || !example.thai || example.hanzi.length <= hanzi.length || !example.hanzi.includes(hanzi);
});
const summary = {
  total: data.length,
  uniqueHanzi: new Set(data.map((word) => word.hanzi)).size,
  uniqueIds: uniqueIds.size,
  level1: levelCounts[1],
  level2: levelCounts[2],
  level3: levelCounts[3],
  emptyEntries: emptyEntries.length,
  wordsWithoutExample: wordsWithoutExample.length,
};

console.log(summary);

if (
  data.length !== 2245
  || uniqueIds.size !== 2245
  || levelCounts[1] !== 500
  || levelCounts[2] !== 772
  || levelCounts[3] !== 973
  || emptyEntries.length > 0
  || wordsWithoutExample.length > 0
) {
  throw new Error("HSK 3.0 vocabulary validation failed");
}
