import fs from 'fs';import path from 'path';
const out=[];const enc=s=>Buffer.from(s);
function hdr(name,size,type){const h=Buffer.alloc(512);let pre='';if(name.length>100){let i=name.lastIndexOf('/',name.length-1);while(name.length-i-1<=100&&name.lastIndexOf('/',i-1)>0&&name.length-name.lastIndexOf('/',i-1)-1<=100)i=name.lastIndexOf('/',i-1);pre=name.slice(0,i);name=name.slice(i+1);}
 h.write(name,0);h.write('0000644\0',100);h.write('0000000\0',108);h.write('0000000\0',116);h.write(size.toString(8).padStart(11,'0')+'\0',124);h.write('00000000000\0',136);h.write('        ',148);h.write(type,156);h.write('ustar\x0000',257);h.write(pre,345);let s=0;for(const b of h)s+=b;h.write(s.toString(8).padStart(6,'0')+'\0 ',148);out.push(h);}
(function walk(d,rel){for(const n of fs.readdirSync(d).sort()){const p=path.join(d,n),r=rel?rel+'/'+n:n;if(fs.statSync(p).isDirectory()){hdr(r,0,'5');walk(p,r)}else{const b=fs.readFileSync(p);hdr(r,b.length,'0');out.push(b);if(b.length%512)out.push(Buffer.alloc(512-b.length%512))}}})('tree','');
out.push(Buffer.alloc(1024));fs.writeFileSync('eng/llvm-resources.tar',Buffer.concat(out));
