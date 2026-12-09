// Un procès enregistré, rejoué sans rien dépenser : la même mise en scène que le vrai, avec un texte écrit d'avance.
import { seatJurors } from '../../shared/protocol.ts';
import type { ServerMsg, VoteValue } from '../../shared/protocol.ts';

const CASE = "Quitter mon CDI d'infirmière pour vendre des bougies faites main sur Etsy à plein temps. J'ai 8 000 € d'économies, 40 ventes en 3 mois (panier moyen 22 €), et mes charges fixes sont de 1 900 € par mois. Je fais tout moi-même : fabrication, photos, envois.";

const OPEN_P = "1. **Le chiffre d'affaires ne paie pas le loyer.** 40 ventes à 22 € en 3 mois font environ 300 € par mois, pour 1 900 € de charges. Il faudrait multiplier les ventes par six avant de se verser un salaire.\n2. **Tu as 4 mois de réserve, pas plus.** 8 000 € divisés par 1 900 € : le compte est à zéro en un peu plus de 4 mois, sans aucun imprévu.\n3. **Rien ne prouve que ça passe à l'échelle.** 40 ventes viennent peut-être d'amis et de la famille. Le dossier ne dit pas d'où viennent les clients.\n4. **Tu fais tout toi-même.** Fabrication, photos et envois : chaque vente de plus mange ton temps, donc le plafond est vite atteint.";
const OPEN_D = "1. **Le métier d'infirmière te laisse une porte de sortie.** Le métier recrute : si ça échoue, tu retrouves un poste en quelques semaines.\n2. **40 ventes en 3 mois, c'est déjà un signal.** Pour un projet lancé à côté d'un emploi, avec peu de temps, c'est un début réel.\n3. **Le produit est simple et la marge probable bonne.** Une bougie coûte peu à fabriquer, et un panier moyen de 22 € laisse de la place.\n4. Concession : le dossier ne montre pas encore de plan pour passer de 300 € à 1 900 € par mois.";
const REB_P = "1. Le métier de repli : vrai, mais ça ne change pas le fait que l'idée telle que décrite coûte ses économies.\n2. Les 40 ventes : un signal, mais trop faible pour parier un salaire dessus.\n3. La marge : aucun coût de revient n'est donné, on ne peut pas la vérifier.\n\nPoint à trancher : une personne peut-elle vivre de ça **avec ce plan-là**, pas avec un autre ?";
const REB_D = "1. La réserve de 4 mois : courte, mais ce n'est pas du tout-ou-rien, le plan peut être corrigé en route.\n2. L'origine des clients : le dossier ne la précise pas, mais ne dit pas non plus que ce sont des proches.\n3. Le travail seul : vrai, c'est le vrai plafond.\n\nPoint à trancher : le plan peut-il devenir « à mi-temps d'abord » au lieu de « tout d'un coup » ?";

const REASONS: [VoteValue, string, string, string][] = [
  ['GUILTY', "Je ne vois pas d'où viendrait l'argent des 1 600 € qui manquent chaque mois.", "300 € de ventes par mois pour 1 900 € de charges", "Un revenu mensuel prouvé d'au moins 1 200 €"],
  ['GUILTY', "Je ne l'achèterais pas : il y a mille bougies pareilles et rien ne me dit pourquoi celle-ci.", "Aucun élément qui distingue ces bougies des autres", "Une raison claire de choisir ces bougies"],
  ['GUILTY', "Je copierais le plus vendeur de ses modèles en une semaine, avec ma propre marque.", "Pas de marque, pas de fournisseur exclusif", "Un produit ou une marque difficile à copier"],
  ['GUILTY', "L'espoir remplace la preuve : 40 ventes, ce n'est pas un marché démontré.", "On ne sait pas qui a acheté", "Les clients identifiés : combien reviennent ?"],
  ['NOT_GUILTY', "Franchement, c'est mignon et elle a déjà vendu, donc des gens aiment.", "40 ventes sans pub", "Rien : je voterais pareil"],
  ['GUILTY', "Tout dépend d'elle seule : fabriquer, photographier, expédier. Ça casse dès la 100e commande.", "Elle fait tout elle-même", "Un plan d'automatisation ou d'aide"],
  ['GUILTY', "Un mois creux et la trésorerie est à sec : la première saison sans commande la met à terre.", "4 mois de réserve, sans marge d'erreur", "Un an de réserve, ou un temps partiel conservé"],
  ['GUILTY', "40 ventes ne permettent pas de conclure : sur ce genre d'essai, la plupart s'arrêtent là.", "Échantillon minuscule", "Au moins 300 ventes sur 6 mois"],
  ['NOT_GUILTY', "Elle a un métier sûr et un filet : le risque pour sa famille reste limité.", "Métier d'infirmière, facile à retrouver", "Une baisse du revenu du foyer de plus de 30 %"],
  ['GUILTY', "Je ne mettrais pas un euro dans ça tel que c'est décrit, sans chiffre de marge.", "Aucun coût de revient donné", "Un tableau de marge par produit"],
  ['NOT_GUILTY', "La photo et la marque peuvent se travailler vite : le produit est compréhensible.", "Produit simple et clair", "Un site illisible"],
  ['GUILTY', "Elle n'a rien dit des normes de sécurité des bougies ni de son statut d'entrepreneuse.", "Aucune mention du statut ni des normes", "Un statut légal et une assurance"],
];

const JUDGE = "## Les charges retenues\n1. L'écart entre 300 € de ventes et 1 900 € de charges : cité par 9 jurés sur 12.\n2. Une réserve de 4 mois sans marge d'erreur : cité par 6 jurés.\n3. Une seule personne qui fait tout, donc un plafond vite atteint : cité par 5 jurés.\n\n## Ce que la défense a bien vu\n- Le métier d'infirmière offre un vrai filet de sécurité.\n- 40 ventes sans publicité montrent un début d'intérêt.\n\n## Conditions pour être acquitté\n1. Garder ton poste à temps partiel jusqu'à ce que les ventes couvrent au moins la moitié de tes charges.\n2. Calculer ta marge par bougie et la montrer.\n3. Identifier d'où viennent tes clients, et prouver que certains reviennent.\n\n## La sentence\nTu n'as pas à renoncer à ton idée. Renonce seulement au « tout d'un coup ». Passe à mi-temps, prouve 1 000 € par mois, puis reviens plaider.";

export function playDemo(apply: (m: ServerMsg) => void, juryN: number, done: () => void) {
  const jurors = seatJurors(juryN);
  const timers: number[] = [];
  let at = 0;
  const when = (ms: number, m: ServerMsg) => { at += ms; timers.push(window.setTimeout(() => apply(m), at)); };
  when(0, { type: 'trial', trial: { id: 'demo', caseText: CASE, jurors, demo: true } });
  when(300, { type: 'phase', phase: 'opening' });
  when(200, { type: 'work', actor: 'prosecution', stage: 'opening' }); when(0, { type: 'work', actor: 'defense', stage: 'opening' });
  when(3200, { type: 'speech', actor: 'prosecution', stage: 'opening', text: OPEN_P });
  when(900, { type: 'speech', actor: 'defense', stage: 'opening', text: OPEN_D });
  when(800, { type: 'phase', phase: 'rebuttal' });
  when(100, { type: 'work', actor: 'prosecution', stage: 'rebuttal' }); when(0, { type: 'work', actor: 'defense', stage: 'rebuttal' });
  when(2800, { type: 'speech', actor: 'prosecution', stage: 'rebuttal', text: REB_P });
  when(700, { type: 'speech', actor: 'defense', stage: 'rebuttal', text: REB_D });
  when(800, { type: 'phase', phase: 'jury' });
  jurors.forEach((j) => when(j === jurors[0] ? 100 : 0, { type: 'work', actor: j.id, stage: 'jury' }));
  const order = jurors.map((_, i) => i).sort((a, b) => ((a * 7) % 11) - ((b * 7) % 11));
  order.forEach((i, k) => {
    const idx = Number(jurors[i]!.id.slice(-2)) - 1;
    const r = REASONS[idx]!;
    when(k === 0 ? 2400 : 450, { type: 'speech', actor: jurors[i]!.id, stage: 'jury', text: `VOTE: ${r[0] === 'GUILTY' ? 'COUPABLE' : 'NON COUPABLE'}`, vote: { vote: r[0], reason: r[1], fact: r[2], flip: r[3] } });
  });
  when(900, { type: 'phase', phase: 'judge' });
  when(100, { type: 'work', actor: 'judge', stage: 'judge' });
  when(3000, { type: 'speech', actor: 'judge', stage: 'judge', text: JUDGE });
  const votes = jurors.map((j) => REASONS[Number(j.id.slice(-2)) - 1]![0]);
  const guilty = votes.filter((v) => v === 'GUILTY').length; const notGuilty = votes.length - guilty;
  when(700, { type: 'verdict', guilty, notGuilty, noVote: 0, result: guilty > notGuilty ? 'GUILTY' : notGuilty > guilty ? 'NOT_GUILTY' : 'HUNG', folder: '(démo : rien n’est enregistré)' });
  when(100, { type: 'phase', phase: 'done' });
  timers.push(window.setTimeout(done, at + 50));
  return () => timers.forEach((t) => clearTimeout(t));
}
