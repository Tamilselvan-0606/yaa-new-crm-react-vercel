import {createRoot} from 'react-dom/client';
import '@fontsource/archivo/400.css';
import '@fontsource/archivo/500.css';
import '@fontsource/archivo/600.css';
import '@fontsource/archivo/700.css';
import '@fontsource/archivo/800.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import App from './App.tsx';
import './index.css';
import { purgeLegacyBusinessData } from './utils/legacyLocalData';

// Older versions saved business data in the browser and showed it from there; remove it before anything renders.
purgeLegacyBusinessData();

createRoot(document.getElementById('root')!).render(
  <App />
);
