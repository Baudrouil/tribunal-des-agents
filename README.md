# Le Tribunal des agents

**Tu as une idée. Un tribunal d'agents IA la juge sous tes yeux.**

Le Tribunal des agents met ton idée en procès, dans une salle d'audience en pixel art. Un procureur cherche pourquoi elle va échouer,
une avocate la défend, un jury de 3 à 12 personnes très différentes vote, puis le juge rend son verdict et te dit quoi changer.
Ce ne sont pas des animations : chaque personnage est un vrai agent Claude Code, qui tourne sur ton ordinateur, avec ton abonnement.

![Le jury délibère : chaque juré vote seul, avec sa raison, après les plaidoiries du procureur et de la défense](docs/tribunal-deliberation.jpg)

Fait pour avoir un avis franc, pas un « super idée ! » de politesse. Gratuit et open source.

---

## L'installer en 2 minutes (sans savoir coder)

1. Il te faut [Claude Code](https://claude.com/claude-code), installé et connecté à ton compte.
2. Ouvre Claude Code et colle cette phrase :

   ```
   Installe et lance le Tribunal des agents : https://github.com/Baudrouil/tribunal-des-agents
   ```

3. Claude Code télécharge le tribunal, l'installe et le lance. Il s'ouvre dans ton navigateur, sur http://localhost:4849.

Les fois suivantes, dis simplement à Claude Code « Relance le Tribunal des agents ».

> **Pour Claude Code** (si on t'a donné ce lien) :
> 1. Vérifie que Node.js 22.18 ou plus récent est installé (`node -v`). Sinon, propose à la personne de l'installer depuis https://nodejs.org (version LTS).
> 2. `git clone https://github.com/Baudrouil/tribunal-des-agents.git` dans le dossier de son choix (par défaut : son dossier personnel), puis `cd tribunal-des-agents` et `npm install`.
> 3. Lance `npm start` **en arrière-plan** : c'est un petit serveur qui doit rester allumé. Il ouvre le navigateur tout seul sur http://localhost:4849.
> 4. Dis à la personne que le tribunal est prêt, qu'il tourne tant que la commande tourne, et qu'elle peut décrire son idée à droite.

### À la main, si tu préfères

```bash
git clone https://github.com/Baudrouil/tribunal-des-agents.git
cd tribunal-des-agents
npm install
npm start
```

Il te faut [Node.js](https://nodejs.org) 22.18 ou plus récent. Pour arrêter le tribunal : `Ctrl + C` dans le terminal.

## Ton premier procès

Décris ton idée comme si le jury ne savait rien : il ne connaît que ce que tu écris. Donne des chiffres, ton budget, ce que tu as déjà
essayé. Quelques idées :

- « Quitter mon CDI pour vendre des bougies faites main sur Etsy. J'ai 8 000 € d'économies, 40 ventes en 3 mois, et 1 900 € de charges par mois. »
- « Ouvrir un food truck de crêpes près de la fac, avec un prêt de 25 000 €. »
- « Créer une appli qui rappelle aux étudiants de réviser, gratuite avec de la pub. »

Choisis la taille du jury (3, 6 ou 12 jurés), puis clique sur **« Ouvrir le procès »**. Pour voir avant d'essayer, le bouton
**« Voir un procès d'exemple »** rejoue un vrai procès enregistré, gratuitement.

![La salle d'audience, prête pour ton idée](docs/tribunal-accueil.jpg)

## Comment se passe un procès

`Ouverture → Réplique → Délibéré → Jugement`

1. **L'ouverture** : le procureur écrit pourquoi ton idée va échouer, l'avocate pourquoi elle peut marcher. Chacun seul, sans voir l'autre.
2. **La réplique** : chacun lit la plaidoirie de l'autre et lui répond.
3. **Le délibéré** : chaque juré vote seul, sans voir les votes des autres. Il donne sa raison, le fait qui l'a décidé, et ce qui le ferait
   changer d'avis. Tu vois les pancartes se lever une par une.
4. **Le jugement** : le juge compte les voix (coupable, non coupable, ou jury partagé), puis liste les charges retenues, ce que la défense
   a bien vu, les conditions pour être acquitté, et une sentence : ce que tu fais maintenant.

**Les 12 jurés** regardent ton idée chacun à sa façon : le Comptable, la Cliente novice, le Concurrent, la Juge retraitée, l'Ado,
l'Ingénieur, le Patron de PME, la Statisticienne, le Parent, l'Investisseur, la Designer et l'Avocat.

![Le verdict : les charges retenues, ce que la défense a bien vu, les conditions pour être acquitté, et la sentence](docs/tribunal-verdict.jpg)

## Après le verdict

- **Continuer la discussion** : pose une question au juge, au procureur, à la défense ou à un juré précis. Chacun garde son rôle et son vote.
- **Rejuger** : dis ce que tu as changé dans ton idée, et tout le jury revote avec ce changement.
- **Mes procès** : retrouve tes anciens procès et rouvre-les, pour continuer la discussion ou les rejuger.

## Ce qui se passe sur ton ordinateur

- **Tout reste chez toi.** Le tribunal n'écoute que sur ton ordinateur (127.0.0.1), et aucun site web ne peut lancer un procès à ta place.
- **Chaque personnage est un appel à Claude Code sans aucun outil** (`claude -p --restricted --tools ""`) : il ne voit que ton dossier,
  ne va pas sur internet et ne touche à aucun fichier.
- **Tes procès sont gardés** dans `~/Documents/Tribunal des agents/<date>/` : ton dossier, les plaidoiries, les votes et le `VERDICT.md`.
- **Ça consomme ton abonnement Claude.** Un procès à 12 jurés fait 17 appels à Claude (6 jurés : 11 ; 3 jurés : 8). Pour dépenser
  moins, choisis un petit jury ou un modèle plus léger (`TRIBUNAL_MODEL=sonnet`).

Testé sur macOS. Sur Windows et Linux, ça devrait marcher : dis-le dans l'onglet Issues si ce n'est pas le cas.

## Sous le capot

- **`server/trial.ts`** : le déroulé du procès (plaidoiries, répliques, votes indépendants, jugement).
- **`server/index.ts`** : HTTP et WebSocket, uniquement sur 127.0.0.1, origine vérifiée.
- **`src/engine/scene.ts`** : toute la salle d'audience est dessinée en code (352 × 256 pixels), sans aucune image externe.
- **`src/net/demo.ts`** : le procès d'exemple.

Variables : `PORT` (4849), `TRIBUNAL_DIR` (le dossier des procès), `TRIBUNAL_MODEL` (par exemple `sonnet`).
Pour développer : `npm run dev` (rechargement à chaud). `npm run check` vérifie les types.

## Merci

- **Le déroulé du procès** vient du skill [court](https://github.com/alexyc9381/court-skill) d'Alex Chen (MIT) : plaidoiries, répliques,
  votes indépendants, jugement. Il est réécrit ici en français et mis en scène.
- **Le même univers** que le [Bureau des agents](https://github.com/Baudrouil/bureau-des-agents) et
  l'[École des agents](https://github.com/Baudrouil/ecole-des-agents).

## Licence

Licence MIT (voir [LICENSE](LICENSE)). Un projet de [Baudrouil](https://github.com/Baudrouil).

---

## In English

**The Agents' Court** puts your idea on trial in a pixel-art courtroom. A prosecutor argues it will fail, a defense attorney argues it
will work, 3 to 12 very different jurors vote on their own, and a judge reads the verdict and tells you what to change. Every character
is a real Claude Code call, running locally with your own subscription. Requirements: Node.js 22.18+ and Claude Code.
Install: `git clone`, `npm install`, `npm start`, then open http://localhost:4849. The interface is in French for now.
