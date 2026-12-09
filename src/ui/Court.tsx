import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ACTOR_NAMES, type Stage } from '../../shared/protocol.ts';
import { buildActors, H, hitTest, Scene, W, type Mood } from '../engine/scene.ts';
import { useCourt } from '../state/store.ts';
import { thump } from '../audio.ts';
import { short } from './format.tsx';

const WORKING: Record<Stage, string> = { opening: 'écrit sa plaidoirie', rebuttal: 'prépare sa réplique', jury: 'délibère', judge: 'rédige le jugement' };

export function Court() {
  const trial = useCourt((s) => s.trial);
  const jurors = trial?.jurors;
  const actors = useMemo(() => buildActors(jurors ?? []), [jurors]);
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(2);
  const hover = useRef<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const scene = useMemo(() => new Scene(), []);

  useEffect(() => {
    const el = wrap.current!;
    const fit = () => setScale(Math.max(1, Math.min(el.clientWidth / W, el.clientHeight / H)));
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 400); return () => clearInterval(t); }, []);

  // la boucle de dessin : 20 images par seconde, rien quand l'onglet est caché
  useEffect(() => {
    const g = cv.current!.getContext('2d')!;
    let raf = 0; let last = 0; let gavelSeen = -1;
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || ts - last < 48) return;
      last = ts;
      const s = useCourt.getState();
      if (s.gavelAt !== gavelSeen) { gavelSeen = s.gavelAt; if (gavelSeen > 0) { thump(); setTimeout(thump, 320); } }
      const mood = (id: string): Mood => {
        const sp = s.speeches;
        const talking = Object.entries(sp).some(([k, v]) => k.endsWith('/' + id) && !k.startsWith('jury') && Date.now() - v.at < 6000);
        return { working: s.working[id] ?? null, talking, vote: sp[`jury/${id}`]?.vote?.vote ?? null };
      };
      scene.draw(g, ts / 1000, actors, s.trial?.jurors.length ?? 0, mood, s.gavelAt > 0 ? Date.now() - s.gavelAt : -1, s.selected, hover.current);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [actors, scene]);

  const pos = (e: React.MouseEvent) => { const r = cv.current!.getBoundingClientRect(); return hitTest(actors, ((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H); };

  const { working, speeches, phase, verdict, selected, thinking, lastReply } = useCourt(useShallow((s) => ({ working: s.working, speeches: s.speeches, phase: s.phase, verdict: s.verdict, selected: s.selected, thinking: s.thinking, lastReply: s.lastReply })));
  const bubbles: { id: string; x: number; y: number; text: string; dots: boolean; wide: boolean }[] = [];
  // la discussion après le verdict : la bulle du personnage à qui tu parles
  const talkTo = thinking ? { id: thinking, text: 'te répond', dots: true } : lastReply && now - lastReply.at < 12000 ? { id: lastReply.actor, text: short(lastReply.text, 170), dots: false } : null;
  const talkActor = talkTo ? actors.find((x) => x.id === talkTo.id) : undefined;
  // les jurés : une seule bulle de groupe, et seulement le dernier vote prononcé (sinon on ne lit plus rien)
  const jurorIds = new Set(actors.filter((a) => a.kind === 'juror').map((a) => a.id));
  if (Object.keys(working).some((id) => jurorIds.has(id)) && !thinking) bubbles.push({ id: 'jury', x: 295, y: 66, text: 'délibère', dots: true, wide: false });
  let latest: { id: string; at: number; text: string } | null = null;
  for (const id of jurorIds) { const sp = speeches[`jury/${id}`]; if (sp?.vote && now - sp.at < 3500 && (!latest || sp.at > latest.at)) latest = { id, at: sp.at, text: short(sp.vote.reason, 110) }; }
  if (latest && !(talkTo && talkTo.id === latest.id)) { const a = actors.find((x) => x.id === latest!.id)!; bubbles.push({ id: a.id, x: a.x, y: a.y - 38, text: latest.text, dots: false, wide: false }); }
  if (talkTo && talkActor) bubbles.push({ id: talkActor.id, x: talkActor.x, y: talkActor.y - (talkActor.kind === 'juror' ? 38 : 28), text: talkTo.text, dots: talkTo.dots, wide: talkActor.kind !== 'juror' });
  for (const a of actors) {
    if (a.kind === 'juror' || a.id === talkTo?.id) continue;
    const w = working[a.id];
    const stages: Stage[] = ['judge', 'rebuttal', 'opening'];
    const last = stages.map((st) => ({ st, sp: speeches[`${st}/${a.id}`] })).filter((x) => x.sp).sort((p, q) => q.sp!.at - p.sp!.at)[0];
    if (w) bubbles.push({ id: a.id, x: a.x, y: a.y - 28, text: WORKING[w], dots: true, wide: false });
    else if (last && now - last.sp!.at < 7000) bubbles.push({ id: a.id, x: a.x, y: a.y - 28, text: short(last.sp!.text, 120), dots: false, wide: true });
  }
  const labels = [
    { x: 176, y: 94, t: 'Le Juge', c: '' }, { x: 92, y: 198, t: 'Procureur', c: 'red' }, { x: 190, y: 198, t: 'Défense', c: 'blue' }, { x: 79, y: 96, t: 'Dossier', c: '' },
    ...(jurors?.length ? [{ x: 295, y: 66, t: 'Le jury', c: '' }] : []),
  ];

  return (
    <div className="stage" ref={wrap}>
      <div className="stageBox" style={{ width: W * scale, height: H * scale }}>
        <canvas ref={cv} width={W} height={H} style={{ width: W * scale, height: H * scale }}
          onPointerMove={(e) => { hover.current = pos(e); (e.currentTarget as HTMLElement).style.cursor = hover.current ? 'pointer' : 'default'; }}
          onPointerLeave={() => { hover.current = null; }}
          onClick={(e) => { const id = pos(e); useCourt.getState().select(id === selected ? null : id); }} />
        {labels.map((l) => <span key={l.t} className={`tag ${l.c}`} style={{ left: l.x * scale, top: l.y * scale }}>{l.t}</span>)}
        {bubbles.map((b) => (
          <div key={b.id} className={`bubble ${b.dots ? 'dots' : ''} ${b.wide ? 'wide' : ''}`} style={{ left: Math.max(90, Math.min(W * scale - 90, b.x * scale)), top: b.y * scale }}>
            <b>{b.id === 'jury' ? 'Le jury' : ACTOR_NAMES[b.id]}</b> {b.dots ? <>{b.text}<i>.</i><i>.</i><i>.</i></> : b.text}
          </div>
        ))}
        {verdict && !verdict.quiet && phase === 'done' && (
          <div className={`stamp ${verdict.result}`} key={verdict.guilty + '-' + verdict.notGuilty}>
            {verdict.result === 'GUILTY' ? 'COUPABLE' : verdict.result === 'NOT_GUILTY' ? 'NON COUPABLE' : 'JURY PARTAGÉ'}
            <small>{verdict.guilty} contre {verdict.notGuilty}</small>
          </div>
        )}
        {!trial && <div className="hint">La salle est vide.<br />Écris ton idée à droite, et ouvre le procès.</div>}
      </div>
    </div>
  );
}
