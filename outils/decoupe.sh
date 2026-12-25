set -e
F=$(cat feats)
byn/bin/wasm-split $F --print-profile=$1 eng/llvm.core.wasm > /tmp/pp.txt 2>&1; grep -c '^+' /tmp/pp.txt
python3 - <<'P'
cold=[l[2:].strip() for l in open('/tmp/pp.txt') if l.startswith('- ')]
k=len(cold)//2
open('/tmp/man.txt','w').write('secours1:\n'+'\n'.join(cold[:k])+'\n\nsecours2:\n'+'\n'.join(cold[k:])+'\n')
P
rm -rf /tmp/ms; mkdir -p /tmp/ms
byn/bin/wasm-split --multi-split $F --no-placeholders --manifest=/tmp/man.txt eng/llvm.core.wasm -o /tmp/ms/clang.wasm --out-prefix=/tmp/ms/ --import-namespace=primaire
cp /tmp/ms/*.wasm app/moteur/; ls -la app/moteur/*.wasm
