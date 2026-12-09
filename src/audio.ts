// Le coup de marteau : un petit « toc » grave, fabriqué avec le navigateur (aucun fichier son).
let ctx: AudioContext | null = null;
export const sound = { on: true };
export function thump() {
  if (!sound.on) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
  } catch { /* pas de son, tant pis */ }
}
