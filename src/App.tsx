import { useState } from 'react';
import { sound } from './audio.ts';
import { showHistory } from './net/link.ts';
import { History } from './ui/History.tsx';
import { Court } from './ui/Court.tsx';
import { Panel } from './ui/Panel.tsx';

export function App() {
  const [snd, setSnd] = useState(true);
  return (
    <div className="app">
      <header className="top">
        <div className="brand"><span className="logo" aria-hidden>⚖</span><div><h1>Le Tribunal des agents</h1><p>Ton idée contre un procureur, une défense, un jury et un juge. De vrais agents Claude Code.</p></div></div>
        <div className="acts"><button className="ghost sm" onClick={showHistory}>Mes procès</button>
        <button className="ghost sm" onClick={() => { sound.on = !snd; setSnd(!snd); }} aria-pressed={snd}>{snd ? 'Son : oui' : 'Son : non'}</button></div>
      </header>
      <main className="main"><Court /><Panel /></main>
      <History />
    </div>
  );
}
