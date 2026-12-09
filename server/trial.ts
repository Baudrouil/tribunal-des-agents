// Le déroulé d'un procès, comme le skill « court » : ouverture, réplique, jury, juge.
// Chaque personnage est un appel à Claude qui ne voit que le dossier. Tout est écrit dans le dossier du procès.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseVote, seatJurors, ACTOR_NAMES } from '../shared/protocol.ts';
import type { Juror, ServerMsg, Stage, VoteInfo } from '../shared/protocol.ts';
import { ask } from './claude.ts';

const CHARGE = "L'idée échoue telle qu'elle est décrite : il ne faut pas la lancer comme ça.";
const WAVE = 6;

export function head(caseText: string, extra = '') {
  return `Tu fais partie d'un procès. Tu ne vois pas la conversation de l'utilisateur : tout ce que tu sais est dans ce dossier. Appuie-toi seulement sur ce qui y figure. N'invente jamais de faits, de chiffres, de citations ni de sources. Quand le dossier ne dit rien, dis ce qui manque et pourquoi ça compte. Réponds en français, en tutoyant l'accusé quand tu t'adresses à lui, sans introduction ni formule de politesse : seulement ce qui est demandé.\n\nL'ACCUSATION : ${CHARGE}\n\nLE DOSSIER :\n"""\n${caseText}\n"""\n${extra}`;
}

const briefs = {
  prosecution: (c: string) => head(c) + `\nTu es le PROCUREUR. Construis le dossier le plus solide, et honnête, pour montrer que l'accusation tient.\n- 3 à 5 charges numérotées. Chacune nomme une façon concrète dont l'idée échoue, la preuve tirée du dossier (cite-la), et ce que ça coûterait si tu as raison.\n- Attaque l'idée telle que l'utilisateur l'a écrite, jamais une version plus faible.\n- Pas d'insultes, pas de précautions, pas d'éloges. 350 mots maximum.`,
  defense: (c: string) => head(c) + `\nTu es l'AVOCATE DE LA DÉFENSE. Construis le dossier le plus solide, et honnête, pour montrer que l'accusation NE tient PAS : l'idée peut aller de l'avant comme décrite.\n- 3 à 5 points numérotés. Chacun nomme une force concrète, la preuve tirée du dossier (cite-la), et pourquoi elle l'emporte sur l'objection évidente.\n- Défends l'idée telle que l'utilisateur l'a écrite. Si une partie est indéfendable, concède-la en une ligne au lieu de l'enjoliver.\n- 350 mots maximum.`,
  rebuttal: (c: string, side: 'prosecution' | 'defense', other: string) => head(c) + `\nTu es ${side === 'prosecution' ? 'le PROCUREUR' : "l'AVOCATE DE LA DÉFENSE"}. Voici la plaidoirie de l'autre camp :\n"""\n${other}\n"""\n\nRéponds à chacun de ses points dans l'ordre : dis s'il tient ou non, et pourquoi, en une ou deux phrases. Termine par le seul point sur lequel le jury doit trancher. 250 mots maximum.`,
  juror: (c: string, name: string, lens: string, n: number, total: number, record: string) => head(c, `\nLES PLAIDOIRIES :\n"""\n${record}\n"""\n`) + `\nTu es le JURÉ ${n} sur ${total} : ${name}. ${lens}\n\nDécide tout seul : tu ne verras jamais les autres jurés. Tu ne dois rien à l'idée. Voter pour elle par gentillesse, ou contre elle pour faire le dur, est un outrage à la cour. Juge-la à travers tes propres yeux, tels que décrits ci-dessus.\n\nÉcris exactement ces quatre lignes, rien d'autre :\n\nVOTE: COUPABLE ou NON COUPABLE\nRAISON: une phrase, avec ta propre voix\nFAIT DÉCISIF: le seul fait du dossier qui a tranché\nJE CHANGERAIS DE VOTE SI: le seul changement qui te ferait voter dans l'autre sens`,
  judge: (c: string, record: string, votes: string, count: string) => head(c, `\nLES PLAIDOIRIES :\n"""\n${record}\n"""\n\nLES VOTES DU JURY :\n"""\n${votes}\n"""\n\nLe décompte : ${count}\n`) + `\nTu es le JUGE. Le jury a voté et tu ne peux pas casser son vote. Écris ces sections, simplement, pour quelqu'un qui n'a jamais vu un tribunal :\n\n## Les charges retenues\nLes 3 objections les plus citées par les jurés, chacune en une phrase, avec le nombre de jurés qui s'y sont appuyés.\n\n## Ce que la défense a bien vu\nLes 2 points les plus forts en faveur de l'idée.\n\n## Conditions pour être acquitté\nLes 3 changements précis qui feraient basculer le plus de votes, construits à partir des lignes « JE CHANGERAIS DE VOTE SI ». Chacun doit être faisable cette semaine.\n\n## La sentence\nUn court paragraphe, avec la voix d'un juge : ce que l'utilisateur doit faire maintenant.\n\n250 mots maximum. Ne répète pas le décompte : il est affiché au-dessus de ton jugement.`,
};

export interface RunOpts {
  bin: string; folder: string; caseText: string; jury: number; jurors?: Juror[]; model?: string;
  emit: (m: ServerMsg) => void; signal: AbortSignal;
}

export interface TrialContext { caseText: string; record: string; voteLines: string; count: string; judgeText: string; jurors: Juror[]; folder: string }

export async function runTrial(o: RunOpts): Promise<TrialContext> {
  const { bin, folder, caseText, emit, signal } = o;
  const jurors = o.jurors ?? seatJurors(o.jury);
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, 'dossier.md'), caseText + '\n');
  const texts = new Map<string, string>();

  const job = async (actor: string, stage: Stage, prompt: string): Promise<string | null> => {
    emit({ type: 'work', actor, stage });
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text = await ask({ bin, cwd: folder, prompt, model: o.model, signal });
        const vote: VoteInfo | undefined = stage === 'jury' ? (parseVote(text) ?? undefined) : undefined;
        if (stage === 'jury' && !vote) throw new Error('Vote illisible');
        texts.set(`${stage}/${actor}`, text);
        await mkdir(path.join(folder, stage), { recursive: true });
        await writeFile(path.join(folder, stage, `${actor}.md`), text + '\n');
        emit({ type: 'speech', actor, stage, text, vote });
        return text;
      } catch (e) {
        if (signal.aborted) throw e;
        if (attempt === 1) emit({ type: 'fail', actor, stage, error: e instanceof Error ? e.message : String(e) });
      }
    }
    return null;
  };

  // 1. les plaidoiries d'ouverture, en même temps
  emit({ type: 'phase', phase: 'opening' });
  await Promise.all([job('prosecution', 'opening', briefs.prosecution(caseText)), job('defense', 'opening', briefs.defense(caseText))]);
  const op = texts.get('opening/prosecution') ?? '(absente)'; const od = texts.get('opening/defense') ?? '(absente)';

  // 2. la réplique
  emit({ type: 'phase', phase: 'rebuttal' });
  await Promise.all([job('prosecution', 'rebuttal', briefs.rebuttal(caseText, 'prosecution', od)), job('defense', 'rebuttal', briefs.rebuttal(caseText, 'defense', op))]);
  const rp = texts.get('rebuttal/prosecution') ?? '(absente)'; const rd = texts.get('rebuttal/defense') ?? '(absente)';
  const record = `PROCUREUR, ouverture :\n${op}\n\nAVOCATE DE LA DÉFENSE, ouverture :\n${od}\n\nPROCUREUR, réplique :\n${rp}\n\nAVOCATE DE LA DÉFENSE, réplique :\n${rd}`;

  // 3. le jury, par vagues de 6, chacun seul
  emit({ type: 'phase', phase: 'jury' });
  const votes = new Map<string, VoteInfo | null>();
  for (let i = 0; i < jurors.length; i += WAVE) {
    await Promise.all(jurors.slice(i, i + WAVE).map(async (j, k) => {
      const text = await job(j.id, 'jury', briefs.juror(caseText, j.name, j.lens, i + k + 1, jurors.length, record));
      votes.set(j.id, text ? parseVote(text) : null);
    }));
  }
  const guilty = [...votes.values()].filter((v) => v?.vote === 'GUILTY').length;
  const notGuilty = [...votes.values()].filter((v) => v?.vote === 'NOT_GUILTY').length;
  const noVote = jurors.length - guilty - notGuilty;
  const result = guilty > notGuilty ? 'GUILTY' : notGuilty > guilty ? 'NOT_GUILTY' : 'HUNG';

  // 4. le juge
  emit({ type: 'phase', phase: 'judge' });
  const voteLines = jurors.map((j) => { const v = votes.get(j.id); return `${j.name} : ${v ? (v.vote === 'GUILTY' ? 'COUPABLE' : 'NON COUPABLE') : 'PAS DE VOTE'}${v ? ` | ${v.reason} | Décisif : ${v.fact} | Changerait si : ${v.flip}` : ''}`; }).join('\n');
  const count = `${guilty} coupable, ${notGuilty} non coupable${noVote ? `, ${noVote} sans vote` : ''}`;
  const judgeText = await job('judge', 'judge', briefs.judge(caseText, record, voteLines, count));

  const label = result === 'GUILTY' ? 'COUPABLE' : result === 'NOT_GUILTY' ? 'NON COUPABLE' : 'JURY PARTAGÉ';
  await writeFile(path.join(folder, 'VERDICT.md'), `# Verdict : ${label} (${count})\n\n## Le dossier\n${caseText}\n\n## Les jurés\n${jurors.map((j) => `- **${ACTOR_NAMES[j.id]}** : ${voteLines.split('\n')[jurors.indexOf(j)]!.split(' : ').slice(1).join(' : ')}`).join('\n')}\n\n${judgeText ?? ''}\n`);
  emit({ type: 'verdict', guilty, notGuilty, noVote, result, folder });
  emit({ type: 'phase', phase: 'done' });
  return { caseText, record, voteLines, count, judgeText: judgeText ?? '(pas de jugement)', jurors, folder };
}
