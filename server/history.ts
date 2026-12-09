// Les anciens procès : chaque procès est un dossier (dossier.md, plaidoiries, votes, VERDICT.md, chat.json).
// On les liste, et on les rouvre dans l'état où on les avait laissés, pour continuer à discuter ou rejuger.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { JURORS, parseVote } from '../shared/protocol.ts';
import type { Juror, ServerMsg, Stage, TrialSummary, VoteInfo } from '../shared/protocol.ts';
import type { Turn } from './chat.ts';
import type { TrialContext } from './trial.ts';

const ID = /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d)(?:-(\d+))?$/;

export function parseId(id: string): { at: string; round: number } | null {
  const m = ID.exec(id);
  if (!m) return null;
  const [d, t] = m[1]!.split('T');
  return { at: `${d}T${t!.replace(/-/g, ':')}Z`, round: m[2] ? Number(m[2]) : 1 };
}

async function read(p: string) { try { return (await readFile(p, 'utf8')).trim(); } catch { return null; } }

interface Loaded { caseText: string; jurors: Juror[]; votes: (VoteInfo | null)[]; texts: Record<string, string>; judge: string | null }

async function readTrial(dir: string): Promise<Loaded | null> {
  const caseText = await read(path.join(dir, 'dossier.md'));
  if (!caseText || !(await read(path.join(dir, 'VERDICT.md')))) return null; // procès inachevé : on ne le garde pas
  const texts: Record<string, string> = {};
  for (const [stage, actor] of [['opening', 'prosecution'], ['opening', 'defense'], ['rebuttal', 'prosecution'], ['rebuttal', 'defense']] as const) texts[`${stage}/${actor}`] = (await read(path.join(dir, stage, `${actor}.md`))) ?? '(absente)';
  const jurors: Juror[] = []; const votes: (VoteInfo | null)[] = [];
  for (const j of JURORS) {
    const t = await read(path.join(dir, 'jury', `${j.id}.md`));
    if (t === null) continue;
    jurors.push(j); texts[`jury/${j.id}`] = t; votes.push(parseVote(t));
  }
  return { caseText, jurors, votes, texts, judge: await read(path.join(dir, 'judge', 'judge.md')) };
}

function tally(votes: (VoteInfo | null)[]) {
  const guilty = votes.filter((v) => v?.vote === 'GUILTY').length;
  const notGuilty = votes.filter((v) => v?.vote === 'NOT_GUILTY').length;
  return { guilty, notGuilty, noVote: votes.length - guilty - notGuilty, result: (guilty > notGuilty ? 'GUILTY' : notGuilty > guilty ? 'NOT_GUILTY' : 'HUNG') as 'GUILTY' | 'NOT_GUILTY' | 'HUNG' };
}

export async function listTrials(root: string): Promise<TrialSummary[]> {
  let names: string[] = [];
  try { names = await readdir(root); } catch { return []; }
  const out: TrialSummary[] = [];
  for (const id of names.filter((n) => ID.test(n)).sort().reverse().slice(0, 60)) {
    const meta = parseId(id)!; const t = await readTrial(path.join(root, id));
    if (!t) continue;
    const c = tally(t.votes);
    out.push({ id, at: meta.at, round: meta.round, caseText: t.caseText.split('\n')[0]!.slice(0, 220), jury: t.jurors.length, guilty: c.guilty, notGuilty: c.notGuilty, result: c.result });
  }
  return out;
}

export interface Opened { msgs: ServerMsg[]; ctx: TrialContext; chat: ServerMsg[]; history: Map<string, Turn[]>; round: number }

export async function loadTrial(root: string, id: string): Promise<Opened | null> {
  const meta = parseId(id); if (!meta) return null;
  const dir = path.join(root, id);
  const t = await readTrial(dir); if (!t) return null;
  const c = tally(t.votes);
  const msgs: ServerMsg[] = [{ type: 'trial', trial: { id, caseText: t.caseText, jurors: t.jurors, demo: false, round: meta.round, restored: true } }];
  const stage = (st: Stage, actor: string, vote?: VoteInfo) => { const text = t.texts[`${st}/${actor}`]; if (text) msgs.push({ type: 'speech', actor, stage: st, text, vote, quiet: true }); };
  stage('opening', 'prosecution'); stage('opening', 'defense'); stage('rebuttal', 'prosecution'); stage('rebuttal', 'defense');
  t.jurors.forEach((j, i) => stage('jury', j.id, t.votes[i] ?? undefined));
  if (t.judge) msgs.push({ type: 'speech', actor: 'judge', stage: 'judge', text: t.judge, quiet: true });
  const folder = path.join(root, id);
  msgs.push({ type: 'phase', phase: 'done' }, { type: 'verdict', guilty: c.guilty, notGuilty: c.notGuilty, noVote: c.noVote, result: c.result, folder, quiet: true });

  const voteLines = t.jurors.map((j, i) => { const v = t.votes[i]; return `${j.name} : ${v ? (v.vote === 'GUILTY' ? 'COUPABLE' : 'NON COUPABLE') : 'PAS DE VOTE'}${v ? ` | ${v.reason} | Décisif : ${v.fact} | Changerait si : ${v.flip}` : ''}`; }).join('\n');
  const record = `PROCUREUR, ouverture :\n${t.texts['opening/prosecution']}\n\nAVOCATE DE LA DÉFENSE, ouverture :\n${t.texts['opening/defense']}\n\nPROCUREUR, réplique :\n${t.texts['rebuttal/prosecution']}\n\nAVOCATE DE LA DÉFENSE, réplique :\n${t.texts['rebuttal/defense']}`;
  const count = `${c.guilty} coupable, ${c.notGuilty} non coupable${c.noVote ? `, ${c.noVote} sans vote` : ''}`;
  const ctx: TrialContext = { caseText: t.caseText, record, voteLines, count, judgeText: t.judge ?? '(pas de jugement)', jurors: t.jurors, folder };

  // la discussion déjà tenue (chat.json), et ce que chaque personnage a déjà répondu
  let chat: ServerMsg[] = [];
  try { chat = JSON.parse((await read(path.join(dir, 'chat.json'))) ?? '[]'); } catch { chat = []; }
  chat = chat.filter((m) => m.type === 'ask' || m.type === 'reply' || m.type === 'chatError');
  const history = new Map<string, Turn[]>(); const pending = new Map<string, string>();
  for (const m of chat) {
    if (m.type === 'ask') pending.set(m.actor, m.text);
    else if (m.type === 'reply' && pending.has(m.actor)) { history.set(m.actor, [...(history.get(m.actor) ?? []), { q: pending.get(m.actor)!, a: m.text }]); pending.delete(m.actor); }
  }
  for (const m of chat) msgs.push(m.type === 'reply' ? { ...m, quiet: true } : m);
  return { msgs, ctx, chat, history, round: meta.round };
}
