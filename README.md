# Le Tribunal des agents

Tu mets une idée en procès. Un procureur, une avocate de la défense, 3 à 12 jurés et un juge (de vrais agents Claude Code)
la jugent sous tes yeux, dans un tribunal en pixel art. Même univers que le Bureau des agents.

Basé sur le skill [court](https://github.com/alexyc9381/court-skill) d'Alex Chen : même déroulé (plaidoiries, répliques,
votes indépendants, jugement), réécrit en français et mis en scène.

## Lancer

```bash
npm install
npm start      # construit, lance le serveur et ouvre http://localhost:4849
```

Il faut Node 22.18+ et Claude Code connecté. Un procès à 12 jurés fait 17 appels à Claude (6 jurés : 11 ; 3 jurés : 8) et utilise ton abonnement.
Le bouton « Voir un procès d'exemple » rejoue un procès enregistré, gratuitement.

Les procès sont gardés dans `~/Documents/Tribunal des agents/<date>/` (dossier, plaidoiries, votes, `VERDICT.md`).
Variables : `PORT`, `TRIBUNAL_DIR`, `TRIBUNAL_MODEL` (par exemple `sonnet`, pour dépenser moins).

## Comment c'est fait

- `server/trial.ts` : le déroulé du procès. Chaque personnage est un appel `claude -p --restricted --tools ""` : aucun outil, il ne voit que le dossier.
- `server/index.ts` : HTTP + WebSocket, uniquement sur 127.0.0.1, origine vérifiée.
- `src/engine/scene.ts` : tout le tribunal est dessiné en code (352 × 256), aucune image externe.
- `src/net/demo.ts` : le procès d'exemple.

## Licence

Licence MIT (voir [LICENSE](LICENSE)). Un projet de [Baudrouil](https://github.com/Baudrouil).
