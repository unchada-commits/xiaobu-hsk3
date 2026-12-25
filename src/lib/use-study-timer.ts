import { useEffect } from "react";

const TICK_MS = 5_000;
const IDLE_MS = 120_000;

/** Reports time spent while enabled, leaving out hidden tabs and time after two minutes without input. */
export function useStudyTimer(enabled: boolean, onStudy: (ms: number) => void) {
  useEffect(() => {
    if (!enabled) return;
    let lastInput = Date.now();
    let lastTick = Date.now();
    let visible = !document.hidden;

    const flush = () => {
      const now = Date.now();
      const elapsed = now - lastTick;
      lastTick = now;
      // The cap keeps a sleeping computer from adding hours in one tick.
      if (visible && elapsed > 0 && now - lastInput <= IDLE_MS) onStudy(Math.min(elapsed, TICK_MS * 2));
    };
    const onInput = () => { lastInput = Date.now(); };
    const onVisibility = () => {
      flush();
      visible = !document.hidden;
      if (visible) onInput();
    };

    const inputs = ["pointerdown", "pointermove", "keydown", "scroll"] as const;
    inputs.forEach((name) => window.addEventListener(name, onInput, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    const timer = setInterval(flush, TICK_MS);
    return () => {
      flush();
      clearInterval(timer);
      inputs.forEach((name) => window.removeEventListener(name, onInput));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, onStudy]);
}
