import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@datum-ui/fonts';
// The diagram specimen draws with the measured faces (decisions/0021).
import '@datum-ui/fonts/measured.css';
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
