import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@assurance-forge/datum-fonts';
// The diagram specimen draws with the measured faces (decisions/0021).
import '@assurance-forge/datum-fonts/measured.css';
import '@assurance-forge/datum-css';
import './workbench.css';
import { App } from './App';
import { installForcedStates } from './lib/forcedStates';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

installForcedStates();
