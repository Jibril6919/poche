import fs from 'fs';
const real=WebAssembly.instantiate.bind(WebAssembly);let insts=[];
WebAssembly.instantiate=async(m,i)=>{const r=await real(m,i);if(r.exports&&r.exports.__write_profile)insts.push(r);return r};
const {preparer,construire,compilerObjet}=await import('./app/js/moteur.js');
await preparer(async n=>{const b=fs.readFileSync(n==='clang.wasm'?'/tmp/instr.wasm':'./app/moteur/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)});
let M=null;function dump(){for(const i of insts){const mem=i.exports.memory;const base=mem.buffer.byteLength;mem.grow(32);const len=i.exports.__write_profile(base,32*65536);const b=new Uint8Array(mem.buffer,base,len).slice();if(!M){M=b;continue}const dv=new DataView(b.buffer),o=new DataView(M.buffer);for(let p=8;p<len;p+=4){const x=dv.getUint32(p,true);if(x&&!o.getUint32(p,true))o.setUint32(p,x,true)}}insts=[];}
const cpt=()=>{let c=0;const d=new DataView(M.buffer);for(let p=8;p<M.length;p+=4)if(d.getUint32(p,true))c++;return c};
const F=o=>Object.entries(o).map(([nom,texte],i)=>({nom,texte,t:1000+i}));let n=0;
const go=async(o,opt={})=>{const r=await construire({projet:'p'+n++,fichiers:F(o),avecMake:!!o.Makefile,...opt});dump();fs.writeFileSync('prof/out/extra.prof',M);console.log(n,r.ok,cpt(),(r.diags.find(d=>d.genre=='erreur')||{}).message||'')};
const {extra}=await import('./corpus2.mjs');for(const e of extra)await go(e);
console.log('FINI');
