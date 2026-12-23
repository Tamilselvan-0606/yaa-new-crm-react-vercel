import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import '../../utils/splash';

/**
 * Tells the opening splash that the login check is done, so the bird can leave. The splash itself is
 * public/app-splash.js: index.html starts it before the app's code has downloaded.
 */
export function AppSplash() {
  const { isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) window.yaaSplash?.ready();
  }, [isLoading]);

  return null;
}
