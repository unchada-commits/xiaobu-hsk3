export type Word = {
  id: string;
  hanzi: string;
  pinyin: string;
  thai: string;
  type: string;
  example: string;
  examplePinyin: string;
  exampleThai: string;
};

export type Lesson = {
  id: number;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  words: Word[];
  grammar: { title: string; formula: string; explanation: string };
  dialogue: { speaker: string; hanzi: string; pinyin: string; thai: string }[];
};

const rawLessons = [
  ["ทักทายและแนะนำตัว", "เริ่มต้นบทสนทนาแรก", "你好|nǐ hǎo|สวัสดี,谢谢|xièxie|ขอบคุณ,再见|zàijiàn|ลาก่อน,叫|jiào|ชื่อว่า,名字|míngzi|ชื่อ"],
  ["ตัวเลขและหน่วย", "นับเลขและบอกจำนวน", "零|líng|ศูนย์,一|yī|หนึ่ง,二|èr|สอง,两|liǎng|สอง (ใช้บอกจำนวน),三|sān|สาม,四|sì|สี่,五|wǔ|ห้า,六|liù|หก,七|qī|เจ็ด,八|bā|แปด,九|jiǔ|เก้า,十|shí|สิบ,百|bǎi|ร้อย,千|qiān|พัน,几|jǐ|กี่,多少|duōshao|เท่าไร,个|gè|ลักษณนามทั่วไป"],
  ["ตัวฉันและครอบครัว", "แนะนำคนใกล้ตัว", "我|wǒ|ฉัน,你|nǐ|คุณ,爸爸|bàba|พ่อ,妈妈|māma|แม่,家|jiā|บ้าน/ครอบครัว"],
  ["วันและเวลา", "นัดหมายให้ตรงเวลา", "今天|jīntiān|วันนี้,明天|míngtiān|พรุ่งนี้,星期|xīngqī|สัปดาห์,点|diǎn|นาฬิกา,现在|xiànzài|ตอนนี้"],
  ["อาหารและเครื่องดื่ม", "สั่งเมนูโปรด", "吃|chī|กิน,喝|hē|ดื่ม,米饭|mǐfàn|ข้าวสวย,水|shuǐ|น้ำ,茶|chá|ชา"],
  ["สถานที่รอบตัว", "ถามทางและบอกตำแหน่ง", "学校|xuéxiào|โรงเรียน,医院|yīyuàn|โรงพยาบาล,商店|shāngdiàn|ร้านค้า,家|jiā|บ้าน,哪儿|nǎr|ที่ไหน"],
  ["ชีวิตในโรงเรียน", "เรียนรู้ในห้องเรียน", "学生|xuésheng|นักเรียน,老师|lǎoshī|ครู,书|shū|หนังสือ,学习|xuéxí|เรียน,汉语|Hànyǔ|ภาษาจีน"],
  ["งานและอาชีพ", "พูดคุยเรื่องการทำงาน", "工作|gōngzuò|ทำงาน,医生|yīshēng|หมอ,老师|lǎoshī|ครู,公司|gōngsī|บริษัท,同事|tóngshì|เพื่อนร่วมงาน"],
  ["การเดินทาง", "ไปยังจุดหมาย", "去|qù|ไป,来|lái|มา,出租车|chūzūchē|แท็กซี่,飞机|fēijī|เครื่องบิน,坐|zuò|โดยสาร"],
  ["ซื้อของ", "ถามราคาอย่างมั่นใจ", "买|mǎi|ซื้อ,钱|qián|เงิน,多少|duōshao|เท่าไร,块|kuài|หยวน,东西|dōngxi|สิ่งของ"],
  ["อากาศและฤดูกาล", "คุยเรื่องดินฟ้าอากาศ", "天气|tiānqì|อากาศ,热|rè|ร้อน,冷|lěng|หนาว,下雨|xiàyǔ|ฝนตก,怎么样|zěnmeyàng|เป็นอย่างไร"],
  ["ร่างกายและสุขภาพ", "บอกอาการเบื้องต้น", "身体|shēntǐ|ร่างกาย,生病|shēngbìng|ป่วย,医生|yīshēng|หมอ,眼睛|yǎnjing|ตา,休息|xiūxi|พักผ่อน"],
  ["กิจวัตรประจำวัน", "เล่าเรื่องแต่ละวัน", "起床|qǐchuáng|ตื่นนอน,睡觉|shuìjiào|นอน,回|huí|กลับ,看|kàn|ดู/อ่าน,时候|shíhou|เวลา"],
  ["งานอดิเรก", "สิ่งที่ชอบทำ", "喜欢|xǐhuan|ชอบ,看书|kànshū|อ่านหนังสือ,电影|diànyǐng|ภาพยนตร์,音乐|yīnyuè|ดนตรี,游泳|yóuyǒng|ว่ายน้ำ"],
  ["สีและเสื้อผ้า", "บรรยายสิ่งที่สวมใส่", "衣服|yīfu|เสื้อผ้า,红|hóng|สีแดง,白|bái|สีขาว,漂亮|piàoliang|สวย,件|jiàn|ตัว (เสื้อผ้า)"],
  ["สัตว์และธรรมชาติ", "รู้จักโลกรอบตัว", "猫|māo|แมว,狗|gǒu|สุนัข,鸟|niǎo|นก,山|shān|ภูเขา,水|shuǐ|น้ำ"],
  ["ความรู้สึก", "บอกอารมณ์ของเรา", "高兴|gāoxìng|ดีใจ,爱|ài|รัก,想|xiǎng|คิดถึง/อยาก,累|lèi|เหนื่อย,对不起|duìbuqǐ|ขอโทษ"],
  ["เทคโนโลยีและสื่อสาร", "ติดต่อกันง่าย ๆ", "电脑|diànnǎo|คอมพิวเตอร์,电视|diànshì|โทรทัศน์,电话|diànhuà|โทรศัพท์,打电话|dǎ diànhuà|โทรศัพท์,喂|wèi|ฮัลโหล"],
  ["ทบทวนบทสนทนา", "รวมสถานการณ์ใกล้ตัว", "请|qǐng|เชิญ/กรุณา,没关系|méiguānxi|ไม่เป็นไร,认识|rènshi|รู้จัก,朋友|péngyou|เพื่อน,帮助|bāngzhù|ช่วยเหลือ"],
  ["พร้อมสอบ HSK 1", "สรุปคำสำคัญก่อนสอบ", "会|huì|สามารถ,能|néng|สามารถ,可以|kěyǐ|อนุญาต/สามารถ,已经|yǐjīng|แล้ว,一起|yìqǐ|ด้วยกัน"],
] as const;

const icons = ["👋", "✦", "⌂", "◷", "🥢", "⌖", "✎", "▣", "➜", "🛍", "☀", "♡", "☕", "♫", "◈", "♧", "☺", "◉", "✦", "旗"];
const colors = ["coral", "gold", "blue", "violet", "green"];

export const lessons: Lesson[] = rawLessons.map(([title, subtitle, raw], lessonIndex) => {
  const words: Word[] = raw.split(",").map((entry, wordIndex) => {
    const [hanzi, pinyin, thai] = entry.split("|");
    return {
      id: `${lessonIndex + 1}-${wordIndex + 1}`,
      hanzi,
      pinyin,
      thai,
      type: wordIndex % 2 ? "คำนาม" : "คำศัพท์สำคัญ",
      example: wordIndex === 0 ? `${hanzi}！` : `我${hanzi}。`,
      examplePinyin: wordIndex === 0 ? `${pinyin}!` : `wǒ ${pinyin}.`,
      exampleThai: wordIndex === 0 ? `${thai}!` : `ฉัน...${thai}`,
    };
  });
  return {
    id: lessonIndex + 1,
    title,
    subtitle,
    icon: icons[lessonIndex],
    color: colors[lessonIndex % colors.length],
    words,
    grammar: lessonIndex === 0
      ? { title: "ประโยค 是", formula: "主语 + 是 + 名词", explanation: "ใช้ 是 (shì) เชื่อมประธานกับคำนาม เพื่อบอกว่าใครหรือสิ่งใดเป็นอะไร" }
      : { title: "การเรียงประโยคพื้นฐาน", formula: "ประธาน + กริยา + กรรม", explanation: "ภาษาจีนเรียงส่วนหลักคล้ายภาษาไทย วางประธานก่อนการกระทำและสิ่งที่ถูกกระทำ" },
    dialogue: [
      { speaker: "A", hanzi: lessonIndex === 0 ? "你好！你叫什么名字？" : `你${words[0].hanzi}吗？`, pinyin: lessonIndex === 0 ? "nǐ hǎo! nǐ jiào shénme míngzi?" : `nǐ ${words[0].pinyin} ma?`, thai: lessonIndex === 0 ? "สวัสดี! คุณชื่ออะไร?" : `คุณ...${words[0].thai}ไหม?` },
      { speaker: "B", hanzi: lessonIndex === 0 ? "我叫小明。很高兴认识你。" : `我${words[0].hanzi}。`, pinyin: lessonIndex === 0 ? "wǒ jiào Xiǎomíng. hěn gāoxìng rènshi nǐ." : `wǒ ${words[0].pinyin}.`, thai: lessonIndex === 0 ? "ฉันชื่อเสี่ยวหมิง ยินดีที่ได้รู้จัก" : `ฉัน...${words[0].thai}` },
    ],
  };
});

export const allWords = lessons.flatMap((lesson) => lesson.words);
