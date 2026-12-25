# Poche++

Un petit atelier C++ dans la poche : j'écris mon code, j'appuie sur **Lancer**, et le programme se compile et tourne dans le téléphone.

**L'appli : https://jibril6919.github.io/poche/**
Sur iPhone : ouvrir le lien dans Safari, puis Partager → Sur l'écran d'accueil.

## Ce qu'elle fait

- Plusieurs fichiers `.h`, `.cpp`, `.txt`, et un vrai Makefile (variables, `$@ $< $^`, `%.o: %.cpp`, seulement ce qui a changé)
- Portrait, paysage et plein écran ; la ligne touchée se centre au-dessus du clavier
- Import d'un TP complet en `.zip`, dossiers gardés (Mes projets → Importer un .zip)
- `cin` pendant l'exécution, lecture et écriture de fichiers (`ifstream`, `ofstream`)
- Erreurs expliquées en français, avec la ligne
- Pointeur nul, case hors du tableau, double `delete`, fuite de mémoire : détectés et expliqués
- Fond au choix, les couleurs du code s'accordent toutes seules
- Marche sans internet une fois ouverte une première fois

Pas possible ici : les threads, les fenêtres graphiques, et les bibliothèques à installer.

## Où sont les projets

En ligne, dans une base Firebase à part (projet `poche-97e24`, formule gratuite), avec un compte Poche++. Chaque compte ne voit que ses propres documents : c'est `base/firestore.rules` qui l'impose.
Le téléphone garde seulement ce qui n'est pas encore envoyé, et l'efface ensuite. On peut choisir de tout garder pour le hors connexion.

## Organisation

```
index.html, style.css      l'écran
js/app.js                  l'appli : projets, console, réglages
js/editeur.js              l'éditeur de code (CodeMirror 6)
js/config.js               l'adresse de la base Firebase
js/stockage.js             les projets en ligne, le compte, les exemples, le .zip
js/moteur.js               clang et l'éditeur de liens
js/make.js                 le mini make
js/wasi.js                 fait tourner le programme (cin, fichiers, plantages)
js/erreurs.js              les explications en français
js/theme.js, js/chat.js    les couleurs et le chat
js/ouvrier-*.js            la compilation et l'exécution, à l'écart de l'écran
moteur/                    clang et lld (LLVM 22) compressés, en-têtes et bibliothèque C++
sw.js                      l'appli hors connexion et les mises à jour
base/firestore.rules       qui a le droit de lire et d'écrire dans la base
outils/                    ce qui a servi à fabriquer moteur/ et les icônes
tests/essai.py             l'essai complet sur un écran de téléphone
tests/essai_base.py        les règles de la base, dans l'émulateur Firebase
```

## Changer quelque chose

Il n'y a rien à construire : ce sont les fichiers du dépôt qui sont servis.

```bash
python3 -m http.server       # ouvrir http://localhost:8000
node outils/version.mjs      # après chaque changement, sinon les téléphones gardent l'ancienne version
python3 tests/essai.py       # vérifier (pip install playwright)
```

À chaque push sur `main`, GitHub relance les tests, puis met l'appli en ligne.

Les logiciels libres utilisés sont listés dans [LICENCES.txt](LICENCES.txt).
