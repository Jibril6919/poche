// Exécute le programme compilé, à l'écart de l'interface : une boucle infinie ne bloque pas l'appli.
import { Session } from './wasi.js';

let session, tampon = '', dernier = 0, erreurs = false;
const dec = new TextDecoder();
const vider = () => { if (tampon) postMessage({ type: 'sortie', texte: tampon, erreur: erreurs }); tampon = ''; dernier = performance.now(); };

function tourner() {
  const t = performance.now(), r = session.lancer();
  vider(); postMessage({ ...r, type: 'etat', etat: r.type, ms: performance.now() - t });
}
onmessage = ({ data }) => {
  if (data.type === 'lance') {
    const enc = new TextEncoder();
    session = new Session(new WebAssembly.Module(data.wasm), Object.fromEntries(data.fichiers.map(f => [f.nom, enc.encode(f.texte)])), {
      ecrire(octets, erreur) {
        if (erreur !== erreurs) { vider(); erreurs = erreur; }
        tampon += dec.decode(octets, { stream: true });
        if (tampon.length > 6000 || performance.now() - dernier > 60) vider();
      },
      effacer() { tampon = ''; postMessage({ type: 'effacer' }); },
    });
    session.vider = vider;
    tourner();
  } else if (data.type === 'ligne') { session.ajouterLigne(data.texte); tourner(); }
  else if (data.type === 'finSaisie') { session.finSaisie = true; tourner(); }
};
