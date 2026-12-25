// Support d'exécution de Poche++ : erreurs claires, assert, system(), suivi mémoire
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <new>
#include <exception>
#include <typeinfo>
typedef unsigned int u32; typedef unsigned short u16; typedef unsigned char u8;
#define IMP(n) __attribute__((import_module("poche"),import_name(n)))
extern "C" {
IMP("fault") void poche_faute_(int kind,const char*file,u32 line,u32 col,const char*detail,int value);
static inline void poche_fault(int k,const char*f,u32 l,u32 c,const char*d,int v){poche_faute_(k,f,l,c,d,v);__builtin_trap();}
__attribute__((export_name("poche_trap"))) void poche_trap(){__builtin_trap();}
IMP("clear") void poche_clear();
IMP("memo") void poche_memo(int blocs,int octets,int melanges);
struct Loc{const char*file;u32 line,col;};
struct Type{u16 kind,info;char name[1];};
struct TypeMismatch{Loc loc;const Type*type;u8 align,kind;};
struct OutOfBounds{Loc loc;const Type*array,*index;};
#define F(k,l,d,v) poche_fault(k,(l).file,(l).line,(l).col,d,v)
void __ubsan_handle_type_mismatch_v1_abort(TypeMismatch*d,u32){F(1,d->loc,d->type?d->type->name:"",d->kind);}
void __ubsan_handle_out_of_bounds_abort(OutOfBounds*d,u32 i){F(2,d->loc,d->array?d->array->name:"",(int)i);}
void __ubsan_handle_divrem_overflow_abort(Loc*d,u32,u32){F(3,*d,"",0);}
void __ubsan_handle_missing_return(Loc*d){F(4,*d,"",0);}
void __ubsan_handle_builtin_unreachable(Loc*d){F(5,*d,"",0);}
[[noreturn]] void __wrap___assert_fail(const char*expr,const char*file,int line,const char*){fflush(0);poche_fault(6,file,line,0,expr,0);}
static bool has(const char*s,const char*w){for(;*s;s++){int i=0;while(w[i]&&(s[i]|32)==w[i])i++;if(!w[i])return true;}return false;}
int system(const char*c){fflush(0);if(!c)return 0;if(has(c,"cls")||has(c,"clear"))poche_clear();
 else if(has(c,"pause")){fputs("Appuie sur Entrée pour continuer...",stdout);int k;while((k=getchar())!='\n'&&k!=-1);}return 0;}
}
// ---- mémoire : chaque new porte une étiquette de 16 octets ----
static const u32 VIVANT=0xA110C8ED,LIBRE=0xDEADF7EE;
struct Tete{u32 a,taille,magie;u16 tab,phase;};
static u16 phase=0;static int blocs=0,octets=0,melanges=0;
static const int NQ=64;static Tete*file_[NQ];static int iq=0;
static void*alloue(size_t n,u16 tab){Tete*t=(Tete*)malloc(n+16);if(!t)return nullptr;t->a=0;t->taille=n;t->magie=VIVANT;t->tab=tab;t->phase=phase;
 if(phase){blocs++;octets+=n;}memset(t+1,0xCD,n);return t+1;}
static void rends(void*p,u16 tab){if(!p)return;Tete*t=(Tete*)p-1;
 if(((u32)p&15)||(u32)p<1024)poche_fault(8,"",0,0,"",0);
 if(t->magie==LIBRE)poche_fault(7,"",0,0,"",0);
 if(t->magie!=VIVANT)poche_fault(8,"",0,0,"",0);
 if(t->phase){blocs--;octets-=t->taille;if(t->tab!=tab)melanges++;}
 t->magie=LIBRE;
 if(t->taille<=65536){memset(p,0xDD,t->taille);if(file_[iq])free(file_[iq]);file_[iq]=t;iq=(iq+1)%NQ;}else free(t);}
void*operator new(size_t n){void*p=alloue(n,0);if(!p)throw std::bad_alloc();return p;}
void*operator new[](size_t n){void*p=alloue(n,1);if(!p)throw std::bad_alloc();return p;}
void*operator new(size_t n,const std::nothrow_t&)noexcept{return alloue(n,0);}
void*operator new[](size_t n,const std::nothrow_t&)noexcept{return alloue(n,1);}
void operator delete(void*p)noexcept{rends(p,0);}
void operator delete[](void*p)noexcept{rends(p,1);}
void operator delete(void*p,size_t)noexcept{rends(p,0);}
void operator delete[](void*p,size_t)noexcept{rends(p,1);}
void operator delete(void*p,const std::nothrow_t&)noexcept{rends(p,0);}
void operator delete[](void*p,const std::nothrow_t&)noexcept{rends(p,1);}
// ---- départ ----
extern "C" int __real___main_void();
static bool fini=false;
static void bilan(){if(fini)poche_memo(blocs,octets,melanges);}
extern "C" int __wrap___main_void(){
 setvbuf(stdout,nullptr,_IONBF,0);atexit(bilan);phase=1;int r;
 try{r=__real___main_void();}
 catch(std::exception&e){char b[400];snprintf(b,sizeof b,"%s\x01%s",typeid(e).name(),e.what());fflush(0);poche_fault(9,"",0,0,b,0);}
 catch(...){fflush(0);poche_fault(9,"",0,0,"",0);}
 fini=true;return r;}
