import { createRoot } from 'react-dom/client';
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import { App } from './App.tsx';
import { connect } from './net/link.ts';

connect();
createRoot(document.getElementById('root')!).render(<App />);
