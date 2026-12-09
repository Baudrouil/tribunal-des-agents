import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ACTOR_NAMES, type Phase } from '../../shared/protocol.ts';
import { closeTrial, retrial, say, startDemo, startTrial, stopTrial } from '../net/link.ts';
import { useCourt, voteOf } from '../state/store.ts';
import { Md, short, tilde } from './format.tsx';

const STEPS: { id: Phase; label: string }[] = [{ id: 'opening', label: 'Ouverture' }, { id: 'rebuttal', label: 'Réplique' }, { id: 'jury', label: 'Délibéré' }, { id: 'judge', label: 'Jugement' }];
const ORDER: Phase[] = ['idle', 'opening', 'rebuttal', 'jury', 'judge', 'done'];
const EXAMPLES = [
  "Quitter mon CDI pour lancer une marque de café en ligne. J'ai 15 000 € d'économies, 200 abonnés sur Instagram, et je vendrais le sachet 14 €.",
  "Réécrire toute mon application en Rust parce que c'est plus rapide. Elle a 300 utilisateurs et tourne bien aujourd'hui.",
  "Ce post LinkedIn fera plus d'engagement que d'habitude : « J'ai viré mon équipe et je suis passé à l'IA ». Mes posts font 40 likes en moyenne.",
];

export function Panel() {
  const s = useCourt(useShallow((x) => ({ conn: x.conn, claude: x.claude, trial: x.trial, phase: x.phase, speeches: x.speeches, working: x.working, failed: x.failed, verdict: x.verdict, error: x.error, selected: x.selected })));
  const [text, setText] = useState('');
  const [jury, setJury] = useState(6);
  const vref = useRef<HTMLElement>(null);
  useEffect(() => { if (s.verdict) vref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [s.verdict]);
  const running = !!s.trial && s.phase !== 'done' && s.phase !== 'idle' && !s.error;
  const live = s.conn === 'open' && !!s.claude;
  const n = s.trial?.jurors.length ?? 0;
  const guilty = s.trial?.jurors.filter((j) => voteOf(s.speeches, j.id)?.vote === 'GUILTY').length ?? 0;
  const notGuilty = s.trial?.jurors.filter((j) => voteOf(s.speeches, j.id)?.vote === 'NOT_GUILTY').length ?? 0;

  return (
    <aside className="panel">
      {!s.trial || s.error ? (
        <section className="card">
          <h2>Ton idée est en procès</h2>
          <p className="muted">Décris-la comme si le jury ne savait rien. Il ne connaît que ce que tu écris : chiffres, budget, ce que tu as déjà essayé.</p>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={8000} placeholder="Ex. : Quitter mon job pour vendre des bougies sur Etsy. J'ai 8 000 € d'économies et 40 ventes…" />
          <div className="examples">{EXAMPLES.map((e, i) => <button key={i} className="chip" onClick={() => setText(e)}>Exemple {i + 1}</button>)}</div>
          <div className="row">
            <span className="lbl">Jurés</span>
            <div className="seg">{[3, 6, 12].map((k) => <button key={k} className={jury === k ? 'on' : ''} onClick={() => setJury(k)}>{k}</button>)}</div>
            <span className="muted small">{jury + 5} appels à Claude</span>
          </div>
          {s.error && <p className="err">{s.error}</p>}
          <button className="go" disabled={!live || text.trim().length < 10} onClick={() => startTrial(text, jury)}>Ouvrir le procès</button>
          <button className="ghost" onClick={() => startDemo(jury)}>Voir un procès d'exemple (gratuit)</button>
          <p className="muted small status">
            {s.conn !== 'open' ? 'Connexion au serveur…' : s.claude ? `Claude Code ${s.claude} est prêt. Un vrai procès utilise ton abonnement.` : "Claude Code est introuvable : seule la démo est disponible."}
          </p>
        </section>
      ) : (
        <>
          <section className="card">
            <div className="between"><h2>{s.trial.demo ? 'Procès d’exemple' : 'Le procès'}</h2>
              {running ? <button className="ghost sm" onClick={stopTrial}>Arrêter</button> : <button className="ghost sm" onClick={closeTrial}>Nouveau procès</button>}</div>
            <p className="case" onClick={() => useCourt.getState().select('case')}>{short(s.trial.caseText, 220)}</p>
            <ol className="steps">{STEPS.map((st) => { const i = ORDER.indexOf(st.id); const cur = ORDER.indexOf(s.phase); return <li key={st.id} className={cur === i ? 'now' : cur > i ? 'done' : ''}>{st.label}</li>; })}</ol>
          </section>

          <section className="card">
            <div className="between"><h3>Les jurés</h3><span className="muted small">{guilty + notGuilty} / {n} ont voté</span></div>
            <div className="bal" aria-label="Décompte des votes">
              <i className="g" style={{ width: `${(guilty / Math.max(n, 1)) * 100}%` }} /><i className="n" style={{ width: `${(notGuilty / Math.max(n, 1)) * 100}%` }} />
            </div>
            <div className="legend"><span><b className="dot r" />Coupable : {guilty}</span><span><b className="dot v" />Non coupable : {notGuilty}</span></div>
            <ul className="jurors">
              {s.trial.jurors.map((j) => { const v = voteOf(s.speeches, j.id); const w = s.working[j.id];
                return (
                  <li key={j.id} className={s.selected === j.id ? 'sel' : ''} onClick={() => useCourt.getState().select(s.selected === j.id ? null : j.id)}>
                    <b className="chipc" style={{ background: j.color }} /><span className="nm">{j.name}</span>
                    <span className={`vote ${v ? v.vote : w ? 'wait' : ''}`}>{v ? (v.vote === 'GUILTY' ? 'Coupable' : 'Non coupable') : s.failed[`jury/${j.id}`] ? 'Absent' : w ? 'réfléchit…' : '·'}</span>
                    {v && <span className="why">{v.reason}</span>}
                  </li>);
              })}
            </ul>
          </section>
        </>
      )}

      {s.trial && <Detail />}
      {s.trial && s.phase === 'done' && !s.trial.demo && <Chat />}

      {s.verdict && s.trial && (
        <section ref={vref} className={`card verdict ${s.verdict.result}`}>
          <h3>Verdict</h3>
          <div className="vline">{s.verdict.result === 'GUILTY' ? 'COUPABLE' : s.verdict.result === 'NOT_GUILTY' ? 'NON COUPABLE' : 'JURY PARTAGÉ'}<small>{s.verdict.guilty} contre {s.verdict.notGuilty}{s.verdict.noVote ? `, ${s.verdict.noVote} sans vote` : ''}</small></div>
          <p className="muted small">{s.verdict.result === 'GUILTY' ? "L'idée ne tient pas telle qu'elle est décrite." : s.verdict.result === 'NOT_GUILTY' ? "L'idée peut aller de l'avant telle qu'elle est décrite." : "Le jury n'a pas su trancher."}</p>
          {s.speeches['judge/judge'] && <Md text={s.speeches['judge/judge'].text} />}
          {!s.trial.demo && <p className="muted small">Dossier complet : {tilde(s.verdict.folder)}</p>}
        </section>
      )}
    </aside>
  );
}

/** Ce que dit le personnage sur lequel on a cliqué, en entier. */
function Detail() {
  const { selected, speeches, trial, failed } = useCourt(useShallow((x) => ({ selected: x.selected, speeches: x.speeches, trial: x.trial, failed: x.failed })));
  if (!selected || !trial) return null;
  const sp = (st: string) => speeches[`${st}/${selected}`];
  const parts = selected === 'case' ? [{ t: "Le dossier de l'accusé", x: trial.caseText }]
    : selected === 'prosecution' || selected === 'defense' ? [{ t: 'Plaidoirie', x: sp('opening')?.text }, { t: 'Réplique', x: sp('rebuttal')?.text }]
    : selected === 'judge' ? [{ t: 'Jugement', x: sp('judge')?.text }]
    : (() => { const v = sp('jury')?.vote; return [{ t: 'Son vote', x: v ? `**${v.vote === 'GUILTY' ? 'Coupable' : 'Non coupable'}.** ${v.reason}\n\n**Fait décisif :** ${v.fact}\n\n**Changerait de vote si :** ${v.flip}` : undefined }, { t: 'Son regard', x: trial.jurors.find((j) => j.id === selected)?.lens }]; })();
  return (
    <section className="card detail">
      <div className="between"><h3>{selected === 'case' ? 'Le dossier' : ACTOR_NAMES[selected]}</h3><button className="ghost sm" onClick={() => useCourt.getState().select(null)}>Fermer</button></div>
      {parts.map((p) => p.x ? <div key={p.t}><h4>{p.t}</h4><Md text={p.x} /></div> : <p key={p.t} className="muted small">{p.t} : pas encore.</p>)}
      {Object.entries(failed).filter(([k]) => k.endsWith('/' + selected)).map(([k, e]) => <p key={k} className="err">{e}</p>)}
    </section>
  );
}

/** Continuer à parler du même procès : poser une question à quelqu'un, ou rejuger avec un changement. */
function Chat() {
  const { trial, selected, chat, thinking, claude } = useCourt(useShallow((x) => ({ trial: x.trial, selected: x.selected, chat: x.chat, thinking: x.thinking, claude: x.claude })));
  const [text, setText] = useState('');
  const [to, setTo] = useState('judge');
  const end = useRef<HTMLDivElement>(null);
  // cliquer sur un personnage dans la salle, c'est choisir à qui on parle
  useEffect(() => { if (selected && selected !== 'case') setTo(selected); }, [selected]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.length, thinking]);
  if (!trial) return null;
  const ready = !!claude && !thinking && text.trim().length >= 3;
  const who = (id: string) => (id === 'all' ? 'tout le tribunal' : ACTOR_NAMES[id] ?? id);
  return (
    <section className="card chat">
      <h3>Continuer la discussion</h3>
      <p className="muted small">Pose une question, contredis, ou dis ce que tu as changé. Chacun garde son rôle et son vote. Pour refaire voter tout le jury avec ton changement, clique sur « Rejuger ».</p>
      {chat.length > 0 && (
        <div className="thread">
          {chat.map((l, i) => (
            <div key={i} className={`msg ${l.from}`}>
              <b>{l.from === 'you' ? `Toi → ${who(l.actor)}` : l.from === 'actor' ? who(l.actor) : 'Tribunal'}</b>
              <Md text={l.text} />
            </div>
          ))}
          {thinking && <div className="msg actor"><b>{who(thinking)}</b><p className="muted">réfléchit…</p></div>}
          <div ref={end} />
        </div>
      )}
      <div className="row to"><label className="lbl" htmlFor="to">À qui ?</label>
        <select id="to" value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="judge">Le Juge</option><option value="prosecution">Le Procureur</option><option value="defense">L'Avocate de la défense</option>
          {trial.jurors.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
        </select></div>
      <textarea rows={3} value={text} maxLength={1500} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) { say(to, text.trim()); setText(''); } }}
        placeholder="Ex. : Et si je garde mon poste à mi-temps pendant 6 mois ?" />
      <button className="go" disabled={!ready} onClick={() => { say(to, text.trim()); setText(''); }}>Poser la question</button>
      <button className="ghost" disabled={!claude || !!thinking || text.trim().length < 5} onClick={() => { retrial(text.trim()); setText(''); }}>
        Rejuger avec ce changement ({trial.jurors.length + 5} appels)
      </button>
    </section>
  );
}
