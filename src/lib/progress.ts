export type DayActivity = { ms: number; answers: number };
export type Review = { step: number; due: string };
export type Progress = {
  completedLessons: number[];
  mastered: string[];
  xp: number;
  lastStudy: string;
  courseId: string;
  /** Study recorded per local calendar day, keyed by YYYY-MM-DD. */
  activity: Record<string, DayActivity>;
  /** Next review day per word id. */
  reviews: Record<string, Review>;
};

const COURSE_ID = "hsk3-2021-levels-1-3";
const PROGRESS_KEY = "xiaobu-progress";
/** Days until the next review after each successful recall in a row. */
const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];
/** Study time that counts as a study day even when no question was answered. */
const MIN_STUDY_DAY_MS = 60_000;

export const defaultProgress: Progress = {
  completedLessons: [], mastered: [], xp: 0, lastStudy: "", courseId: COURSE_ID, activity: {}, reviews: {},
};

export function dayKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseProgress(stored: string): Progress {
  const saved: unknown = JSON.parse(stored);
  if (!isRecord(saved)) return defaultProgress;
  const sameCourse = saved.courseId === COURSE_ID;
  const mastered = sameCourse && Array.isArray(saved.mastered) ? saved.mastered as string[] : [];
  const lastStudy = typeof saved.lastStudy === "string" ? saved.lastStudy : "";
  const lastStudyDate = new Date(lastStudy);
  const hasLastStudy = !Number.isNaN(lastStudyDate.getTime());

  // Progress saved before activity was tracked only knows the last study date, so start from that day.
  const activity = isRecord(saved.activity)
    ? saved.activity as Progress["activity"]
    : hasLastStudy ? { [dayKey(lastStudyDate)]: { ms: 0, answers: 1 } } : {};
  const firstReview = dayKey(addDays(hasLastStudy ? lastStudyDate : new Date(), REVIEW_INTERVALS[0]));
  const reviews = sameCourse && isRecord(saved.reviews)
    ? saved.reviews as Progress["reviews"]
    : Object.fromEntries(mastered.map((id) => [id, { step: 1, due: firstReview }]));

  return {
    completedLessons: sameCourse && Array.isArray(saved.completedLessons) ? saved.completedLessons as number[] : [],
    mastered,
    xp: typeof saved.xp === "number" ? saved.xp : 0,
    lastStudy,
    courseId: COURSE_ID,
    activity,
    reviews,
  };
}

export function loadProgress(): Progress {
  const stored = localStorage.getItem(PROGRESS_KEY);
  if (!stored) return defaultProgress;
  try {
    return parseProgress(stored);
  } catch {
    return defaultProgress;
  }
}

export function saveProgress(progress: Progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export function recordStudyTime(progress: Progress, ms: number, now = new Date()): Progress {
  const key = dayKey(now);
  const day = progress.activity[key] ?? { ms: 0, answers: 0 };
  return { ...progress, activity: { ...progress.activity, [key]: { ...day, ms: day.ms + ms } } };
}

/** Records a finished learning step: an answered question, a rated card or a completed lesson. */
export function recordAnswer(progress: Progress, now = new Date()): Progress {
  const key = dayKey(now);
  const day = progress.activity[key] ?? { ms: 0, answers: 0 };
  return {
    ...progress,
    lastStudy: now.toISOString(),
    activity: { ...progress.activity, [key]: { ...day, answers: day.answers + 1 } },
  };
}

/** A forgotten word is due straight away; a remembered one moves to a longer interval, but only once it was due. */
export function reviewWord(progress: Progress, wordId: string, remembered: boolean, now = new Date()): Progress {
  const today = dayKey(now);
  const current = progress.reviews[wordId];
  let next: Review;
  if (!remembered) {
    next = { step: 0, due: today };
  } else if (current && current.due > today) {
    next = current;
  } else {
    const step = current?.step ?? 0;
    const days = REVIEW_INTERVALS[Math.min(step, REVIEW_INTERVALS.length - 1)];
    next = { step: step + 1, due: dayKey(addDays(now, days)) };
  }
  return { ...progress, reviews: { ...progress.reviews, [wordId]: next } };
}

export function isDue(progress: Progress, wordId: string, now = new Date()) {
  const review = progress.reviews[wordId];
  return review !== undefined && review.due <= dayKey(now);
}

/** Consecutive study days ending today, or yesterday while today's study is still to come. */
export function getStreak(progress: Progress, now = new Date()) {
  const studied = (date: Date) => {
    const day = progress.activity[dayKey(date)];
    return day !== undefined && (day.answers > 0 || day.ms >= MIN_STUDY_DAY_MS);
  };
  let offset = studied(now) ? 0 : -1;
  let streak = 0;
  while (studied(addDays(now, offset))) {
    streak += 1;
    offset -= 1;
  }
  return streak;
}

export function getStudyMinutes(progress: Progress) {
  return Math.floor(Object.values(progress.activity).reduce((total, day) => total + day.ms, 0) / 60_000);
}
