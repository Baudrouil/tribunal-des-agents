// Continuer à parler avec le tribunal une fois le verdict rendu : un personnage répond à l'accusé,
// en gardant son rôle et son vote. Même principe que le procès : un appel à Claude, sans outil.
import { ACTOR_NAMES, JURORS } from '../shared/protocol.ts';
import { ask } from './claude.ts';
import { head, type TrialContext } from './trial.ts';

export interface Turn { q: string; a: string }

function persona(actor: string, c: TrialContext): string {
  if (actor === 'judge') return `Tu es le JUGE. Tu as rendu ce jugement :\n"""\n${c.judgeText}\n"""\nTu es posé, précis, et tu restes dans ton rôle.`;
  if (actor === 'prosecution') return "Tu es le PROCUREUR. Tu as plaidé que l'idée échoue telle que décrite. Tu restes combatif mais honnête.";
  if (actor === 'defense') return "Tu es l'AVOCATE DE LA DÉFENSE. Tu as plaidé que l'idée peut aller de l'avant. Tu restes combative mais honnête.";
  const j = JURORS.find((x) => x.id === actor)!;
  const line = c.voteLines.split('\n')[c.jurors.findIndex((x) => x.id === actor)] ?? '';
  return `Tu es ${j.name}, juré. ${j.lens}\nTon vote et tes raisons : ${line}`;
}

export function chatPrompt(actor: string, c: TrialContext, history: Turn[], question: string) {
  const past = history.length ? history.map((t) => `L'accusé : ${t.q}\nToi : ${t.a}`).join('\n\n') : '(rien encore)';
  return head(c.caseText, `\nLES PLAIDOIRIES :\n"""\n${c.record}\n"""\n\nLES VOTES DU JURY :\n"""\n${c.voteLines}\n"""\nLe décompte : ${c.count}\n`) +
    `\n${persona(actor, c)}\n\nLA CONVERSATION AVEC L'ACCUSÉ JUSQU'ICI :\n${past}\n\nL'accusé te dit maintenant :\n"""\n${question}\n"""\n\n` +
    "Réponds directement, avec ta propre voix, en 120 mots maximum, sans titre. Reste cohérent avec ton rôle et ton vote : tu ne changes d'avis que si l'accusé apporte un fait nouveau et précis, et dans ce cas tu le dis clairement. N'invente rien qui ne soit pas dans le dossier ou dans ce que l'accusé vient de dire. Si on te demande de refaire voter le jury, réponds qu'il faut cliquer sur « Rejuger avec ce changement ».";
}

export const validActor = (actor: string, c: TrialContext) => actor === 'judge' || actor === 'prosecution' || actor === 'defense' || c.jurors.some((j) => j.id === actor);
export { ACTOR_NAMES, ask };
