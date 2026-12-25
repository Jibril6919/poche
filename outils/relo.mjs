import { runClang, commands } from './eng/bundle.js';import fs from 'fs';import {C,L} from './flags.mjs';import {Session} from './app/js/wasi.js';
const q={stderr:b=>b&&process.stdout.write(new TextDecoder().decode(b).slice(0,600)),fetchProgress:()=>{}};
const D='/usr/lib/wasm32-wasip1/';
let r;try{r=await commands['wasm-ld'](['-r','--strip-debug','-o','runtime.wasm',D+'poche_rt.o',D+'crt1-command.o','--whole-archive',D+'libc++.a',D+'libc++abi.a',D+'libunwind.a',D+'libc.a','/usr/lib/wasm32-unknown-wasip1/libclang_rt.builtins.a'],{},q);}catch(e){console.log('ERR',String(e.message).slice(0,300));process.exit()}
fs.writeFileSync('/tmp/runtime.wasm',r['runtime.wasm']);console.log('runtime',r['runtime.wasm'].length);
const m=new WebAssembly.Module(r['runtime.wasm']);console.log(WebAssembly.Module.imports(m).filter(i=>i.module!='env').length);
