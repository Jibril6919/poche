set -e
R=root34; S=res; T=tree; rm -rf $T; mkdir -p $T/include/c++ $T/lib/wasm32-wasip1 $T/lib/wasm32-unknown-wasip1
cp $S/include/__std*.h $S/include/__float*.h $T/include/
for h in stddef stdarg stdbool stdint limits float inttypes iso646 stdalign stdatomic stdnoreturn tgmath stdckdint mm_malloc; do [ -f $S/include/$h.h ] && cp $S/include/$h.h $T/include/; done
cp -r $R/include/wasm32-wasip1/eh/c++/v1 $T/include/c++/v1
rm -rf $T/include/c++/v1/__cxx03 $T/include/c++/v1/experimental $T/include/c++/v1/ext
cp -r $R/include/wasm32-wasip1 $T/include/wasm32-wasip1; rm -rf $T/include/wasm32-wasip1/{eh,noeh,c++}
L=$R/lib/wasm32-wasip1
cp $L/crt1.o $L/crt1-command.o $L/libc.a $L/libm.a $T/lib/wasm32-wasip1/
cp $L/eh/libc++.a $L/eh/libc++abi.a $L/eh/libunwind.a $T/lib/wasm32-wasip1/
cp $S/lib/wasm32-unknown-wasip1/libclang_rt.builtins.a $T/lib/wasm32-unknown-wasip1/
