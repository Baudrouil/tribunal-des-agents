// Tout ce que le serveur et le navigateur se disent, et les personnages du tribunal.

export type Stage = 'opening' | 'rebuttal' | 'jury' | 'judge';
export type Phase = 'idle' | Stage | 'done';
export type VoteValue = 'GUILTY' | 'NOT_GUILTY' | 'NO_VOTE';

export interface Juror { id: string; name: string; lens: string; color: string }

export interface VoteInfo { vote: VoteValue; reason: string; fact: string; flip: string }

export interface TrialInfo { id: string; caseText: string; jurors: Juror[]; demo: boolean; round?: number; restored?: boolean }

export interface TrialSummary { id: string; at: string; round: number; caseText: string; jury: number; guilty: number; notGuilty: number; result: 'GUILTY' | 'NOT_GUILTY' | 'HUNG' }

export type ServerMsg =
  | { type: 'hello'; claude: string | null; build: string }
  | { type: 'trial'; trial: TrialInfo }
  | { type: 'phase'; phase: Phase }
  | { type: 'work'; actor: string; stage: Stage }
  | { type: 'speech'; actor: string; stage: Stage; text: string; vote?: VoteInfo; quiet?: boolean }
  | { type: 'fail'; actor: string; stage: Stage; error: string }
  | { type: 'verdict'; guilty: number; notGuilty: number; noVote: number; result: 'GUILTY' | 'NOT_GUILTY' | 'HUNG'; folder: string; quiet?: boolean }
  | { type: 'ask'; actor: string; text: string }
  | { type: 'thinking'; actor: string }
  | { type: 'reply'; actor: string; text: string; quiet?: boolean }
  | { type: 'trials'; list: TrialSummary[] }
  | { type: 'chatError'; actor: string; message: string }
  | { type: 'error'; message: string };

export type ClientMsg =
  | { type: 'start'; caseText: string; jury: number }
  | { type: 'say'; to: string; text: string }
  | { type: 'retrial'; update: string }
  | { type: 'history' }
  | { type: 'open'; id: string }
  | { type: 'stop' };

/** Les 12 jurés : chacun regarde l'affaire à travers ses propres yeux. */
export const JURORS: Juror[] = [
  { id: 'juror-01', name: 'Le Comptable', color: '#3ddc97', lens: "Tu suis l'argent. Tu te méfies de tout chiffre sans source, et tu veux savoir qui paie, combien, et quand." },
  { id: 'juror-02', name: 'La Cliente novice', color: '#ff8fb1', lens: "Tu n'avais jamais entendu parler de ça avant aujourd'hui. Est-ce que tu l'achèterais, l'utiliserais ou y croirais vraiment, cette semaine, à ce prix, plutôt que ce que tu fais déjà ?" },
  { id: 'juror-03', name: 'Le Concurrent', color: '#ff6a4a', lens: "Tu diriges l'entreprise qui serait en concurrence avec cette idée. Si tu la voyais demain, comment la battrais-tu, la copierais-tu ou l'ignorerais-tu ?" },
  { id: 'juror-04', name: 'La Juge retraitée', color: '#b08bff', lens: "Tu tiens à la charge de la preuve. Les preuves sont-elles vraiment dans le dossier, ou est-ce de l'espoir déguisé en fait ?" },
  { id: 'juror-05', name: "L'Ado", color: '#ffd23d', lens: "Tu es franc et tu t'ennuies vite. Est-ce que quelqu'un s'y intéresserait, en parlerait, ou reviendrait la semaine prochaine ?" },
  { id: 'juror-06', name: "L'Ingénieur", color: '#4aa8ff', lens: "Tu construis des choses. Est-ce faisable, ça marche-t-il dans la vraie vie, et qu'est-ce qui casse en premier quand ça grossit ?" },
  { id: 'juror-07', name: 'Le Patron de PME', color: '#ff9f43', lens: "Tu tiens un commerce depuis 20 ans. Qui fait le travail le lundi matin, d'où vient l'argent en attendant que ça paie, et que se passe-t-il un mois creux ?" },
  { id: 'juror-08', name: 'La Statisticienne', color: '#7ee0d9', lens: "Tu cherches les taux de base, les échantillons minuscules et le biais du survivant. À quelle fréquence un plan comme celui-ci marche-t-il vraiment ?" },
  { id: 'juror-09', name: 'Le Parent', color: '#c5e86c', lens: "Tu protèges le temps, l'argent et la sécurité de ta famille. Est-ce fiable, et est-ce que ça vaut le risque pour les proches ?" },
  { id: 'juror-10', name: "L'Investisseur", color: '#e6c36a', lens: "Tu pèses le gain contre le risque. Mettrais-tu ton propre argent là-dedans, exactement comme c'est décrit, et pourquoi ?" },
  { id: 'juror-11', name: 'La Designer', color: '#ff7ad9', lens: "Tu tiens à la clarté. Un inconnu comprendrait-il ce que c'est et pourquoi ça compte en cinq secondes ?" },
  { id: 'juror-12', name: "L'Avocat", color: '#9aa4ff', lens: "Tu cherches les pièges juridiques, réglementaires et de responsabilité que le dossier ne mentionne pas." },
];

export const ACTOR_NAMES: Record<string, string> = {
  judge: 'Le Juge', prosecution: 'Le Procureur', defense: "L'Avocate de la défense",
  ...Object.fromEntries(JURORS.map((j) => [j.id, j.name])),
};

/** Les jurés assis, selon la taille du jury (les mêmes pour tout le monde, bien répartis). */
export function seatJurors(n: number): Juror[] {
  const size = Math.max(3, Math.min(12, Math.round(n)));
  if (size >= 12) return JURORS;
  const picked: Juror[] = [];
  for (let i = 0; i < size; i++) picked.push(JURORS[Math.floor((i * 12) / size)]!);
  return picked;
}

export function parseVote(text: string): VoteInfo | null {
  const m = /^\s*\**VOTE\**\s*:\s*\**\s*(NON\s+COUPABLE|COUPABLE)/im.exec(text);
  if (!m) return null;
  const vote: VoteValue = /NON/i.test(m[1]!) ? 'NOT_GUILTY' : 'GUILTY';
  const field = (name: string) => {
    const f = new RegExp(`^\\s*\\**${name}\\**\\s*:\\s*(.+)$`, 'im').exec(text);
    return f ? f[1]!.trim().replace(/^\*+|\*+$/g, '').trim() : '';
  };
  return { vote, reason: field('RAISON'), fact: field('FAIT DÉCISIF'), flip: field('JE CHANGERAIS DE VOTE SI') };
}
