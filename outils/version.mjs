// À lancer après chaque changement : node outils/version.mjs
// Met à jour la liste des fichiers et le numéro de version dans sw.js, pour que les téléphones prennent la nouveauté.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const racine = path.resolve(import.meta.dirname, '..'), h = createHash('sha256'), liste = ['./'];
const voir = d => fs.readdirSync(path.join(racine, d)).sort().map(f => path.posix.join(d, f));
for (const f of ['index.html', 'style.css', 'manifest.webmanifest', ...voir('js'), ...voir('vendor'), ...voir('polices'), ...voir('icones'), 'moteur/bundle.js']) { liste.push(f); h.update(f).update(fs.readFileSync(path.join(racine, f))); }
const p = path.join(racine, 'sw.js');
const avant = fs.readFileSync(p, 'utf8'), v = h.digest('hex').slice(0, 10);
const apres = avant.replace(/const VERSION = '.*?';/, `const VERSION = '${v}';`).replace(/const FICHIERS = \[[\s\S]*?\];/, `const FICHIERS = ${JSON.stringify(liste.filter(x => x !== 'index.html'), null, 1).replace(/"/g, "'")};`);
if (process.argv.includes('--verifier')) { if (apres !== avant) { console.error('sw.js n’est pas à jour : lance « node outils/version.mjs »'); process.exit(1); } console.log('sw.js est à jour'); }
else { fs.writeFileSync(p, apres); console.log('version', v, '·', liste.length, 'fichiers'); }
