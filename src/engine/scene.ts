// Le tribunal en pixel art, dessiné en code sur une image de 352 × 256 (agrandie sans flou).
// Aucune image externe : le décor est mis en cache, seuls les personnages sont redessinés à chaque image.
import type { Juror, Stage, VoteValue } from '../../shared/protocol.ts';

export const W = 352;
export const H = 256;
type G = CanvasRenderingContext2D;

const K = '#0b0910';
const EYE = '#ff8a3d';

function rect(g: G, x: number, y: number, w: number, h: number, c: string) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function mix(a: string, b: string, t: number) {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const h = (i: number) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0');
  return `#${h(0)}${h(1)}${h(2)}`;
}

export interface Actor { id: string; kind: 'judge' | 'lawyer' | 'juror'; x: number; y: number; color: string; tie?: string; seed: number }
export interface Mood { working: Stage | null; talking: boolean; vote: VoteValue | null }

/** Où s'assoit le juré n : des rangées de 4 (ou moins), de la plus éloignée à la plus proche. */
export function seatPos(i: number, n: number) {
  const per = n <= 4 ? n : 4;
  const rows = Math.ceil(n / per);
  const r = Math.floor(i / per);
  const inRow = r === rows - 1 ? n - r * per : per;
  const c = i % per;
  const gap = 22;
  return { x: 295 + (c - (inRow - 1) / 2) * gap, y: 100 + r * 28 + (rows < 3 ? 14 : 0) };
}

export function buildActors(jurors: Juror[]): Actor[] {
  const a: Actor[] = [
    { id: 'judge', kind: 'judge', x: 176, y: 74, color: K, seed: 1 },
    { id: 'prosecution', kind: 'lawyer', x: 92, y: 178, color: '#d8d4e4', tie: '#ff4d5e', seed: 2 },
    { id: 'defense', kind: 'lawyer', x: 190, y: 178, color: '#d8d4e4', tie: '#4aa8ff', seed: 3 },
  ];
  jurors.forEach((j, i) => { const p = seatPos(i, jurors.length); a.push({ id: j.id, kind: 'juror', x: p.x, y: p.y, color: j.color, seed: 10 + i }); });
  return a;
}

// ── le décor ──
function wood(g: G, x: number, y: number, w: number, h: number, base: string, planks = 6) {
  rect(g, x, y, w, h, base);
  for (let i = 0; i < w; i += planks) rect(g, x + i, y, 1, h, mix(base, '#000000', 0.22));
  rect(g, x, y, w, 1, mix(base, '#ffffff', 0.18));
}

function drawBack(g: G, n: number) {
  // mur : boiseries sombres
  rect(g, 0, 0, W, 96, '#2a1d17');
  for (let x = 0; x < W; x += 24) {
    rect(g, x + 2, 28, 20, 62, '#35251d'); rect(g, x + 2, 28, 20, 1, '#4a3428'); rect(g, x + 2, 89, 20, 1, '#1e1410');
    rect(g, x + 5, 32, 14, 54, '#3b291f');
  }
  rect(g, 0, 22, W, 5, '#5a3d2a'); rect(g, 0, 22, W, 1, '#7a5338'); rect(g, 0, 26, W, 1, '#1e1410');
  rect(g, 0, 90, W, 6, '#4a3224'); rect(g, 0, 90, W, 1, '#6d4b35');
  // lueur de la lampe
  const lg = g.createRadialGradient(176, 20, 4, 176, 40, 150);
  lg.addColorStop(0, 'rgba(255,170,90,0.28)'); lg.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = lg; g.fillRect(0, 0, W, 130);
  // balance de la justice, au-dessus du juge
  const bx = 176, by = 6;
  rect(g, bx - 1, by + 2, 2, 13, '#d9a441'); rect(g, bx - 11, by + 4, 22, 2, '#d9a441'); rect(g, bx - 4, by + 15, 8, 2, '#d9a441'); rect(g, bx - 2, by, 4, 3, '#f0c566');
  for (const sx of [bx - 11, bx + 9]) { rect(g, sx, by + 6, 1, 5, '#b98a30'); rect(g, sx - 3, by + 11, 7, 1, '#d9a441'); rect(g, sx - 2, by + 12, 5, 1, '#d9a441'); rect(g, sx - 1, by + 13, 3, 1, '#b98a30'); }
  // drapeaux
  for (const fx of [20, 316]) {
    rect(g, fx, 4, 2, 60, '#7a5338'); rect(g, fx - 1, 3, 4, 3, '#d9a441');
    rect(g, fx + 2, 8, 18, 14, '#7b2a3a'); rect(g, fx + 2, 8, 18, 2, '#9a3a4c'); rect(g, fx + 2, 20, 18, 2, '#5a1d29'); rect(g, fx + 8, 12, 6, 6, '#d9a441');
  }
  // sol : lattes
  for (let y = 96; y < H; y += 8) { rect(g, 0, y, W, 8, y % 16 === 0 ? '#6b4a2f' : '#624228'); rect(g, 0, y, W, 1, '#4a301c'); }
  for (let y = 96, r = 0; y < H; y += 8, r++) for (let x = (r % 2) * 20; x < W; x += 40) rect(g, x, y, 1, 8, '#4a301c');
  // tapis rouge central
  rect(g, 112, 96, 128, 160, '#5a1d28'); rect(g, 112, 96, 2, 160, '#3d1119'); rect(g, 238, 96, 2, 160, '#3d1119');
  for (let y = 100; y < H; y += 6) rect(g, 116, y, 120, 1, '#661f2c');
  rect(g, 118, 96, 116, 160, 'rgba(0,0,0,0)');
  // estrade du juge : marches
  rect(g, 118, 88, 116, 6, '#7a5230'); rect(g, 118, 88, 116, 1, '#9a6c44'); rect(g, 118, 94, 116, 2, '#3a2516');
  // bureau du greffier (dossier)
  rect(g, 50, 70, 58, 24, '#4a3020'); rect(g, 50, 66, 58, 6, '#8a5c38'); rect(g, 50, 66, 58, 1, '#b07e52'); rect(g, 52, 72, 54, 1, '#2a1a10');
  // l'estrade du jury, fond
  const jh = (n <= 4 ? 1 : Math.ceil(n / 4)) * 28 + 4;
  const jy = n <= 8 && n > 4 ? 98 : n <= 4 ? 98 : 74;
  rect(g, 244, jy, 104, jh + 12, '#3a2618'); rect(g, 244, jy, 104, 2, '#8a5c38'); rect(g, 244, jy, 2, jh + 12, '#8a5c38');
  for (let r = 0; r < Math.ceil(n / 4); r++) rect(g, 246, (n <= 8 ? 106 : 90) + r * 28 + (n <= 4 ? 0 : 0), 100, 2, '#2a1a10');
  // barrière du public
  rect(g, 0, 204, W, 4, '#8a5c38'); rect(g, 0, 204, W, 1, '#b07e52');
  for (let x = 6; x < W; x += 16) { rect(g, x, 196, 3, 12, '#6b4529'); rect(g, x, 196, 3, 1, '#9a6c44'); }
  // vignette
  const vg = g.createRadialGradient(176, 128, 90, 176, 128, 230);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
}

function drawFront(g: G, n: number) {
  // devant du banc du juge
  wood(g, 124, 76, 104, 14, '#7a4f2e', 8); rect(g, 122, 74, 108, 4, '#a2714a'); rect(g, 122, 74, 108, 1, '#c89468'); rect(g, 124, 90, 104, 2, '#2a1a10');
  rect(g, 170, 80, 12, 8, '#d9a441'); rect(g, 172, 82, 8, 4, '#f0c566');
  // dossiers du greffier
  rect(g, 58, 60, 20, 6, '#e8e1cf'); rect(g, 58, 62, 20, 1, '#cfc7b0'); rect(g, 62, 55, 18, 5, '#d9d0b6'); rect(g, 66, 51, 14, 4, '#e8e1cf'); rect(g, 84, 60, 12, 6, '#7b2a3a');
  // tables des avocats
  for (const [x, c] of [[56, '#ff4d5e'], [154, '#4aa8ff']] as const) {
    rect(g, x, 178, 74, 4, '#a2714a'); rect(g, x, 178, 74, 1, '#c89468');
    wood(g, x + 2, 182, 70, 14, '#6b4529', 7); rect(g, x + 2, 195, 70, 2, '#2a1a10'); rect(g, x + 2, 182, 70, 1, c);
    rect(g, x + 10, 174, 14, 4, '#e8e1cf'); rect(g, x + 12, 172, 12, 2, '#d9d0b6'); rect(g, x + 50, 175, 8, 3, '#e8e1cf');
  }
  // rambardes du jury
  const per = n <= 4 ? n : 4; const rows = Math.ceil(n / per);
  for (let r = 0; r < rows; r++) {
    const y = seatPos(r * per, n).y;
    rect(g, 246, y - 4, 100, 7, '#7a4f2e'); rect(g, 246, y - 4, 100, 1, '#b07e52'); rect(g, 246, y + 2, 100, 1, '#2a1a10');
    for (let x = 250; x < 346; x += 12) rect(g, x, y - 3, 1, 5, '#5a3a22');
  }
  // bancs du public
  for (const y of [224, 240]) { rect(g, 14, y, 324, 12, '#4a3020'); rect(g, 14, y, 324, 2, '#7a5230'); rect(g, 14, y + 10, 324, 2, '#2a1a10'); }
}

// ── les personnages ──
function robot(g: G, a: { x: number; y: number }, o: {
  kind: 'judge' | 'lawyer' | 'juror' | 'spectator'; body: string; tie?: string; bob: number; eyes: 'open' | 'blink' | 'up' | 'happy'; arm: 'down' | 'talk' | 'gavel'; strike?: number; dim?: number;
}) {
  const x = Math.round(a.x); const y = Math.round(a.y + o.bob);
  const d = (c: string) => (o.dim ? mix(c, '#000000', o.dim) : c);
  const head = o.kind === 'spectator' ? d('#cfcadb') : '#f1eef7';
  // jambes
  rect(g, x - 4, y - 4, 3, 4, '#2a2734'); rect(g, x + 1, y - 4, 3, 4, '#2a2734');
  // bras
  const armC = o.kind === 'judge' ? '#2a2535' : o.kind === 'lawyer' ? '#c4bfd4' : mix(o.body, '#000000', 0.2);
  rect(g, x - 7, y - 11, 2, 6, K); rect(g, x - 6, y - 10, 1, 5, d(armC));
  if (o.arm === 'down') { rect(g, x + 5, y - 11, 2, 6, K); rect(g, x + 5, y - 10, 1, 5, d(armC)); }
  else { rect(g, x + 5, y - 17, 2, 8, K); rect(g, x + 5, y - 16, 1, 7, d(armC)); rect(g, x + 4, y - 18, 3, 2, '#f1eef7'); }
  // marteau
  if (o.arm === 'gavel') {
    const down = (o.strike ?? 0) > 0.5;
    if (down) { rect(g, x + 8, y - 8, 8, 2, '#8a5c38'); rect(g, x + 15, y - 11, 3, 6, '#b07e52'); }
    else { rect(g, x + 7, y - 24, 2, 8, '#8a5c38'); rect(g, x + 4, y - 26, 8, 3, '#b07e52'); }
  }
  // corps
  rect(g, x - 5, y - 12, 10, 8, K); rect(g, x - 4, y - 11, 8, 6, d(o.body));
  if (o.kind === 'judge') { rect(g, x - 2, y - 11, 4, 2, '#f1eef7'); rect(g, x - 4, y - 11, 1, 6, '#1d1928'); }
  else if (o.kind === 'lawyer') { rect(g, x - 1, y - 11, 2, 6, d(o.tie ?? '#fff')); rect(g, x - 4, y - 11, 8, 1, '#ffffff'); }
  else { rect(g, x - 4, y - 11, 8, 1, mix(o.body, '#ffffff', 0.3)); rect(g, x - 4, y - 6, 8, 1, mix(o.body, '#000000', 0.25)); }
  // tête
  rect(g, x - 7, y - 21, 14, 11, K); rect(g, x - 6, y - 20, 12, 9, head);
  rect(g, x - 6, y - 12, 12, 1, d('#c4bfd4'));
  if (o.kind === 'juror') rect(g, x - 6, y - 20, 12, 2, d(o.body));
  if (o.kind === 'judge') { // perruque
    rect(g, x - 9, y - 24, 18, 6, K); rect(g, x - 8, y - 23, 16, 5, '#f4f0fa');
    rect(g, x - 9, y - 19, 4, 8, K); rect(g, x - 8, y - 19, 3, 7, '#f4f0fa'); rect(g, x + 5, y - 19, 4, 8, K); rect(g, x + 5, y - 19, 3, 7, '#f4f0fa');
    for (let i = -7; i < 8; i += 3) rect(g, x + i, y - 22, 1, 1, '#c4bfd4');
  }
  // visière + yeux
  rect(g, x - 5, y - 18, 10, 5, '#15121c'); rect(g, x - 5, y - 18, 10, 1, '#3d3852');
  const ey = o.eyes === 'up' ? y - 17 : y - 16;
  if (o.eyes === 'blink') { rect(g, x - 3, ey + 1, 2, 1, '#c8612a'); rect(g, x + 1, ey + 1, 2, 1, '#c8612a'); }
  else if (o.eyes === 'happy') { for (const ex of [x - 3, x + 1]) { rect(g, ex, ey, 2, 1, EYE); rect(g, ex - 1, ey + 1, 1, 1, EYE); rect(g, ex + 2, ey + 1, 1, 1, EYE); } }
  else { rect(g, x - 3, ey, 2, 2, d(EYE)); rect(g, x + 1, ey, 2, 2, d(EYE)); rect(g, x - 3, ey, 1, 1, '#ffe2c4'); rect(g, x + 1, ey, 1, 1, '#ffe2c4'); }
  // antenne
  if (o.kind !== 'judge') { rect(g, x, y - 23, 1, 2, K); rect(g, x - 1, y - 25, 3, 2, o.kind === 'lawyer' ? (o.tie ?? '#fff') : d(o.body)); }
}

const SPECTATORS = [{ x: 40, c: '#6f6a85' }, { x: 74, c: '#7b6a58' }, { x: 110, c: '#5c7a73' }, { x: 214, c: '#85637a' }, { x: 250, c: '#6a7a9a' }, { x: 296, c: '#7a7a5c' }, { x: 326, c: '#76606a' }];

export class Scene {
  private n = -1;
  private back = document.createElement('canvas');
  private front = document.createElement('canvas');

  private build(n: number) {
    this.n = n;
    for (const c of [this.back, this.front]) { c.width = W; c.height = H; }
    const gb = this.back.getContext('2d')!; gb.imageSmoothingEnabled = false; drawBack(gb, n);
    const gf = this.front.getContext('2d')!; gf.imageSmoothingEnabled = false; drawFront(gf, n);
  }

  draw(g: G, t: number, actors: Actor[], jurorCount: number, mood: (id: string) => Mood, gavelMs: number, selected: string | null, hover: string | null) {
    if (jurorCount !== this.n) this.build(jurorCount);
    g.imageSmoothingEnabled = false;
    g.save();
    // le coup de marteau fait trembler la salle
    if (gavelMs >= 0 && gavelMs < 500) g.translate(Math.round(Math.sin(gavelMs / 22) * (1 - gavelMs / 500) * 2), Math.round(Math.cos(gavelMs / 30) * (1 - gavelMs / 500)));
    g.clearRect(0, 0, W, H);
    g.drawImage(this.back, 0, 0);
    // public (au fond de la salle, devant tout le reste)
    const order = [...actors].sort((a, b) => a.y - b.y);
    for (const a of order) {
      const m = mood(a.id);
      const phase = t * (m.talking ? 9 : 1.6) + a.seed;
      const bob = m.talking ? (Math.sin(phase) > 0 ? -1 : 0) : m.working ? (Math.sin(phase * 0.7) > 0.6 ? -1 : 0) : (Math.sin(phase) > 0.92 ? -1 : 0);
      const blink = (t * 0.6 + a.seed * 0.37) % 4 < 0.12;
      const eyes = m.vote === 'NOT_GUILTY' ? 'happy' : m.working ? 'up' : blink ? 'blink' : 'open';
      const strike = a.kind === 'judge' && gavelMs >= 0 ? ((gavelMs % 800) < 160 ? 1 : (gavelMs % 800) < 320 ? 0 : (gavelMs < 1600 ? 0.4 : 0)) : 0;
      const arm = a.kind === 'judge' ? (gavelMs >= 0 && gavelMs < 1600 ? 'gavel' : 'down') : m.talking ? 'talk' : 'down';
      if (selected === a.id || hover === a.id) {
        g.fillStyle = selected === a.id ? '#ff8a3d' : 'rgba(255,255,255,0.55)';
        g.fillRect(a.x - 8, a.y + 1, 16, 1); g.fillRect(a.x - 6, a.y + 2, 12, 1);
      }
      robot(g, a, { kind: a.kind, body: a.color, tie: a.tie, bob, eyes, arm, strike });
    }
    g.drawImage(this.front, 0, 0);
    // les cartes de vote, par-dessus les rambardes
    for (const a of order) {
      const m = mood(a.id);
      if (a.kind === 'juror' && m.vote && m.vote !== 'NO_VOTE') {
        const c = m.vote === 'GUILTY' ? '#ff4d5e' : '#3ddc97';
        rect(g, a.x - 4, a.y - 35, 8, 10, '#fff'); rect(g, a.x - 3, a.y - 34, 6, 8, c);
        if (m.vote === 'GUILTY') { rect(g, a.x - 2, a.y - 33, 1, 1, '#fff'); rect(g, a.x + 1, a.y - 33, 1, 1, '#fff'); rect(g, a.x - 1, a.y - 32, 2, 1, '#fff'); rect(g, a.x - 2, a.y - 31, 1, 1, '#fff'); rect(g, a.x + 1, a.y - 31, 1, 1, '#fff'); }
        else { rect(g, a.x - 2, a.y - 31, 1, 1, '#fff'); rect(g, a.x - 1, a.y - 30, 1, 1, '#fff'); rect(g, a.x, a.y - 31, 1, 1, '#fff'); rect(g, a.x + 1, a.y - 32, 1, 1, '#fff'); }
      }
    }
    // le public
    SPECTATORS.forEach((s, i) => robot(g, { x: s.x, y: 236 }, { kind: 'spectator', body: s.c, bob: Math.sin(t * 1.2 + i * 2.1) > 0.9 ? -1 : 0, eyes: 'open', arm: 'down', dim: 0.35 }));
    g.drawImage(this.front, 0, 224, W, 32, 0, 224, W, 32);
    g.restore();
  }
}

/** L'acteur le plus proche du point (en pixels de l'image), ou « case » pour le bureau du greffier. */
export function hitTest(actors: Actor[], x: number, y: number): string | null {
  if (x > 50 && x < 108 && y > 48 && y < 96) return 'case';
  let best: string | null = null; let bd = 1e9;
  for (const a of actors) {
    const dx = Math.abs(x - a.x); const dy = y - (a.y - 12);
    if (dx < 10 && Math.abs(dy) < 14 && dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = a.id; }
  }
  return best;
}

export const SPOTS = { case: { x: 79, y: 52 } };
