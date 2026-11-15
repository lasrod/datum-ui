import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@datum-ui/fonts';
import '@datum-ui/css';
import './workbench.css';
import { App } from './App';
import { installForcedStates } from './lib/forcedStates';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

installForcedStates();
