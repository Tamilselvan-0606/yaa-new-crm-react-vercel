import React from 'react';
import { useSplash } from '../../utils/splash';

/** Full-screen loading state: the YAA bird splash (public/app-splash.js), shown for as long as this is mounted. */
export const AppLoader: React.FC = () => {
  useSplash(true);
  return null;
};
