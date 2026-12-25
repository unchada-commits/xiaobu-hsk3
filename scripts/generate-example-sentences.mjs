import { pinyin } from "pinyin-pro";
import { readFile, writeFile } from "node:fs/promises";

const vocabularyPath = new URL("../src/data/hsk3-vocabulary.json", import.meta.url);
const sourcePath = new URL("./example-sentences.txt", import.meta.url);
const outputPath = new URL("../src/data/example-sentences.json", import.meta.url);

// ชื่อเฉพาะที่ใช้ในประโยคได้แม้ไม่อยู่ในคลังคำศัพท์
const properNames = new Set(["泰国", "曼谷", "上海", "李", "王", "小明", "小王", "老王", "小李"]);
// คำประสมในช่องวงเล็บของคลังคำ เช่น 第（第二）และตัวเลขที่เขียนติดกัน
const compounds = new Set(["第一", "第二", "第三", "第十", "十一", "十二", "科学家", "里头", "初一", "现代化", "积极性", "服务员", "志愿者", "极了", "第"]);
// คำที่พยางค์ท้ายออกเสียงเบา ซึ่ง pinyin-pro ให้เสียงเต็ม
const neutralTone = {
  朋友: "péngyou", 东西: "dōngxi", 学生: "xuésheng", 大学生: "dàxuéshēng", 小学生: "xiǎoxuéshēng", 中学生: "zhōngxuéshēng",
  先生: "xiānsheng", 医生: "yīshēng", 男生: "nánshēng", 女生: "nǚshēng", 衣服: "yīfu", 时候: "shíhou", 有时候: "yǒushíhou",
  认识: "rènshi", 知识: "zhīshi", 知道: "zhīdào", 喜欢: "xǐhuan", 休息: "xiūxi", 告诉: "gàosu", 觉得: "juéde", 记得: "jìde",
  明白: "míngbai", 名字: "míngzi", 漂亮: "piàoliang", 便宜: "piányi", 意思: "yìsi", 有意思: "yǒuyìsi", 不好意思: "bùhǎoyìsi",
  关系: "guānxi", 没关系: "méiguānxi", 多少: "duōshao", 什么: "shénme", 怎么: "zěnme", 这么: "zhème", 那么: "nàme", 多么: "duōme",
  为什么: "wèishénme", 干什么: "gànshénme", 没什么: "méishénme", 什么样: "shénmeyàng", 怎么样: "zěnmeyàng", 怎么办: "zěnmebàn",
  客气: "kèqi", 不客气: "búkèqi", 小姐: "xiǎojiě", 晚上: "wǎnshang", 早上: "zǎoshang", 身上: "shēnshang", 地上: "dìshang",
  车上: "chēshang", 路上: "lùshang", 楼上: "lóushàng", 网上: "wǎngshàng", 天上: "tiānshàng", 家里: "jiālǐ", 哪里: "nǎlǐ",
  那里: "nàlǐ", 这里: "zhèlǐ", 夜里: "yèli", 里头: "lǐtou", 头发: "tóufa", 太阳: "tàiyáng", 太太: "tàitai", 月亮: "yuèliang",
  眼睛: "yǎnjing", 爱人: "àiren", 商量: "shāngliang", 凉快: "liángkuai", 清楚: "qīngchu", 舒服: "shūfu", 事情: "shìqing",
  故事: "gùshi", 答应: "dāying", 打算: "dǎsuàn", 态度: "tàidu", 味道: "wèidào", 热闹: "rènao", 麻烦: "máfan", 功夫: "gōngfu",
  工夫: "gōngfu", 姑娘: "gūniang", 困难: "kùnnan", 暖和: "nuǎnhuo", 大夫: "dàifu", 打听: "dǎting", 本事: "běnshi",
  行李: "xíngli", 结实: "jiēshi", 亲自: "qīnzì", 力量: "lìliang", 毛病: "máobìng", 石头: "shítou", 木头: "mùtou",
  老太太: "lǎotàitai", 消息: "xiāoxi", 看起来: "kànqǐlái", 看上去: "kànshàngqù", 部分: "bùfen", 大部分: "dàbùfen", 一部分: "yíbùfen",
  得到: "dédào", 有的: "yǒude", 有的是: "yǒudeshì", 别的: "biéde", 真的: "zhēnde", 的话: "dehuà", 懂得: "dǒngde", 认得: "rènde", 显得: "xiǎnde",
  中医: "zhōngyī", 中华民族: "Zhōnghuá mínzú", 地方: "dìfang", 对不起: "duìbuqǐ", 是不是: "shì bu shì", 能不能: "néng bu néng", 小朋友: "xiǎopéngyou", 老朋友: "lǎopéngyou",
  男朋友: "nánpéngyou", 女朋友: "nǚpéngyou", 交朋友: "jiāopéngyou", 星星: "xīngxing", 谁: "shéi", 个: "ge", 小李: "Xiǎo Lǐ", 小王: "Xiǎo Wáng", 老王: "Lǎo Wáng",
  主意: "zhǔyi", 日子: "rìzi", 价钱: "jiàqian", 干吗: "gànmá",
};

const vocabulary = JSON.parse(await readFile(vocabularyPath, "utf8"));
const displayed = (hanzi) => hanzi.split("|")[0];
const levelByWord = new Map();
for (const { hanzi, level } of vocabulary) {
  for (const form of hanzi.split("|")) {
    const key = form.replace(/（.*?）|[…\d]/gu, "");
    if (!levelByWord.has(key)) levelByWord.set(key, level);
  }
}

const punctuationPinyin = { "，": ",", "。": ".", "？": "?", "！": "!", "、": ",", "：": ":", "；": ";", "“": "“", "”": "”" };
const capitalised = new Set([...properNames, "中国", "北京", "汉语", "中文", "英语", "英文", "长城", "联合国", "汉字", "春节"]);

const measured = new Set(["这", "那", "哪", "几", "每", "一", "两", "三", "十"]);
const experienced = new Set(["去", "来", "看", "吃", "住", "想", "见", "旅行", "经历", "学", "做", "找"]);

// คำพยางค์เดียวที่เสียงอ่านขึ้นกับคำข้างเคียง
function contextualPinyin(word, previous, next) {
  if (word === "得") return next === "了" ? "dé" : "de";
  if (word === "了") return previous === "不" ? "liǎo" : "le";
  if (word === "着") return "zhe";
  if (word === "种" && measured.has(previous)) return "zhǒng";
  if (word === "只") return measured.has(previous) && next !== "是" ? "zhī" : "zhǐ";
  if (word === "过" && experienced.has(previous)) return "guo";
  return undefined;
}

function tokenPinyin(word, syllables, override, previous, next) {
  let text = override ?? contextualPinyin(word, previous, next) ?? neutralTone[word];
  if (!text) {
    const isErhua = word.length > 1 && word.endsWith("儿") && !["女儿", "儿"].includes(word);
    const parts = isErhua ? syllables.slice(0, -1) : syllables;
    // ใส่ ' หน้าพยางค์ที่ขึ้นต้นด้วยสระเพื่อไม่ให้อ่านรวมกับพยางค์ก่อนหน้า
    text = parts.map((part, index) => (index > 0 && /^[aoeāáǎàōóǒòēéěè]/u.test(part) ? `'${part}` : part)).join("") + (isErhua ? "r" : "");
    if (word.endsWith("子") && !["电子", "男子", "女子"].includes(word)) text = text.replace(/zǐ$/u, "zi");
  }
  return capitalised.has(word) ? text[0].toUpperCase() + text.slice(1) : text;
}

const errors = [];
const sentences = (await readFile(sourcePath, "utf8")).split("\n").filter((line) => line && !line.startsWith("#")).map((line) => {
  const [chinese, thai, extra = ""] = line.split("|");
  const overrides = [...chinese.matchAll(/(\p{Script=Han}+)\[(.+?)\]/gu)];
  const plain = chinese.replace(/\[.+?\]/gu, "");
  const hanzi = plain.replace(/\s/gu, "");
  const tokens = plain.split(/\s+|(?<=[，。？！、：；“”])|(?=[，。？！、：；“”])/u).filter(Boolean);
  const syllables = pinyin(hanzi, { toneType: "symbol", type: "array" });
  let position = 0;
  let overrideIndex = 0;
  let level = 1;
  let pinyinText = "";
  const words = [];
  for (const [index, token] of tokens.entries()) {
    const start = position;
    position += token.length;
    if (punctuationPinyin[token]) {
      if (token === "“") pinyinText += " “";
      else pinyinText += punctuationPinyin[token];
      continue;
    }
    const override = overrides[overrideIndex]?.[1] === token ? overrides[overrideIndex++][2] : undefined;
    if (!properNames.has(token) && !compounds.has(token)) {
      if (!levelByWord.has(token)) errors.push(`นอกคลังคำ: ${token} — ${hanzi}`);
      level = Math.max(level, levelByWord.get(token) ?? 3);
    }
    words.push(token);
    const isAttached = !pinyinText || pinyinText.endsWith("“") || token === "们";
    pinyinText += `${isAttached ? "" : " "}${tokenPinyin(token, syllables.slice(start, position), override, tokens[index - 1], tokens[index + 1])}`;
  }
  if (!thai || overrideIndex !== overrides.length) errors.push(`รูปแบบผิด: ${line}`);
  return { hanzi, pinyin: pinyinText.trim(), thai, level, words: new Set([...words, ...extra.split(" ").filter(Boolean)]) };
});

const used = [];
const byWordId = {};
const missing = { 1: [], 2: [], 3: [] };
const seen = new Map();
for (const { id, hanzi, level } of vocabulary) {
  const occurrence = seen.get(hanzi) ?? 0;
  seen.set(hanzi, occurrence + 1);
  const word = displayed(hanzi);
  const key = word.replace(/\d/gu, "");
  const matches = sentences.filter((sentence) => sentence.level <= level && (sentence.words.has(word) || sentence.words.has(key)));
  const chosen = sentences.find((candidate) => candidate.words.has(id));
  if (chosen && chosen.level > level) errors.push(`ประโยคยากกว่าระดับของ ${id}: ${chosen.hanzi}`);
  const sentence = chosen ?? matches[occurrence] ?? matches[0];
  if (!sentence) {
    missing[level].push(word);
    continue;
  }
  if (!used.includes(sentence)) used.push(sentence);
  byWordId[id] = used.indexOf(sentence);
}

const knownIds = new Set(vocabulary.map(({ id }) => id));
for (const { words, hanzi } of sentences) {
  for (const word of words) if (word.startsWith("hsk3-") && !knownIds.has(word)) errors.push(`ไม่พบรหัสคำ ${word}: ${hanzi}`);
}
for (const level of [1, 2, 3]) if (missing[level].length) errors.push(`ระดับ ${level} ยังไม่มีประโยค ${missing[level].length} คำ: ${missing[level].join(" ")}`);
if (errors.length) throw new Error(errors.join("\n"));

const output = { sentences: used.map(({ hanzi, pinyin: reading, thai }) => ({ hanzi, pinyin: reading, thai })), byWordId };
await writeFile(outputPath, `${JSON.stringify(output, null, 1)}\n`, "utf8");
console.log(`Wrote ${used.length} sentences for ${Object.keys(byWordId).length} entries`);
