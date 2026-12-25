"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Clock3,
  Flame, GraduationCap, Headphones, Home, LibraryBig, Medal, Menu, RotateCcw,
  Search, Sparkles, Star, Trophy, Volume2, X,
} from "lucide-react";
import { allWords, lessons, type GrammarPoint, type Lesson } from "@/data/content";
import {
  defaultProgress, getStreak, getStudyMinutes, isDue, loadProgress, recordAnswer, recordStudyTime,
  reviewWord, saveProgress, type Progress,
} from "@/lib/progress";
import { useStudyTimer } from "@/lib/use-study-timer";

type View = "home" | "lessons" | "lesson" | "flashcards" | "quiz" | "listening" | "progress";
type QuizMode = "chinese-to-thai" | "thai-to-chinese" | "listening";
type UpdateProgress = (change: (current: Progress) => Progress) => void;

const COURSE_NAME = "HSK 3.0";
let activeUtterance: SpeechSynthesisUtterance | null = null;
let speechTimer: ReturnType<typeof setTimeout> | null = null;
let activeAudio: HTMLAudioElement | null = null;

const soundKey = (pinyin: string) => pinyin.toLowerCase().replace(/[\s'’]/g, "");

function speak(text: string, onUnavailable?: () => void) {
  if (typeof window === "undefined") return;

  const playSystemVoice = () => {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      onUnavailable?.();
      return;
    }
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    const chineseVoice = synth.getVoices().find((voice) => /^zh[-_](CN|Hans)/i.test(voice.lang))
      ?? synth.getVoices().find((voice) => /^zh/i.test(voice.lang));
    utterance.lang = chineseVoice?.lang || "zh-CN";
    utterance.voice = chineseVoice ?? null;
    utterance.rate = 0.78;
    utterance.volume = 1;
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
    };
    utterance.onerror = (event) => {
      if (activeUtterance === utterance) activeUtterance = null;
      if (event.error !== "canceled" && event.error !== "interrupted") onUnavailable?.();
    };
    activeUtterance = utterance;
    synth.resume();
    synth.speak(utterance);
  };

  const playAudioFallback = () => {
    activeAudio?.pause();
    const audio = new Audio(`/api/speech?text=${encodeURIComponent(text)}`);
    audio.preload = "auto";
    audio.volume = 1;
    activeAudio = audio;
    audio.onended = () => {
      if (activeAudio === audio) activeAudio = null;
    };
    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      playSystemVoice();
    };
    void audio.play().catch(() => {
      // Ignore clips that were replaced by a newer one or already handled by onerror.
      if (activeAudio !== audio) return;
      activeAudio = null;
      playSystemVoice();
    });
  };

  if (speechTimer) clearTimeout(speechTimer);
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const useAudioFile = /Android|SamsungBrowser/i.test(navigator.userAgent)
    || !voices.some((voice) => /^zh/i.test(voice.lang));
  if (useAudioFile) {
    window.speechSynthesis?.cancel();
    playAudioFallback();
    return;
  }

  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
    playAudioFallback();
  } else if (synth.speaking || synth.pending || synth.paused) {
    synth.cancel();
    speechTimer = setTimeout(() => {
      speechTimer = null;
      playSystemVoice();
    }, 120);
  } else {
    playSystemVoice();
  }
}

export default function App() {
  const [view, setView] = useState<View>("home");
  const [selectedLesson, setSelectedLesson] = useState(lessons[0]);
  const [progress, setProgress] = useState<Progress>(defaultProgress);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (window.speechSynthesis) window.speechSynthesis.getVoices();
    const refresh = () => setProgress(loadProgress());
    const stored = loadProgress();
    setProgress(stored);
    if (stored !== defaultProgress) saveProgress(stored);
    // Coming back to the tab may mean a new day, or progress made in another tab.
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const updateProgress = useCallback<UpdateProgress>((change) => {
    const next = change(loadProgress());
    saveProgress(next);
    setProgress(next);
  }, []);

  const addStudyTime = useCallback((ms: number) => updateProgress((current) => recordStudyTime(current, ms)), [updateProgress]);
  useStudyTimer(view === "lesson" || view === "flashcards" || view === "quiz" || view === "listening", addStudyTime);

  const navigate = (next: View) => { setView(next); setMenuOpen(false); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const openLesson = (lesson: Lesson) => { setSelectedLesson(lesson); navigate("lesson"); };

  return (
    <div className="app-shell">
      <Header view={view} progress={progress} navigate={navigate} menuOpen={menuOpen} setMenuOpen={setMenuOpen} />
      <main>
        {view === "home" && <Dashboard progress={progress} openLesson={openLesson} navigate={navigate} />}
        {view === "lessons" && <LessonsPage progress={progress} openLesson={openLesson} />}
        {view === "lesson" && <LessonPlayer lesson={selectedLesson} progress={progress} updateProgress={updateProgress} navigate={navigate} />}
        {view === "flashcards" && <Flashcards progress={progress} updateProgress={updateProgress} />}
        {view === "quiz" && <Quiz key="quiz" progress={progress} updateProgress={updateProgress} navigate={navigate} />}
        {view === "listening" && <Quiz key="listening" initialMode="listening" progress={progress} updateProgress={updateProgress} navigate={navigate} />}
        {view === "progress" && <ProgressPage progress={progress} />}
      </main>
      <MobileNav view={view} navigate={navigate} />
    </div>
  );
}

function Header({ view, progress, navigate, menuOpen, setMenuOpen }: { view: View; progress: Progress; navigate: (v: View) => void; menuOpen: boolean; setMenuOpen: (v: boolean) => void }) {
  const nav = [["home", "หน้าหลัก"], ["lessons", "บทเรียน"], ["flashcards", "ทบทวน"], ["quiz", "แบบฝึกหัด"], ["progress", "ความคืบหน้า"]] as const;
  return <header className="topbar">
    <button className="brand" onClick={() => navigate("home")}><span className="brand-mark">小步</span><span><b>เสี่ยวปู้</b><small>ภาษาจีนทีละก้าว</small></span></button>
    <nav className={menuOpen ? "desktop-nav open" : "desktop-nav"}>
      {nav.map(([id, label]) => <button key={id} className={view === id || (view === "lesson" && id === "lessons") || (view === "listening" && id === "quiz") ? "active" : ""} onClick={() => navigate(id)}>{label}</button>)}
    </nav>
    <div className="header-actions"><button className="streak-pill"><Flame size={17} fill="currentColor"/> {getStreak(progress)} วัน</button><button aria-label="เปิดเมนู" className="menu-button" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button></div>
  </header>;
}

function Dashboard({ progress, openLesson, navigate }: { progress: Progress; openLesson: (l: Lesson) => void; navigate: (v: View) => void }) {
  const completedCount = new Set(progress.completedLessons.filter((id) => lessons.some((lesson) => lesson.id === id))).size;
  const masteredCount = new Set(progress.mastered.filter((id) => allWords.some((word) => word.id === id))).size;
  const dueCount = allWords.filter((word) => isDue(progress, word.id)).length;
  const nextLesson = lessons.find((lesson) => !progress.completedLessons.includes(lesson.id)) ?? lessons.at(-1)!;
  const percent = Math.round((completedCount / lessons.length) * 100);
  return <>
    <section className="hero section-wrap">
      <div className="hero-copy"><span className="eyebrow"><Sparkles size={15}/> พร้อมเรียนต่อแล้ว</span><h1>สวัสดีตอนเช้า<br/><em>你好！</em></h1><p>ทุกก้าวเล็ก ๆ พาคุณเข้าใกล้ภาษาจีนมากขึ้น<br/>วันนี้มาเรียนกันต่ออีกนิดนะ</p><button className="primary-button" onClick={() => openLesson(nextLesson)}>เรียนต่อ บทที่ {nextLesson.id} <ArrowRight size={18}/></button></div>
      <div className="hero-art" aria-hidden="true"><span className="sun"></span><span className="cloud c1"></span><span className="cloud c2"></span><div className="mountain m1"></div><div className="mountain m2"></div><div className="pagoda">学</div><span className="bird">⌁</span></div>
    </section>

    <section className="stats-strip section-wrap">
      <div><span className="stat-icon coral"><Flame/></span><p><strong>{getStreak(progress)}</strong> วัน</p><small>เรียนต่อเนื่อง</small></div>
      <div><span className="stat-icon blue"><BookOpen/></span><p><strong>{masteredCount}</strong> คำ</p><small>จำได้แล้ว</small></div>
      <div><span className="stat-icon gold"><Star/></span><p><strong>{progress.xp}</strong> XP</p><small>คะแนนสะสม</small></div>
      <div className="course-stat"><div className="ring" style={{ "--progress": `${percent * 3.6}deg` } as React.CSSProperties}><span>{percent}%</span></div><p><b>{COURSE_NAME}</b><small>ความคืบหน้ารวม</small></p></div>
    </section>

    <section className="section-wrap content-section">
      <div className="section-heading"><div><span className="kicker">เรียนทีละเรื่อง</span><h2>บทเรียนของคุณ</h2></div><button className="text-button" onClick={() => navigate("lessons")}>ดูทั้งหมด <ChevronRight size={17}/></button></div>
      <div className="lesson-grid">{lessons.slice(0, 4).map((l) => <LessonCard key={l.id} lesson={l} done={progress.completedLessons.includes(l.id)} locked={false} onClick={() => openLesson(l)} />)}</div>
    </section>

    <section className="practice-band"><div className="section-wrap practice-inner"><div><span className="kicker light">ฝึกให้แม่นยำ</span><h2>พร้อมทบทวน<br/>คำศัพท์วันนี้หรือยัง?</h2><p>{dueCount > 0 ? <>มีคำที่ถึงเวลาทบทวน <b>{dueCount.toLocaleString("th-TH")}</b> คำ</> : "ยังไม่มีคำที่ถึงเวลาทบทวน ฝึกแฟลชการ์ดเพื่อจำคำใหม่ได้เลย"}</p><button className="light-button" onClick={() => navigate("flashcards")}><RotateCcw size={18}/> เริ่มทบทวน</button></div><div className="cards-art"><span>你</span><span>好</span><span>学</span></div></div></section>

    <section className="section-wrap tools-section"><div className="section-heading"><div><span className="kicker">ฝึกครบทุกทักษะ</span><h2>เครื่องมือฝึกฝน</h2></div></div><div className="tool-grid">
      <button onClick={() => navigate("flashcards")}><span className="tool-icon coral"><LibraryBig/></span><b>แฟลชการ์ด</b><small>จำศัพท์แบบเห็นผล</small><ChevronRight/></button>
      <button onClick={() => navigate("listening")}><span className="tool-icon gold"><Headphones/></span><b>ฝึกฟัง</b><small>ฟังแล้วเลือกคำตอบ</small><ChevronRight/></button>
      <button onClick={() => navigate("quiz")}><span className="tool-icon blue"><GraduationCap/></span><b>แบบทดสอบ</b><small>เช็กความเข้าใจ</small><ChevronRight/></button>
      <button onClick={() => navigate("progress")}><span className="tool-icon green"><BarChart3/></span><b>สถิติของฉัน</b><small>ดูพัฒนาการทั้งหมด</small><ChevronRight/></button>
    </div></section>
  </>;
}

function LessonsPage({ progress, openLesson }: { progress: Progress; openLesson: (l: Lesson) => void }) {
  const [query, setQuery] = useState("");
  const filtered = lessons.filter(l => l.title.includes(query) || l.subtitle.includes(query));
  return <section className="section-wrap page-section"><div className="page-title"><span className="kicker">หลักสูตร {COURSE_NAME} ระดับ 1–3</span><h1>เรียนรู้ทีละก้าว</h1><p>{lessons.length} บทเรียน · คำศัพท์สะสม {allWords.length.toLocaleString("th-TH")} รายการ · แกรมม่าและบทสนทนา</p></div><label className="search-box"><Search size={20}/><input placeholder="ค้นหาบทเรียน..." value={query} onChange={e => setQuery(e.target.value)}/></label><div className="lesson-grid full">{filtered.map((l) => <LessonCard key={l.id} lesson={l} done={progress.completedLessons.includes(l.id)} locked={false} onClick={() => openLesson(l)}/>)}</div></section>;
}

function LessonCard({ lesson, done, locked, onClick }: { lesson: Lesson; done: boolean; locked: boolean; onClick: () => void }) {
  return <button className={`lesson-card ${lesson.color}`} onClick={onClick} disabled={locked}><span className="lesson-number">{String(lesson.id).padStart(2, "0")}</span><span className="lesson-symbol">{lesson.icon}</span><span className="lesson-info"><b>{lesson.title}</b><small>{lesson.subtitle}</small><em>{lesson.words.length} คำ · แกรมม่า · บทสนทนา</em></span><span className="lesson-arrow">{done ? <Check/> : <ArrowRight/>}</span></button>;
}

function LessonPlayer({ lesson, progress, updateProgress, navigate }: { lesson: Lesson; progress: Progress; updateProgress: UpdateProgress; navigate: (v: View) => void }) {
  const [tab, setTab] = useState<"vocab" | "grammar" | "dialogue">("vocab");
  const [visibleWords, setVisibleWords] = useState(30);
  useEffect(() => {
    setTab("vocab");
    setVisibleWords(30);
  }, [lesson.id]);
  const complete = () => {
    updateProgress((current) => current.completedLessons.includes(lesson.id)
      ? current
      : recordAnswer({ ...current, completedLessons: [...current.completedLessons, lesson.id], xp: current.xp + 50 }));
    navigate("lessons");
  };
  return <section className="section-wrap page-section lesson-player"><button className="back-button" onClick={() => navigate("lessons")}><ArrowLeft size={18}/> บทเรียนทั้งหมด</button><div className="lesson-header"><span className={`big-symbol ${lesson.color}`}>{lesson.icon}</span><div><span>บทที่ {lesson.id}</span><h1>{lesson.title}</h1><p>{lesson.subtitle}</p></div></div><div className="tabs"><button className={tab === "vocab" ? "active" : ""} onClick={() => setTab("vocab")}>คำศัพท์</button><button className={tab === "grammar" ? "active" : ""} onClick={() => setTab("grammar")}>แกรมม่า</button><button className={tab === "dialogue" ? "active" : ""} onClick={() => setTab("dialogue")}>บทสนทนา</button></div>
  {tab === "vocab" && <><div className="vocab-list">{lesson.words.slice(0, visibleWords).map((w, i) => <article key={w.id} className="vocab-row"><span className="word-index">{i + 1}</span><div className="hanzi">{w.hanzi}</div><div className="word-main"><b>{w.pinyin}</b><span>{w.thai}</span><small>{w.type}</small></div><div className="example"><b>{w.example}</b><span>{w.examplePinyin}</span><small>{w.exampleThai}</small></div><button className="sound-button" onClick={() => speak(w.hanzi)} aria-label={`ฟังเสียง ${w.hanzi}`}><Volume2/></button></article>)}</div>{visibleWords < lesson.words.length && <button className="load-more-button" onClick={() => setVisibleWords((count) => Math.min(count + 30, lesson.words.length))}>แสดงคำศัพท์เพิ่ม ({lesson.words.length - visibleWords} คำ)</button>}</>}
  {tab === "grammar" && [lesson.grammar, ...lesson.reviewGrammar].map((grammar) => <GrammarPanel key={grammar.title} grammar={grammar} lessonId={lesson.id} onAnswer={() => updateProgress((current) => recordAnswer(current))} />)}
  {tab === "dialogue" && <div className="dialogue-card"><div className="dialogue-head"><h2>บทสนทนาสั้น</h2><button onClick={() => speak(lesson.dialogue.map(d => d.hanzi).join(" "))}><Volume2/> ฟังทั้งหมด</button></div>{lesson.dialogue.map((d, i) => <div className="dialogue-line" key={i}><span>{d.speaker}</span><button onClick={() => speak(d.hanzi)}><Volume2/></button><div><b>{d.hanzi}</b><em>{d.pinyin}</em><small>{d.thai}</small></div></div>)}</div>}
  <button className="complete-button" onClick={complete}><Check/> {progress.completedLessons.includes(lesson.id) ? "เรียนบทนี้แล้ว" : "เรียนจบบทนี้ +50 XP"}</button></section>;
}

function GrammarPanel({ grammar, lessonId, onAnswer }: { grammar: GrammarPoint; lessonId: number; onAnswer: () => void }) {
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selectedAnswer === grammar.exercise.answer;

  const chooseAnswer = (choice: string) => {
    if (checked) return;
    setSelectedAnswer(choice);
  };

  return <div className="grammar-section">
    <article className="grammar-card">
      <div className="grammar-heading"><div><span className="kicker">แกรมม่าประจำบทที่ {lessonId}</span><h2>{grammar.title}</h2></div><span className="grammar-badge">文法</span></div>
      <div className="formula"><small>โครงสร้างประโยค</small><strong>{grammar.formula}</strong></div>
      <p className="grammar-explanation">{grammar.explanation}</p>

      <section className="grammar-block"><h3><span>1</span> วิธีใช้</h3><ul className="grammar-usage">{grammar.usage.map((item) => <li key={item}>{item}</li>)}</ul></section>

      <section className="grammar-block"><h3><span>2</span> ตัวอย่างประโยค</h3><div className="grammar-examples">{grammar.examples.map((example, index) => <article className="grammar-example" key={example.hanzi}>
        <span className="example-number">{index + 1}</span><div><b>{example.hanzi}</b><em>{example.pinyin}</em><small>{example.thai}</small></div><button type="button" onClick={() => speak(example.hanzi)} aria-label={`ฟังเสียง ${example.hanzi}`} title="ฟังเสียงประโยค"><Volume2/></button>
      </article>)}</div></section>

      <aside className="grammar-caution"><b><Sparkles size={17}/> จำไว้</b><ul>{grammar.cautions.map((item) => <li key={item}>{item}</li>)}</ul></aside>
    </article>

    <article className="grammar-practice">
      <div className="practice-heading"><div><span className="kicker">ลองทำดู</span><h3>แบบฝึกหัดสั้น</h3></div><GraduationCap/></div>
      <p>{grammar.exercise.prompt}</p>
      <div className="grammar-choices">{grammar.exercise.choices.map((choice) => {
        const state = checked ? (choice === grammar.exercise.answer ? "correct" : choice === selectedAnswer ? "wrong" : "") : choice === selectedAnswer ? "selected" : "";
        return <button type="button" key={choice} className={state} onClick={() => chooseAnswer(choice)} disabled={checked}>{choice}{checked && choice === grammar.exercise.answer && <Check size={17}/>}</button>;
      })}</div>
      {!checked ? <button type="button" className="grammar-check" onClick={() => { setChecked(true); onAnswer(); }} disabled={!selectedAnswer}>ตรวจคำตอบ</button> : <div className={`grammar-feedback ${correct ? "success" : "error"}`}><div>{correct ? <Check/> : <X/>}<span><b>{correct ? "ถูกต้อง! เก่งมาก" : `คำตอบที่ถูกคือ “${grammar.exercise.answer}”`}</b><small>{grammar.exercise.explanation}</small></span></div><button type="button" onClick={() => { setSelectedAnswer(null); setChecked(false); }}><RotateCcw size={16}/> ทำอีกครั้ง</button></div>}
    </article>
  </div>;
}

function Flashcards({ progress, updateProgress }: { progress: Progress; updateProgress: UpdateProgress }) {
  // The deck is fixed for the round, so rating a card does not reshuffle it.
  const [cards] = useState(() => {
    const shuffled = [...allWords].sort(() => Math.random() - 0.5);
    const due = shuffled.filter((item) => isDue(progress, item.id));
    return [...due, ...shuffled.filter((item) => !isDue(progress, item.id))].slice(0, 30);
  });
  const [index, setIndex] = useState(0); const [flipped, setFlipped] = useState(false); const word = cards[index];
  const rate = (remembered: boolean) => {
    updateProgress((current) => {
      const mastered = new Set(current.mastered);
      if (remembered) mastered.add(word.id); else mastered.delete(word.id);
      return recordAnswer(reviewWord({ ...current, mastered: [...mastered], xp: current.xp + (remembered ? 10 : 2) }, word.id, remembered));
    });
    setIndex((index + 1) % cards.length);
    setFlipped(false);
  };
  return <section className="section-wrap page-section centered"><div className="page-title"><span className="kicker">ทบทวนวันนี้</span><h1>แฟลชการ์ด</h1><p>{index + 1} / {cards.length} · แตะการ์ดเพื่อดูคำตอบ</p></div><div className={`flashcard ${flipped ? "flipped" : ""}`} onClick={() => setFlipped(!flipped)}><button className="card-sound" onClick={e => { e.stopPropagation(); speak(word.hanzi); }}><Volume2/></button>{!flipped ? <><span className="card-label">คำนี้แปลว่าอะไร?</span><strong>{word.hanzi}</strong><em>{word.pinyin}</em></> : <><span className="card-label">คำตอบ</span><strong className="thai-answer">{word.thai}</strong><em>{word.hanzi} · {word.pinyin}</em><small>{word.example} — {word.exampleThai}</small></>}</div>{flipped && <div className="rating-buttons"><button onClick={() => rate(false)}><RotateCcw/> ยังไม่แม่น</button><button onClick={() => rate(true)}><Check/> จำได้แล้ว</button></div>}</section>;
}

function Quiz({ initialMode = null, progress, updateProgress, navigate }: { initialMode?: QuizMode | null; progress: Progress; updateProgress: UpdateProgress; navigate: (v: View) => void }) {
  const [quizMode, setQuizMode] = useState<QuizMode | null>(initialMode);
  const [quizSeed, setQuizSeed] = useState(0);
  // Keyed by value: progress is reloaded on every save, and a new array must not reshuffle the questions mid-quiz.
  const completedKey = progress.completedLessons.join(",");
  const completedLessons = useMemo(() => {
    const ids = completedKey.split(",").map(Number);
    return lessons.filter((lesson) => ids.includes(lesson.id));
  }, [completedKey]);
  const questions = useMemo(() => {
    void quizSeed;
    if (!quizMode) return [];
    const usedWords = new Set<string>();
    const selectedWords = completedLessons.flatMap((lesson) => {
      const count = Math.min(lesson.words.length, 3 + Math.floor(Math.random() * 3));
      return [...lesson.words]
        .sort(() => Math.random() - 0.5)
        .filter((word) => {
          const key = `${word.hanzi}|${word.thai}`;
          if (usedWords.has(key)) return false;
          usedWords.add(key);
          return true;
        })
        .slice(0, count);
    }).sort(() => Math.random() - 0.5);

    return selectedWords.map((word) => {
      const sameLesson = completedLessons.find((lesson) => lesson.words.some((candidate) => candidate.id === word.id))?.words ?? [];
      const completedWords = completedLessons.flatMap((lesson) => lesson.words);
      const candidatePools = [
        sameLesson.filter((candidate) => candidate.type === word.type),
        sameLesson,
        completedWords.filter((candidate) => candidate.type === word.type),
        completedWords,
        allWords,
      ];
      const distractors = candidatePools
        .flatMap((pool) => [...pool].sort(() => Math.random() - 0.5))
        .filter((candidate, candidateIndex, candidates) =>
          candidate.id !== word.id
          && candidate.thai !== word.thai
          && candidate.hanzi !== word.hanzi
          && (quizMode !== "listening" || soundKey(candidate.pinyin) !== soundKey(word.pinyin))
          && candidates.findIndex((item) => item.hanzi === candidate.hanzi || item.thai === candidate.thai) === candidateIndex,
        )
        .slice(0, 3);
      return { word, direction: quizMode, choices: [word, ...distractors].sort(() => Math.random() - 0.5) };
    });
  }, [completedLessons, quizMode, quizSeed]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const q = questions[index];
  const listening = quizMode === "listening";

  const playWord = (hanzi: string) => {
    setAudioFailed(false);
    speak(hanzi, () => setAudioFailed(true));
  };

  useEffect(() => {
    if (q?.direction === "listening") playWord(q.word.hanzi);
  }, [q]);

  if (completedLessons.length === 0) {
    return <section className="section-wrap page-section quiz-page"><article className="quiz-empty"><span className="result-icon"><BookOpen/></span><span className="kicker">ยังไม่มีชุดคำถาม</span><h1>เรียนให้จบอย่างน้อย 1 บทก่อน</h1><p>แบบฝึกหัดจะสุ่มคำศัพท์จากบทที่เรียนจบแล้ว บทละ 3–5 ข้อ</p><button className="primary-button" onClick={() => navigate("lessons")}>ไปหน้าบทเรียน <ArrowRight size={18}/></button></article></section>;
  }

  const selectMode = (mode: QuizMode) => {
    setQuizMode(mode);
    setIndex(0);
    setSelected(null);
    setSubmitted(false);
    setScore(0);
    setFinished(false);
    setQuizSeed((current) => current + 1);
  };

  if (!quizMode) {
    return <section className="section-wrap page-section quiz-page"><div className="page-title"><span className="kicker">เลือกรูปแบบการฝึก</span><h1>อยากฝึกแบบไหนดี?</h1><p>เลือกทิศทางที่ต้องการ แล้วระบบจะสุ่ม 3–5 ข้อต่อบทที่เรียนจบ</p></div><div className="quiz-mode-grid"><button onClick={() => selectMode("chinese-to-thai")}><span className="mode-script">中文</span><ArrowRight/><span className="mode-target">ไทย</span><b>จีน → ไทย</b><small>ดูอักษรจีน แล้วเลือกความหมายภาษาไทย</small></button><button onClick={() => selectMode("thai-to-chinese")}><span className="mode-script thai">ไทย</span><ArrowRight/><span className="mode-target chinese">中文</span><b>ไทย → จีน</b><small>ดูความหมายภาษาไทย แล้วเลือกอักษรจีน</small></button><button onClick={() => selectMode("listening")}><span className="mode-script mode-listen"><Headphones/></span><ArrowRight/><span className="mode-target">ไทย</span><b>ฟัง → ไทย</b><small>ฟังเสียงจีน แล้วเลือกความหมายภาษาไทย</small></button></div></section>;
  }

  const checkAnswer = () => {
    if (!selected) return;
    setSubmitted(true);
    const correct = selected === q.word.id;
    if (correct) setScore((current) => current + 1);
    updateProgress((current) => recordAnswer(reviewWord(current, q.word.id, correct)));
  };

  const next = () => {
    if (index === questions.length - 1) {
      updateProgress((current) => ({ ...current, xp: current.xp + score * 10 }));
      setFinished(true);
      return;
    }
    setIndex((current) => current + 1);
    setSelected(null);
    setSubmitted(false);
  };

  const restart = () => {
    setIndex(0);
    setSelected(null);
    setSubmitted(false);
    setScore(0);
    setFinished(false);
    setQuizSeed((current) => current + 1);
  };

  if (finished) {
    const percentage = Math.round((score / questions.length) * 100);
    return <section className="section-wrap page-section quiz-page"><article className="quiz-result"><span className="result-icon"><Trophy/></span><span className="kicker">ทำแบบฝึกหัดสำเร็จ</span><h1>{percentage >= 80 ? "ยอดเยี่ยมมาก!" : percentage >= 60 ? "ทำได้ดี!" : "ฝึกอีกนิดนะ"}</h1><div className="result-score"><strong>{score}</strong><span>/ {questions.length} คะแนน</span></div><p>ตอบถูก {percentage}% · ได้รับ {score * 10} XP</p><div className="result-actions"><button className="secondary-button" onClick={() => setQuizMode(null)}>เปลี่ยนโหมด</button><button className="primary-button" onClick={restart}><RotateCcw size={18}/> ทำอีกครั้ง</button></div></article></section>;
  }

  const thaiToChinese = q.direction === "thai-to-chinese";
  return <section className="section-wrap page-section quiz-page"><div className="quiz-top"><div><span className="kicker">{listening ? "ฟังแล้วเลือกคำแปล" : thaiToChinese ? "เลือกคำศัพท์จีน" : "เลือกคำแปล"}</span><h1>{listening ? "ฝึกฟัง" : "แบบฝึกหัด"}</h1></div><div className="quiz-status"><button onClick={() => setQuizMode(null)}>เปลี่ยนโหมด</button><span>{index + 1} / {questions.length}</span></div></div><div className="quiz-progress"><i style={{ width: `${((index + 1) / questions.length) * 100}%` }}/></div>{listening ? <article className="question-card listening-question"><button type="button" onClick={() => playWord(q.word.hanzi)} aria-label="ฟังเสียงคำศัพท์อีกครั้ง"><Volume2/></button><small>คำที่ได้ยินมีความหมายว่าอะไร?</small>{submitted ? <><strong>{q.word.hanzi}</strong><em>{q.word.pinyin}</em></> : <em>แตะลำโพงเพื่อฟังอีกครั้ง</em>}{audioFailed && <p role="alert">เล่นเสียงไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วแตะลำโพงอีกครั้ง</p>}</article> : <article className={`question-card ${thaiToChinese ? "thai-question" : ""}`}>{!thaiToChinese && <button onClick={() => speak(q.word.hanzi)}><Volume2/></button>}<small>{thaiToChinese ? "คำภาษาไทยนี้ตรงกับคำศัพท์จีนข้อใด?" : "คำนี้มีความหมายว่าอะไร?"}</small><strong>{thaiToChinese ? q.word.thai : q.word.hanzi}</strong><em>{thaiToChinese ? "เลือกอักษรจีนที่ถูกต้อง" : q.word.pinyin}</em></article>}<div className={`choice-grid ${thaiToChinese ? "chinese-choices" : ""}`}>{q.choices.map((c, i) => {
    const state = submitted ? (c.id === q.word.id ? "correct" : c.id === selected ? "wrong" : "") : c.id === selected ? "selected" : "";
    if (thaiToChinese) {
      return <div className="choice-with-sound" key={c.id}>
        <button type="button" onClick={() => !submitted && setSelected(c.id)} className={`choice-answer ${state}`} disabled={submitted}>
          <span>{String.fromCharCode(65 + i)}</span><b className="chinese-choice"><i>{c.hanzi}</i><small>{c.pinyin}</small></b>{submitted && c.id === q.word.id && <Check size={18}/>} 
        </button>
        <button type="button" className="choice-sound" onClick={() => speak(c.hanzi)} aria-label={`ฟังเสียง ${c.hanzi} ${c.pinyin}`} title={`ฟังเสียง ${c.hanzi}`}><Volume2 size={20}/></button>
      </div>;
    }
    return <button key={c.id} onClick={() => !submitted && setSelected(c.id)} className={state} disabled={submitted}><span>{String.fromCharCode(65 + i)}</span>{c.thai}{submitted && c.id === q.word.id && <Check size={18}/>}</button>;
  })}</div>{!submitted ? <button className="check-answer-button" onClick={checkAnswer} disabled={!selected}>ตรวจคำตอบ</button> : <div className={`answer-feedback ${selected === q.word.id ? "success" : "error"}`}><div><b>{selected === q.word.id ? "ถูกต้อง! 很好！" : "ยังไม่ถูก ลองจำคำตอบนี้ไว้นะ"}</b>{selected !== q.word.id && <span>คำตอบที่ถูกคือ <strong>“{thaiToChinese ? `${q.word.hanzi} (${q.word.pinyin})` : q.word.thai}”</strong></span>}</div><button onClick={next}>{index === questions.length - 1 ? "สรุปคะแนน" : "ข้อต่อไป"} <ArrowRight/></button></div>}</section>;
}

function ProgressPage({ progress }: { progress: Progress }) {
  const validCompleted = [...new Set(progress.completedLessons)].filter((id) => lessons.some((lesson) => lesson.id === id));
  const validMastered = [...new Set(progress.mastered)].filter((id) => allWords.some((word) => word.id === id));
  const percent = Math.round(validCompleted.length / lessons.length * 100);
  return <section className="section-wrap page-section"><div className="page-title"><span className="kicker">พัฒนาการของฉัน</span><h1>ความคืบหน้า</h1><p>เก่งขึ้นทุกวัน เพราะคุณไม่หยุดก้าว</p></div><div className="progress-hero"><div className="large-ring" style={{ "--progress": `${percent * 3.6}deg` } as React.CSSProperties}><div><strong>{percent}%</strong><small>จบหลักสูตร</small></div></div><div><span>{COURSE_NAME} JOURNEY</span><h2>{percent < 50 ? "กำลังสร้างรากฐานที่แข็งแรง" : "ใกล้ถึงเป้าหมายแล้ว"}</h2><p>เรียนจบ {validCompleted.length} จาก {lessons.length} บท · ทำต่อไปนะ!</p></div></div><div className="metric-grid"><article><Flame/><strong>{getStreak(progress)}</strong><span>วันต่อเนื่อง</span></article><article><LibraryBig/><strong>{validMastered.length}</strong><span>คำที่จำได้</span></article><article><Trophy/><strong>{progress.xp}</strong><span>XP ทั้งหมด</span></article><article><Clock3/><strong>{getStudyMinutes(progress)}</strong><span>นาทีที่เรียน</span></article></div><h2 className="subheading">ความคืบหน้ารายบท</h2><div className="chapter-progress">{lessons.map(l => <div key={l.id}><span>{String(l.id).padStart(2,"0")}</span><p><b>{l.title}</b><i><em style={{ width: validCompleted.includes(l.id) ? "100%" : "0%" }}/></i></p><small>{validCompleted.includes(l.id) ? "100%" : "0%"}</small></div>)}</div></section>;
}

function MobileNav({ view, navigate }: { view: View; navigate: (v: View) => void }) { const items = [["home", Home, "หน้าหลัก"], ["lessons", BookOpen, "บทเรียน"], ["flashcards", RotateCcw, "ทบทวน"], ["quiz", Medal, "ฝึกทำ"], ["progress", BarChart3, "สถิติ"]] as const; return <nav className="mobile-nav">{items.map(([v, Icon, label]) => <button key={v} className={view === v || (view === "lesson" && v === "lessons") || (view === "listening" && v === "quiz") ? "active" : ""} onClick={() => navigate(v)}><Icon/><span>{label}</span></button>)}</nav>; }
