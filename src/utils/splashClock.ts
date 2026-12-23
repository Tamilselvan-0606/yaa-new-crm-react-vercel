/** One full flight of the splash bird (ms): in from the left, loop, out at the top right. Matches EXIT in scripts/generate-splash-css.mjs. */
export const SPLASH_FLIGHT_MS = 6600;

/**
 * Time keeper for the splash. index.html paints it before React loads, the sign-in screen shows it, and the app
 * loader replaces it; each is a different element, so a new one has to continue the flight of the one it replaces.
 */
let startedAt: number | null = (window as unknown as { __splashT0?: number }).__splashT0 ?? null;
let bootPending = startedAt !== null;
let showing = 0;

/** Call when a splash is about to render. Returns how many seconds of the flight have already played. */
export const claimSplash = (): number => {
  const now = performance.now();
  if (startedAt === null || (showing === 0 && !bootPending)) startedAt = now;
  return (now - startedAt) / 1000;
};

/** Effect body: counts a splash as on screen until the returned cleanup runs. */
export const trackSplash = () => {
  showing += 1;
  bootPending = false;
  return () => { showing -= 1; };
};

export const isSplashShowing = () => showing > 0 || bootPending;

/** Time left until the current flight has finished (0 when animations are turned off on the device). */
export const splashRemainingMs = (): number => {
  if (startedAt === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  return Math.max(SPLASH_FLIGHT_MS - (performance.now() - startedAt), 0);
};
