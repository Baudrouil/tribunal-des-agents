// La connexion avec le serveur (qui lance les vrais agents) et la démo (qui rejoue un procès enregistré).
import type { ClientMsg, ServerMsg } from '../../shared/protocol.ts';
import { useCourt } from '../state/store.ts';
import { playDemo } from './demo.ts';

let ws: WebSocket | null = null;
let cancelDemo: (() => void) | null = null;
let build: string | null = null;

export function connect() {
  const { setConn, apply } = useCourt.getState();
  setConn('connecting');
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onmessage = (e) => {
    let m: ServerMsg; try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === 'hello') { if (build && m.build !== build && m.build !== 'dev') location.reload(); build = m.build; }
    if (m.type !== 'hello' && cancelDemo) { cancelDemo(); cancelDemo = null; }
    apply(m);
  };
  ws.onclose = () => { setConn('closed'); setTimeout(connect, 2000); };
  ws.onerror = () => ws?.close();
}

function send(m: ClientMsg) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }

export function startTrial(caseText: string, jury: number) { stopDemo(); useCourt.getState().reset(); send({ type: 'start', caseText, jury }); }
export function showHistory() { useCourt.getState().setHistory(true); send({ type: 'history' }); }
export function openTrial(id: string) { stopDemo(); useCourt.getState().setHistory(false); send({ type: 'open', id }); }
export function say(to: string, text: string) { send({ type: 'say', to, text }); }
export function retrial(update: string) { send({ type: 'retrial', update }); }
export function stopTrial() { stopDemo(); send({ type: 'stop' }); }
export function stopDemo() { cancelDemo?.(); cancelDemo = null; }

export function startDemo(jury: number) {
  stopDemo();
  useCourt.getState().reset();
  cancelDemo = playDemo(useCourt.getState().apply, jury, () => { cancelDemo = null; });
}

/** Revenir à une salle vide. */
export function closeTrial() { stopDemo(); useCourt.getState().reset(); }
