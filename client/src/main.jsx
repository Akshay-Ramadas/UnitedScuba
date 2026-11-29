import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

/* Web fonts are added after the page is up, so they never block the first paint.
   Text shows in a system font first, then swaps (display=swap). */
const FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap';
const link = document.createElement('link');
link.rel = 'stylesheet';
link.href = FONTS_URL;
document.head.appendChild(link);
