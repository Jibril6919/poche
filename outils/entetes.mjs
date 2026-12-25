import fs from 'fs';import path from 'path';
function strip(s){let o='',i=0;const n=s.length;while(i<n){const c=s[i],d=s[i+1];
 if(c==='/'&&d==='/'){while(i<n&&s[i]!=='\n'){if(s[i]==='\\'&&s[i+1]==='\n')i++;i++}continue}
 if(c==='/'&&d==='*'){const e=s.indexOf('*/',i+2);o+=' ';i=e<0?n:e+2;continue}
 if(c==='"'){ // chaîne (R"..." compris)
  if(/R$/.test(o)){const m=/^"([^(]*)\(/.exec(s.slice(i,i+20));if(m){const e=s.indexOf(')'+m[1]+'"',i);o+=s.slice(i,e+m[1].length+2);i=e+m[1].length+2;continue}}
  let j=i+1;while(j<n&&s[j]!=='"'&&s[j]!=='\n'){if(s[j]==='\\')j++;j++}o+=s.slice(i,j+1);i=j+1;continue}
 if(c==="'"&&!/[0-9a-fA-F]$/.test(o)){let j=i+1;while(j<n&&s[j]!=="'"&&s[j]!=='\n'){if(s[j]==='\\')j++;j++}o+=s.slice(i,j+1);i=j+1;continue}
 o+=c;i++}
 return o.replace(/[ \t]+$/gm,'').replace(/(\\?)\n{2,}/g,(_,b)=>b?b+'\n\n':'\n').replace(/^\n/,'')}
const root={};let raw=0,net=0,nb=0;
(function walk(d,t){for(const f of fs.readdirSync(d).sort()){const p=path.join(d,f);if(fs.statSync(p).isDirectory()){walk(p,t[f]={})}else{if(/\.(json|modulemap|imp|cppm|inc|in)$/.test(f)&&f!=='__config_site')continue;const s=fs.readFileSync(p,'utf8');raw+=s.length;const x=strip(s);net+=x.length;nb++;t[f]=x}}})('tree/include',root.include={});
fs.writeFileSync('app/moteur/entetes.json',JSON.stringify(root));console.log(nb,raw,net,fs.statSync('app/moteur/entetes.json').size);
