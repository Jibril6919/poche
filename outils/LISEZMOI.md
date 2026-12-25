# Comment moteur/ a été fabriqué

À refaire seulement pour changer de version de clang. Point de départ : le paquet npm `@yowasp/clang` et `wasi-sysroot` de wasi-sdk 34.

1. `build_tree.sh` rassemble les en-têtes et les bibliothèques C++ (version avec exceptions).
2. `mkrt.mjs` compile `rt.cpp` : erreurs claires, `assert`, `system()`, suivi de `new` et `delete`.
3. `relo.mjs` fusionne les bibliothèques dans `runtime.wasm`, `entetes.mjs` allège les en-têtes.
4. `prof.mjs` et `prof2.mjs` compilent environ 120 programmes types pour voir quelles parties de clang servent.
5. `decoupe.sh` coupe clang en trois : `clang.wasm` suffit presque toujours, les deux `secours` sont téléchargés si besoin.
6. Chaque fichier est compressé avec `gzip -9`.

`icones.py` dessine l'icône et `version.mjs` prépare la mise à jour des téléphones.
