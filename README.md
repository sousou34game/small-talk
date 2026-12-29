# Small Talk

Apprendre à écrire et à comprendre l'anglais en discutant, sur téléphone.

- Tu réponds en anglais, comme tu peux. Un mot manque ? En français.
- Deux IA lisent ton message en même temps : **Sam** répond au sens, le **correcteur** reprend tes fautes au stylo rouge et les explique en français.
- Chaque faute est rangée par point d'anglais (37 points). Trois fautes sur le même point : une leçon s'écrit toute seule en arrière-plan, à partir de tes phrases (règle, neuf questions, puis un chat à part sur ce seul point).
- Les phrases ratées reviennent à J+1, J+3, J+7 et J+21, à réécrire de mémoire.

## Comment ça marche

Page statique (aucune dépendance, aucune étape de construction). Le serveur est [hey-claude-relais](https://github.com/sousou34game/hey-claude-relais) (`ia.mjs`) : il passe la demande au PC où tourne Hey Claude, qui interroge Claude ; si aucun PC n'est allumé ou si la limite est atteinte, Groq répond.

| Fichier | Rôle |
|---|---|
| `js/ia.js` | les consignes de chaque rôle : Sam, le correcteur, le prof, le dictionnaire, le bilan |
| `js/memoire.js` | la mémoire : fautes, maîtrise de chaque point, phrases à revoir, niveau |
| `js/fond.js` | leçons en arrière-plan, bilan, copie sur le PC, notifications |
| `js/discussion.js`, `js/lecon.js`, `js/app.js` | les écrans |
| `js/stylo.js` | l'écart entre ta phrase et la phrase juste, dessiné au stylo |

À chaque mise à jour, changer `CACHE` dans `sw.js`.
