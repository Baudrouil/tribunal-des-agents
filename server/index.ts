// Le pont entre le tribunal (le navigateur) et Claude Code. Il sert le tribunal compilé (dossier dist/) et
// ouvre une connexion WebSocket sur /ws. Il n'écoute que sur ton ordinateur (127.0.0.1) et refuse toute page
// qui ne vient pas du tribunal lui-même : un site web ne peut pas lancer un procès à ta place.
//   node server/index.ts           le tribunal sur http://localhost:4849
//   node server/index.ts --open    … et l'ouvre dans le navigateur
//   node server/index.ts --dev     seulement le pont (le tribunal est servi par Vite, port 5175)
import { execFile } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { seatJurors } from '../shared/protocol.ts';
import type { ClientMsg, ServerMsg } from '../shared/protocol.ts';
import { findClaude } from './claude.ts';
import { runTrial, type TrialContext } from './trial.ts';
import { listTrials, loadTrial } from './history.ts';
import { ask, chatPrompt, validActor, type Turn } from './chat.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const args = new Set(process.argv.slice(2));
const DEV = args.has('--dev');
const PORT = Number(process.env.PORT ?? 4849);
const HOST = '127.0.0.1';
const DEV_PORT = 5175;
const TRIALS = process.env.TRIBUNAL_DIR ?? path.join(os.homedir(), 'Documents', 'Tribunal des agents');

const CSP = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  `connect-src 'self' ws://localhost:${PORT} ws://127.0.0.1:${PORT}`, "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"].join('; ');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon' };

const claude = await findClaude();
const BUILD = (() => { try { return String(Math.round(statSync(path.join(DIST, 'index.html')).mtimeMs)); } catch { return 'dev'; } })();
const clients = new Set<WebSocket>();
const broadcast = (m: ServerMsg) => { const s = JSON.stringify(m); for (const c of clients) if (c.readyState === c.OPEN) c.send(s); };

let running: AbortController | null = null;
let ctx: TrialContext | null = null;
let round = 1;
let history = new Map<string, Turn[]>();
let chatLog: ServerMsg[] = []; // la discussion du procès ouvert, gardée dans chat.json
const saveChat = () => { if (ctx) writeFile(path.join(ctx.folder, 'chat.json'), JSON.stringify(chatLog)).catch(() => {}); };
let last: ServerMsg[] = []; // le procès en cours, pour qu'un onglet qui arrive en route le retrouve
const emit = (m: ServerMsg) => { if (m.type === 'trial') last = []; last.push(m); broadcast(m); };

const server = http.createServer(async (req, res) => {
  if (DEV) { res.writeHead(404).end(`Mode développement : le tribunal est sur http://localhost:${DEV_PORT}`); return; }
  try {
    const url = new URL(req.url ?? '/', 'http://x');
    let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
    if (file !== DIST && !file.startsWith(DIST + path.sep)) { res.writeHead(403).end(); return; }
    if (!existsSync(file) || file === DIST || file.endsWith(path.sep)) file = path.join(DIST, 'index.html');
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff', ...(ext === '.html' ? { 'Content-Security-Policy': CSP } : {}) });
    res.end(await readFile(file));
  } catch { res.writeHead(500).end('Le tribunal n’est pas compilé : lance « npm start ».'); }
});

const allowed = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`, ...(DEV ? [`http://localhost:${DEV_PORT}`, `http://127.0.0.1:${DEV_PORT}`] : [])]);
const wss = new WebSocketServer({ noServer: true, maxPayload: 100_000 });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws' || !allowed.has(req.headers.origin ?? '')) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
  const send = (m: ServerMsg) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m));
  send({ type: 'hello', claude: claude?.version ?? null, build: BUILD });
  for (const m of last) send(m);
  ws.on('message', (data) => {
    let m: ClientMsg;
    try { m = JSON.parse(String(data)); } catch { return; }
    if (m.type === 'stop') { running?.abort(); return; }
    if (m.type === 'history') { listTrials(TRIALS).then((list) => send({ type: 'trials', list })); return; }
    if (m.type === 'open') {
      if (running) { send({ type: 'chatError', actor: 'judge', message: 'Attends la fin du procès en cours.' }); return; }
      loadTrial(TRIALS, String(m.id)).then((o) => {
        if (!o) { send({ type: 'error', message: "Ce procès est introuvable ou inachevé." }); return; }
        ctx = o.ctx; round = o.round; history = o.history; chatLog = o.chat;
        for (const x of o.msgs) emit(x);
      });
      return;
    }
    if (m.type === 'say') {
      const text = String(m.text ?? '').trim().slice(0, 1500);
      if (!claude || !ctx || running || !text || !validActor(String(m.to), ctx)) { send({ type: 'chatError', actor: String(m.to), message: "Le tribunal n'est pas prêt à répondre." }); return; }
      const c = ctx; const actor = String(m.to); const past = history.get(actor) ?? [];
      const note = (m: ServerMsg) => { chatLog.push(m); emit(m); saveChat(); };
      note({ type: 'ask', actor, text }); emit({ type: 'thinking', actor });
      ask({ bin: claude.path, cwd: c.folder, prompt: chatPrompt(actor, c, past, text), model: process.env.TRIBUNAL_MODEL, signal: AbortSignal.timeout(120_000) })
        .then((a) => { history.set(actor, [...past, { q: text, a }]); note({ type: 'reply', actor, text: a }); })
        .catch((e) => emit({ type: 'chatError', actor, message: e instanceof Error ? e.message : String(e) }));
      return;
    }
    if (m.type === 'retrial') {
      const update = String(m.update ?? '').trim().slice(0, 3000);
      if (!claude || !ctx || running || update.length < 5) { send({ type: 'chatError', actor: 'judge', message: "Dis ce qui a changé (quelques mots au moins), une fois le verdict rendu." }); return; }
      const prev = ctx; history.clear();
      const caseText = `${prev.caseText}\n\nMISE À JOUR de l'accusé après le verdict : ${update}`;
      const ac = new AbortController(); running = ac;
      const base = /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d)/.exec(path.basename(prev.folder))?.[1] ?? path.basename(prev.folder);
      do { round += 1; } while (existsSync(path.join(TRIALS, `${base}-${round}`)));
      const id = `${base}-${round}`;
      const askMsg: ServerMsg = { type: 'ask', actor: 'all', text: update }; chatLog.push(askMsg); emit(askMsg);
      emit({ type: 'trial', trial: { id, caseText, jurors: prev.jurors, demo: false, round } });
      runTrial({ bin: claude.path, folder: path.join(TRIALS, id), caseText, jury: prev.jurors.length, jurors: prev.jurors, model: process.env.TRIBUNAL_MODEL, emit, signal: ac.signal })
        .then((c) => { ctx = c; saveChat(); }).catch((e) => emit(ac.signal.aborted ? { type: 'phase', phase: 'idle' } : { type: 'error', message: e instanceof Error ? e.message : String(e) })).finally(() => { running = null; });
      return;
    }
    if (m.type !== 'start') return;
    if (!claude) { send({ type: 'error', message: "Claude Code n'est pas installé (ou introuvable). Installe-le, connecte-toi, puis relance le tribunal." }); return; }
    if (running) { send({ type: 'error', message: 'Un procès est déjà en cours.' }); return; }
    const caseText = String(m.caseText ?? '').trim().slice(0, 8000);
    if (caseText.length < 10) { send({ type: 'error', message: "Décris ton idée en une ou deux phrases, avec des chiffres si tu en as." }); return; }
    const jury = Math.max(3, Math.min(12, Math.round(Number(m.jury) || 12)));
    const id = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const folder = path.join(TRIALS, id);
    const ac = new AbortController(); running = ac;
    ctx = null; round = 1; history.clear(); chatLog = [];
    emit({ type: 'trial', trial: { id, caseText, jurors: seatJurors(jury), demo: false, round: 1 } });
    runTrial({ bin: claude.path, folder, caseText, jury, model: process.env.TRIBUNAL_MODEL, emit, signal: ac.signal }).then((c) => { ctx = c; }).catch((e) => {
      emit(ac.signal.aborted ? { type: 'phase', phase: 'idle' } : { type: 'error', message: e instanceof Error ? e.message : String(e) });
    }).finally(() => { running = null; });
  });
});

server.listen(PORT, HOST, () => {
  const url = `http://localhost:${PORT}`;
  console.log(DEV ? `Le pont du tribunal écoute sur ${url} (mode développement)` : `Le tribunal est ouvert : ${url}`);
  if (!claude) console.log("⚠ Claude Code est introuvable : tu pourras voir la démo, pas lancer un vrai procès.");
  if (args.has('--open')) execFile(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open', process.platform === 'win32' ? ['/c', 'start', url] : [url]);
});
const bye = () => { running?.abort(); process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye);
