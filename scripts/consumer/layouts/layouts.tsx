import { createRoot } from 'react-dom/client';
import './app.css';
import './product.css';
import { EXAMPLES } from './examples';

// ?example=<id>: one layout to a page, as a product has it.
const id = new URLSearchParams(location.search).get('example') ?? '';
createRoot(document.getElementById('root')!).render(EXAMPLES[id] ?? <p>No example “{id}”.</p>);
