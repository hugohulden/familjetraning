import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { applyStoredTheme } from './ui/theme';
import { startUpdates } from './ui/update';

applyStoredTheme();
startUpdates();
// Be webbläsaren att inte rensa träningsdatan vid platsbrist.
void navigator.storage?.persist?.().catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
