import { useEffect } from 'react';
import { closeTrial, openTrial } from '../net/link.ts';
import { useCourt } from '../state/store.ts';

const verdictLabel = { GUILTY: 'Coupable', NOT_GUILTY: 'Non coupable', HUNG: 'Jury partagé' };

/** La liste des anciens procès : on en choisit un, et on le retrouve tel qu'on l'avait laissé. */
export function History() {
  const open = useCourt((s) => s.showHistory);
  const trials = useCourt((s) => s.trials);
  const current = useCourt((s) => s.trial?.id);
  const busy = useCourt((s) => !!s.trial && s.phase !== 'done' && s.phase !== 'idle' && !s.error && !s.trial.demo);
  const close = () => useCourt.getState().setHistory(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;
  const fmt = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <div className="overlay" onClick={close}>
      <div className="modal" role="dialog" aria-label="Mes procès" onClick={(e) => e.stopPropagation()}>
        <div className="between"><h2>Mes procès</h2><button className="ghost sm" onClick={close}>Fermer</button></div>
        <p className="muted small">Clique sur un procès pour y retourner : tu retrouves les plaidoiries, les votes et la discussion, et tu peux continuer à parler ou rejuger.</p>
        {busy && <p className="err">Un procès est en cours : attends la fin pour en rouvrir un autre.</p>}
        {trials === null ? <p className="muted">Chargement…</p> : trials.length === 0 ? <p className="muted">Aucun procès pour l'instant. Le premier que tu termines apparaîtra ici.</p> : (
          <ul className="tlist">
            {trials.map((t) => (
              <li key={t.id}>
                <button disabled={busy} className={t.id === current ? 'cur' : ''} onClick={() => { if (t.id === current) close(); else openTrial(t.id); }}>
                  <span className="tmeta">{fmt(t.at)}{t.round > 1 ? ` · tour ${t.round}` : ''} · {t.jury} jurés</span>
                  <span className="tcase">{t.caseText}</span>
                  <span className={`vote ${t.result}`}>{verdictLabel[t.result]} · {t.guilty} contre {t.notGuilty}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="ghost" onClick={() => { closeTrial(); close(); }}>Nouveau procès</button>
      </div>
    </div>
  );
}
