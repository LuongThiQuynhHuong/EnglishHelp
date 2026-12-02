// i18n must initialize before any component renders (side-effect import).
import '@/i18n/index.ts';

// Ant Design's CSS reset (body margin, box-sizing); antd v5 does not apply it by itself.
import 'antd/dist/reset.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './App.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
