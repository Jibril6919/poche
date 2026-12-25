import { runClang } from './eng/bundle.js';import fs from 'fs';
const q={stderr:b=>b&&process.stdout.write(b),fetchProgress:()=>{}};
const r=await runClang(['clang++','-O2','-std=c++17','-fwasm-exceptions','-mllvm','-wasm-use-legacy-eh=false','-c','rt.cpp','-o','rt.o'],{'rt.cpp':fs.readFileSync('rt.cpp','utf8')},q); fs.writeFileSync('tree/lib/wasm32-wasip1/poche_rt.o',r['rt.o']);console.log('rt',r['rt.o'].length);
