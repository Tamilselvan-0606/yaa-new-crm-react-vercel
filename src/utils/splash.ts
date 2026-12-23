import { useEffect, useLayoutEffect, useRef } from 'react';

declare global {
  interface Window {
    /** The YAA bird splash, set by public/app-splash.js before the app loads. */
    yaaSplash?: {
      ready: () => void;
      show: () => () => void;
      extend: () => () => void;
      cancel: () => void;
    };
  }
}

/** Longest time the splash waits for a page's data before showing the page anyway. */
const MAX_DATA_WAIT = 4000;

/** Shows the splash while `active` is true; the bird then flies off. */
export const useSplash = (active: boolean) => {
  useLayoutEffect(() => (active ? window.yaaSplash?.show() : undefined), [active]);
};

/**
 * Shows the splash while signing in. If the sign-in screen is still there afterwards, signing in did not go
 * through, so the splash goes at once and the message on the form can be read.
 */
export const useSignInSplash = (signingIn: boolean) => {
  useSplash(signingIn);
  const wasSigningIn = useRef(false);
  useEffect(() => {
    if (wasSigningIn.current && !signingIn) window.yaaSplash?.cancel();
    wasSigningIn.current = signingIn;
  }, [signingIn]);
};

/** If the splash is already up, keeps it there until the page's first data has arrived. Never starts it. */
export const useSplashUntilLoaded = (loading: boolean) => {
  useLayoutEffect(() => {
    if (!loading) return;
    const release = window.yaaSplash?.extend();
    if (!release) return;
    const timer = window.setTimeout(release, MAX_DATA_WAIT);
    return () => {
      window.clearTimeout(timer);
      release();
    };
  }, [loading]);
};
