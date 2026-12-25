// Traduit les messages du compilateur en français simple.
// Chaque règle : [motif, (morceaux, diagnostic) => explication]
const q = s => `« ${s} »`;
const sansAka = s => s.replace(/ \(aka '[^']*'\)/g, '').replace(/\bstd::/g, '').replace(/basic_string<char>/g, 'string');
const SYMBOLES = { "';'": 'un point-virgule ;', "'}'": 'une accolade fermante }', "'{'": 'une accolade ouvrante {', "')'": 'une parenthèse fermante )', "'('": 'une parenthèse ouvrante (', "']'": 'un crochet fermant ]', "','": 'une virgule ,', "'>'": 'un chevron fermant >' };
const APRES = { 'at end of declaration': 'à la fin de cette ligne', 'after expression': 'à la fin de cette instruction', 'after class': 'après l’accolade } de la classe', 'after struct': 'après l’accolade } de la structure', 'after enum': 'après l’accolade } de l’enum', 'after return statement': 'après le return', 'after top level declarator': 'à la fin de cette déclaration', 'in \'for\' statement specifier': 'dans le for (il en faut deux : début ; condition ; pas)', 'after do/while statement': 'après le while(...) du do', 'at end of declaration list': 'à la fin de cette ligne', 'after break statement': 'après break', 'after continue statement': 'après continue', 'after union': 'après l’accolade } de l’union' };
const INCLUDES = { cout: 'iostream', cin: 'iostream', cerr: 'iostream', endl: 'iostream', string: 'string', vector: 'vector', map: 'map', assert: 'cassert', sqrt: 'cmath', pow: 'cmath', rand: 'cstdlib', srand: 'cstdlib', time: 'ctime', printf: 'cstdio', scanf: 'cstdio', strlen: 'cstring', strcpy: 'cstring', ifstream: 'fstream', ofstream: 'fstream', sort: 'algorithm', setw: 'iomanip', setprecision: 'iomanip', malloc: 'cstdlib', free: 'cstdlib', NULL: 'cstddef', stringstream: 'sstream' };

const REGLES = [
  [/^POCHE:aucune-source$/, () => 'Il n’y a aucun fichier .cpp dans ce projet. Ajoutes-en un avec le bouton +.'],
  [/^POCHE:sans-main$/, () => 'Il manque la fonction main : c’est par elle que le programme commence. Ajoute int main() { ... } dans un de tes .cpp.'],
  [/^POCHE:panne:(.*)$/, m => `Le compilateur n’a pas pu démarrer (${m[1]}). Vérifie ta connexion, puis relance.`],
  [/^POCHE:make-espaces$/, () => 'Dans un Makefile, une commande commence par une tabulation, pas par des espaces. Efface les espaces au début de la ligne et appuie sur la touche Tab.'],
  [/^POCHE:make-recette-seule$/, () => 'Cette commande n’appartient à aucune cible. Il faut une ligne « cible: dépendances » juste au-dessus.'],
  [/^POCHE:make-separateur$/, () => 'Ligne incomprise. Une règle s’écrit « cible: dépendances », et une commande commence par une tabulation.'],
  [/^POCHE:make-absent$/, () => 'Il n’y a pas de Makefile dans ce projet.'],
  [/^POCHE:make-vide$/, () => 'Le Makefile ne contient aucune cible.'],
  [/^POCHE:make-commande:(.*)$/, m => `La commande ${q(m[1])} n’existe pas ici. Dans le Makefile, tu peux utiliser g++, gcc, rm, echo et mkdir.`],
  [/^POCHE:make-sans-entree$/, () => 'Cette commande g++ n’a aucun fichier à compiler.'],
  [/^POCHE:make-sans-sortie$/, () => 'Il manque un nom de fichier après -o.'],
  [/^POCHE:make-pas-objet:(.*)$/, m => `${q(m[1])} n’a pas encore été fabriqué. Ajoute-le dans les dépendances de cette cible, et une règle pour le créer.`],
  [/^POCHE:make-pas-fichier:(.*)$/, m => `Le fichier ${q(m[1])} n’existe pas dans le projet. Vérifie son nom.`],
  [/^POCHE:make-entree:(.*)$/, m => `Je ne sais pas compiler ${q(m[1])}.`],
  [/^POCHE:make-pas-de-regle:(.*?):(.*)$/, m => `${q(m[2] || 'make')} a besoin de ${q(m[1])}, mais ce fichier n’existe pas et aucune règle ne dit comment le fabriquer.`],

  [/^undefined symbol: (.*)$/, (m, d) => `${q(sansAka(m[1]))} est déclarée, mais son code n’est écrit nulle part. Soit tu as oublié de l’écrire dans le .cpp (avec NomDeLaClasse:: devant), soit ce .cpp n’est pas compilé avec les autres.${d.objet ? ` Elle est utilisée dans ${d.objet.replace(/\.o$/, '.cpp')}.` : ''}`],
  [/^duplicate symbol: (?:main|__original_main|__main_void)$/, (m, d) => `Tu as deux fonctions main${d.objets ? ` (dans ${d.objets.map(o => o.replace(/\.o$/, '.cpp')).join(' et ')})` : ''}. Un programme n’en a qu’une.`],
  [/^duplicate symbol: (.*)$/, (m, d) => `${q(sansAka(m[1]))} est écrite deux fois${d.objets ? ` (dans ${d.objets.map(o => o.replace(/\.o$/, '.cpp')).join(' et ')})` : ''}. Souvent, c’est du code mis dans un .h : garde seulement la déclaration dans le .h, et le code dans un seul .cpp.`],

  [/^expected (';'|'}'|'{'|'\)'|'\('|'\]'|','|'>') ?(.*)$/, m => `Il manque ${SYMBOLES[m[1]]}${APRES[m[2]] ? ' ' + APRES[m[2]] : m[2] ? ' ici' : ' ici'}.`],
  [/^expected expression$/, () => 'Il manque une valeur ou un calcul ici. Regarde s’il y a un symbole en trop ou oublié juste avant.'],
  [/^expected unqualified-id$/, () => 'Je ne comprends pas ce qui est écrit ici. Souvent, c’est une accolade ou un point-virgule mal placé juste avant.'],
  [/^extraneous closing brace/, () => 'Il y a une accolade fermante } en trop.'],
  [/^extraneous '(.*?)'/, m => `Il y a un ${q(m[1])} en trop.`],
  [/^expected '(.*?)'/, m => `Il manque ${q(m[1])} ici.`],
  [/^expected function body after function declarator$/, () => 'Après l’en-tête de la fonction, il faut soit { son code }, soit un point-virgule.'],
  [/^expected parameter declarator$/, () => 'La liste des paramètres est mal écrite. Chaque paramètre s’écrit « type nom ».'],
  [/^function definition is not allowed here$/, () => 'Une fonction ne s’écrit pas dans une autre fonction. Il manque sûrement une accolade } plus haut.'],
  [/^expected member name or ';' after declaration specifiers$/, () => 'Ce membre de la classe est mal écrit : vérifie son type et son nom.'],
  [/^a type specifier is required for all declarations$/, () => 'Il manque le type devant ce nom (int, void, string...).'],
  [/^unknown type name '(.*?)'(?:; did you mean '(.*?)'\?)?/, m => m[2] ? `Le type ${q(m[1])} n’existe pas. Tu voulais peut-être écrire ${q(sansAka(m[2]))} ?` : `Je ne connais pas le type ${q(m[1])}.${INCLUDES[m[1]] ? ` Il manque #include <${INCLUDES[m[1]]}> ou using namespace std;.` : ' Vérifie l’orthographe, ou ajoute le #include du .h où il est défini.'}`],
  [/^use of undeclared identifier '(.*?)'; did you mean '(.*?)'\?/, m => INCLUDES[m[1]] && m[2] === 'std::' + m[1] ? `${q(m[1])} appartient à std. Ajoute using namespace std; en haut, ou écris std::${m[1]}.` : `${q(m[1])} n’existe pas. Tu voulais peut-être écrire ${q(m[2])} ?`],
  [/^use of undeclared identifier '(.*?)'/, m => `${q(m[1])} n’a jamais été déclaré.${INCLUDES[m[1]] ? ` Il manque #include <${INCLUDES[m[1]]}> en haut du fichier.` : ' Vérifie l’orthographe, ou déclare-le avant de t’en servir.'}`],
  [/^no member named '(.*?)' in namespace '(.*?)'(?:; did you mean '(.*?)'\?)?/, m => `${q(m[1])} n’existe pas dans ${m[2]}.${m[3] ? ` Tu voulais peut-être écrire ${q(m[3])} ?` : INCLUDES[m[1]] ? ` Il manque #include <${INCLUDES[m[1]]}>.` : ' Vérifie l’orthographe et les #include.'}`],
  [/^no member named '(.*?)' in '(.*?)'(?:; did you mean '(.*?)'\?)?/, m => `${q(sansAka(m[2]))} n’a rien qui s’appelle ${q(m[1])}.${m[3] ? ` Tu voulais peut-être écrire ${q(m[3])} ?` : ''}`],
  [/^'(.*?)' is a (private|protected) member of '(.*?)'/, m => `${q(m[1])} est ${m[2] === 'private' ? 'privé' : 'protégé'} dans ${q(m[3])} : on ne peut pas y toucher de l’extérieur. Passe par une fonction publique de la classe.`],
  [/^calling a (private|protected) (constructor|destructor) of class '(.*?)'/, m => `Le ${m[2] === 'constructor' ? 'constructeur' : 'destructeur'} de ${q(m[3])} est ${m[1] === 'private' ? 'privé' : 'protégé'}. Il manque sûrement public: devant.`],
  [/^out-of-line definition of '(.*?)' does not match any declaration in '(.*?)'/, m => `${q(m[1])} n’est pas déclarée dans la classe ${q(m[2])}, ou pas écrite pareil. Compare avec le .h : le type de retour, les paramètres et le const à la fin.`],
  [/^redefinition of '(.*?)' with a different type: '(.*?)' vs '(.*?)'/, m => `${q(m[1])} existe déjà, avec un autre type (${m[3]}).`],
  [/^redefinition of '(.*?)'/, (m, d) => /\.(h|hpp)$/i.test(d.fichier) ? `${q(m[1])} est défini deux fois, car ce .h est inclus plusieurs fois. Il manque la protection en haut du fichier : #ifndef, #define, et #endif à la fin.` : `${q(m[1])} est défini deux fois. Garde une seule version.`],
  [/^functions that differ only in their return type cannot be overloaded/, () => 'Deux fonctions ont le même nom et les mêmes paramètres, mais pas le même type de retour. Compare la déclaration et la définition.'],
  [/^'(.*?)' file not found/, m => `Le fichier ${q(m[1])} est introuvable. Vérifie son nom : les majuscules comptent.`],
  [/^no viable conversion from '(.*?)' to '(.*?)'$/, m => `On ne peut pas ranger un ${q(m[1])} dans un ${q(m[2])}.`],
  [/^cannot initialize a (?:variable|parameter|return object|member subobject)(?: of type)? '?(.*?)'? with an? (?:lvalue|rvalue) of type '(.*?)'/, m => `Les types ne vont pas ensemble : on attend ${q(m[1])}, mais on reçoit ${q(m[2])}.`],
  [/^incompatible (?:integer to pointer|pointer to integer) conversion/, () => 'On mélange un pointeur et un entier. Il manque peut-être * (la valeur) ou & (l’adresse).'],
  [/^assigning to '(.*?)' from incompatible type '(.*?)'/, m => `On ne peut pas mettre un ${q(m[2])} dans une variable de type ${q(m[1])}.`],
  [/^comparison between pointer and integer/, () => 'On compare un pointeur (une adresse) avec un nombre. Il manque peut-être une * devant le pointeur.'],
  [/^no matching function for call to '(.*?)'/, m => `Aucune version de ${q(m[1])} n’accepte ces paramètres. Vérifie leur nombre et leur type.`],
  [/^no matching constructor for initialization of '(.*?)'/, m => `${q(sansAka(m[1]))} n’a pas de constructeur qui accepte ces paramètres.${/\[/.test(m[1]) ? ' Pour un tableau, il faut un constructeur sans paramètre.' : ''}`],
  [/^no matching member function for call to '(.*?)'/, m => `Aucune version de ${q(m[1])} n’accepte ces paramètres.`],
  [/^too few arguments to function call, .*?expected (?:at least )?(\d+), have (\d+)/, m => `Il manque des paramètres : la fonction en veut ${m[1]}, tu en donnes ${m[2]}.`],
  [/^too few arguments to function call/, () => 'Il manque des paramètres dans cet appel de fonction.'],
  [/^too many arguments to function call(?:, .*?expected (?:at most )?(\d+), have (\d+))?/, m => m[1] ? `Trop de paramètres : la fonction en veut ${m[1]}, tu en donnes ${m[2]}.` : 'Trop de paramètres dans cet appel de fonction.'],
  [/^call to '(.*?)' is ambiguous/, m => `Plusieurs versions de ${q(m[1])} peuvent convenir : je ne sais pas laquelle prendre. Précise le type du paramètre.`],
  [/^invalid operands to binary expression \('(.*?)' and '(.*?)'\)$/, (m, d) => { const a = sansAka(m[1]), b = sansAka(m[2]); const simple = /^(const )?(unsigned |long |short )*(int|double|float|char|bool|long|string|char \*|const char \*|const char\[\d+\])$/.test(b); return /ostream/.test(a) && simple ? 'Vérifie le sens : c’est cout << valeur, avec les chevrons vers cout.' : /ostream/.test(a) ? `cout ne sait pas afficher un ${q(b)}. Affiche ses champs un par un, ou écris un operator<<.` : /istream/.test(a) ? `cin ne sait pas lire un ${q(b)}. Vérifie le sens : cin >> variable.` : `On ne peut pas faire cette opération entre ${q(a)} et ${q(b)}.`; }],
  [/^cannot assign to (?:variable|non-static data member|return value)?(?: '(.*?)')? ?(?:with const-qualified type|because|within const)/, m => `${m[1] ? q(m[1]) : 'Cette valeur'} est const : on ne peut pas la modifier.${/within const/.test(m[0]) ? ' La fonction finit par const, donc elle n’a pas le droit de changer la classe.' : ''}`],
  [/^(?:default initialization of an object of const type|a? ?constant)/, () => 'Une constante doit recevoir sa valeur tout de suite.'],
  [/^expression is not assignable/, () => 'On ne peut pas mettre une valeur là-dedans : à gauche du =, il faut une variable.'],
  [/^member reference type '(.*?)' is a pointer; did you mean to use '->'\?/, () => 'C’est un pointeur : utilise -> au lieu du point.'],
  [/^member reference type '(.*?)' is not a pointer; did you mean to use '\.'\?/, () => 'Ce n’est pas un pointeur : utilise un point au lieu de ->.'],
  [/^member reference base type '(.*?)' is not a structure or union/, m => `${q(sansAka(m[1]))} n’est ni une classe ni une structure : on ne peut pas écrire un point derrière.`],
  [/^indirection requires pointer operand/, () => 'L’étoile * ne marche que devant un pointeur.'],
  [/^cannot take the address of an rvalue/, () => 'On ne peut pas prendre l’adresse & d’un calcul, seulement celle d’une variable.'],
  [/^subscripted value is not an array, pointer, or vector/, () => 'Les crochets [ ] ne marchent que sur un tableau ou un pointeur.'],
  [/^cannot delete expression of type '(.*?)'/, () => 'delete ne marche que sur un pointeur.'],
  [/^non-const lvalue reference to type '(.*?)' cannot bind/, m => `Ce paramètre est une référence (${m[1]} &) : il faut lui donner une variable, pas une valeur écrite directement.`],
  [/^binding reference of type '(.*?)' to value of type '(.*?)' drops 'const'/, () => 'On donne une constante à une fonction qui pourrait la modifier. Mets const devant ce paramètre dans la fonction.'],
  [/^(?:'this' argument to member function|member function) '(.*?)' (?:has type|not viable)/, m => `L’objet est const, mais ${q(m[1])} pourrait le modifier. Ajoute const à la fin de cette fonction, dans le .h et dans le .cpp.`],
  [/^declaration of reference variable '(.*?)' requires an initializer/, m => `La référence ${q(m[1])} doit être liée à une variable dès sa création.`],
  [/^definition of variable with array type needs an explicit size/, () => 'Il faut donner la taille du tableau entre les crochets.'],
  [/^excess elements in/, () => 'Il y a plus de valeurs que de cases dans le tableau.'],
  [/^variable-sized object may not be initialized/, () => 'La taille de ce tableau n’est pas une constante. Utilise new[] pour une taille choisie pendant le programme.'],
  [/^allocating an object of abstract class type '(.*?)'|^variable type '(.*?)' is an abstract class/, m => `${q(m[1] || m[2])} est abstraite (elle a une fonction = 0) : on ne peut pas créer d’objet de cette classe.`],
  [/^void function '(.*?)' should not return a value/, m => `${q(m[1])} est void : elle ne doit rien renvoyer. Enlève la valeur après return, ou change son type.`],
  [/^non-void function '(.*?)' should return a value/, m => `${q(m[1])} doit renvoyer une valeur : il en manque une après return.`],
  [/^non-void function does not return a value( in all control paths)?/, m => m[1] ? 'Dans certains cas, cette fonction se termine sans return. Vérifie que chaque chemin renvoie une valeur.' : 'Cette fonction doit renvoyer une valeur, mais il n’y a pas de return.'],
  [/^cannot initialize return object of type '(.*?)' with an? (?:lvalue|rvalue) of type '(.*?)'/, m => `La fonction doit renvoyer ${q(m[1])}, mais tu renvoies ${q(m[2])}.`],
  [/^'(?:break|continue)' statement not in/, () => 'break et continue ne marchent que dans une boucle (ou un switch pour break).'],
  [/^duplicate case value/, () => 'Deux case ont la même valeur dans ce switch.'],
  [/^invalid use of 'this'/, () => 'this n’existe que dans les fonctions d’une classe.'],
  [/^missing terminating ('|")/, m => `Il manque un ${m[1] === '"' ? 'guillemet "' : "'"} pour fermer le texte.`],
  [/^unterminated conditional directive/, () => 'Il manque #endif à la fin du fichier.'],
  [/^unterminated \/\* comment/, () => 'Ce commentaire /* n’est jamais fermé par */.'],
  [/^'main' must return 'int'/, () => 'main doit toujours être de type int.'],
  [/^constructor for '(.*?)' must explicitly initialize the (?:member|base class) '(.*?)'/, m => `Le constructeur de ${q(m[1])} doit initialiser ${q(m[2])} avec « : ».`],
  [/^member initializer '(.*?)' does not name/, m => `${q(m[1])} n’est pas un membre de la classe.`],
  [/^missing return type for function '(.*?)'|^C\+\+ requires a type specifier|^constructor cannot have a return type|^(?:type specifier missing)/, () => 'Vérifie le type devant ce nom : une fonction en a toujours un, un constructeur jamais.'],
  [/^qualified reference to '(.*?)' is a constructor name/, () => 'Ce constructeur est mal écrit : il manque les parenthèses des paramètres.'],
  [/^call to (?:implicitly-deleted|deleted) (copy |default )?/, () => 'Cette copie ou ce constructeur est interdit pour cette classe.'],
  [/^missing default argument on parameter/, () => 'Les paramètres avec une valeur par défaut doivent être les derniers.'],
  [/^initializer element is not|^array index (-?\d+) is (?:past the end|before the beginning)/, m => m[1] ? `La case ${m[1]} n’existe pas dans ce tableau. Les cases vont de 0 à la taille - 1.` : 'La valeur de départ doit être une constante.'],
  [/^expected (?:class name|namespace name|a type|identifier)/, () => 'Il manque un nom ici.'],
  [/^no template named '(.*?)'/, m => `Je ne connais pas ${q(m[1])}.${INCLUDES[m[1]] ? ` Il manque #include <${INCLUDES[m[1]]}> ou using namespace std;.` : ''}`],
  [/^called object type '(.*?)' is not a function/, () => 'Il y a des parenthèses derrière quelque chose qui n’est pas une fonction.'],
  [/^reference to (?:overloaded|non-static member) function (?:could not be resolved|must be called)/, () => 'Il manque les parenthèses () pour appeler cette fonction.'],
  [/^base of member reference is a function/, () => 'Il manque les parenthèses () après le nom de la fonction, avant le point.'],
  [/^member reference type '(.*?)' is not a pointer/, () => 'La flèche -> ne marche que sur un pointeur.'],
  [/^expected statement/, () => 'Il manque une instruction ici.'],
  [/^variable of type '(.*?)' has (private|protected) destructor/, m => `Le destructeur de ${q(m[1])} est ${m[2] === 'private' ? 'privé' : 'protégé'}. Il manque sûrement public: devant.`],
  [/^invalid suffix '(.*?)' on/, m => `Ce nombre est mal écrit : ${q(m[1])} est en trop.`],
  [/^ISO C\+\+17 does not allow incrementing expression of type bool/, () => 'On ne peut pas faire ++ sur un bool : il vaut seulement true ou false.'],
  [/^array type '(.*?)' is not assignable/, () => 'On ne peut pas remplacer un tableau entier avec =. Il faut copier les cases une par une.'],
  [/^cannot cast '(.*?)' to its private base class '(.*?)'/, m => `${q(m[1])} hérite de ${q(m[2])} en privé. Écris « class ${m[1]} : public ${m[2]} ».`],
  [/^array is too large/, () => 'Cette taille de tableau est impossible.'],
  [/^no matching function for call to object of type '.*less/, () => 'Il faut pouvoir comparer ces objets : il manque un operator<.'],

  // Avertissements
  [/^'(.*?)' within '(.*?)'/, m => `Tu mélanges ${m[1]} et ${m[2]} : ajoute des parenthèses pour montrer ce qui se calcule en premier.`],
  [/^multi-character character constant/, () => 'Entre apostrophes, il ne faut qu’une lettre. Pour un texte, utilise des guillemets.'],
  [/^add explicit braces to avoid dangling else/, () => 'On ne sait pas à quel if appartient ce else. Ajoute des accolades.'],
  [/^left operand of comma operator has no effect/, () => 'Ce qui est avant la virgule ne sert à rien.'],
  [/^adding '(.*?)' to a string does not append/, () => 'Le + entre un texte entre guillemets et un nombre ne les colle pas. Utilise to_string(...) avec un string.'],
  [/^floating-point comparison is always/, () => 'Un float n’est jamais exactement égal à ce nombre. Compare avec une petite marge, ou utilise un double.'],
  [/^(?:non-)?overlapping comparisons always evaluate to (true|false)|^result of comparison .* is always (true|false)/, m => `Cette condition est toujours ${(m[1] || m[2]) === 'true' ? 'vraie' : 'fausse'}.`],
  [/^unused variable '(.*?)'/, m => `La variable ${q(m[1])} ne sert à rien pour l’instant.`],
  [/^variable '(.*?)' set but not used/, m => `${q(m[1])} reçoit une valeur, mais tu ne t’en sers jamais.`],
  [/^variable '(.*?)' is (?:used )?uninitialized/, m => `${q(m[1])} est utilisée sans avoir reçu de valeur : le résultat sera n’importe quoi.`],
  [/^using the result of an assignment as a condition/, () => 'Tu as écrit = (ranger une valeur) dans une condition. Pour comparer, c’est ==.'],
  [/^(?:if|while|for).* has empty body/, () => 'Il y a un point-virgule juste après la parenthèse : la boucle ou le if ne fait rien.'],
  [/^comparison of integers of different signs/, () => 'Tu compares un entier normal avec un unsigned (jamais négatif). Attention si la valeur peut être négative.'],
  [/^'delete' applied to a pointer that was allocated with 'new\[\]'/, () => 'Ce tableau a été créé avec new[] : il faut le libérer avec delete[].'],
  [/^'delete\[\]' applied to a pointer that was allocated with 'new'/, () => 'Cet objet a été créé avec new : il faut le libérer avec delete, sans crochets.'],
  [/^all paths through this function will call itself/, () => 'Cette fonction s’appelle elle-même sans jamais s’arrêter. Il manque le cas de base.'],
  [/^expression result unused/, () => 'Ce calcul ne sert à rien : son résultat n’est ni rangé ni affiché.'],
  [/^equality comparison result unused/, () => 'Tu as écrit == (comparer) au lieu de = (ranger une valeur).'],
  [/^division by zero/, () => 'Division par zéro.'],
  [/^implicit conversion from '(.*?)' to '(.*?)' changes value/, m => `La valeur est trop grande pour un ${q(m[2])} : elle va changer.`],
  [/^address of stack memory associated with/, () => 'Tu renvoies l’adresse d’une variable locale : elle disparaît à la fin de la fonction.'],
  [/^indirection of null pointer|^binding dereferenced null pointer/, () => 'Ce pointeur est nul : l’utiliser fera planter le programme.'],
  [/^field '(.*?)' will be initialized after field '(.*?)'/, m => `Dans le constructeur, ${q(m[2])} doit passer avant ${q(m[1])}, dans l’ordre où la classe les déclare.`],
  [/^delete called on .* that (?:is abstract but )?has (?:virtual functions but )?non-virtual destructor/, () => 'Il manque virtual devant le destructeur de la classe mère.'],
  [/^format specifies type/, () => 'Le %... de printf ou scanf ne correspond pas au type de la variable.'],
  [/^empty parentheses interpreted as a function declaration/, () => 'Avec ces parenthèses vides, tu déclares une fonction, pas un objet. Enlève les parenthèses.'],
  [/^(?:C\+\+ forbids|ISO C\+\+).*string|^conversion from string literal to 'char \*'/, () => 'Un texte entre guillemets est constant : utilise const char * ou string.'],
  [/^variable length arrays/, () => 'La taille d’un tableau classique doit être connue avant de lancer. Pour une taille choisie pendant le programme, utilise new[].'],
];

export function expliquer(d) {
  const texte = d.message.replace(/ \(aka '[^']*'\)/g, '');
  for (const [re, f] of REGLES) { const m = re.exec(texte); if (m) return f(m, d); }
  // Une erreur au fond d'un #include : on montre la ligne de l'utilisateur
  return null;
}
export const estInterne = d => d.message.startsWith('POCHE:');

const nomType = s => s.replace(/^'|'$/g, '').replace(/^St\d+/, '').replace(/^N?St3?__?\d*/, '').replace(/^\d+/, '').replace(/E$/, '');
const EXC = { out_of_range: 'tu as demandé une case qui n’existe pas', bad_alloc: 'il n’y a plus assez de mémoire', invalid_argument: 'une valeur ne convient pas', length_error: 'une taille est impossible', logic_error: 'erreur de logique', runtime_error: 'erreur pendant l’exécution' };

// Explique pourquoi le programme s'est arrêté
export function expliquerPlantage(r) {
  switch (r.genre) {
    case 1: return { titre: 'Pointeur nul', texte: `Tu utilises un pointeur qui vaut nullptr : il ne montre rien. Vérifie qu’il n’est pas nul avant de faire * ou ->.` };
    case 2: { const n = /\[(\d+)\]/.exec(r.detail)?.[1]; return { titre: 'Case hors du tableau', texte: `Tu demandes la case ${r.valeur}${n ? `, mais le tableau a ${n} cases : elles vont de 0 à ${n - 1}` : ', qui n’existe pas'}.` }; }
    case 3: return { titre: 'Division par zéro', texte: 'Le nombre sous la division (ou après %) vaut 0.' };
    case 4: return { titre: 'Return oublié', texte: 'Cette fonction doit renvoyer une valeur, mais elle s’est terminée sans return.' };
    case 5: return { titre: 'Code impossible', texte: 'Le programme est arrivé à un endroit qui ne devrait jamais être atteint.' };
    case 6: return { titre: 'assert a échoué', texte: `La condition « ${r.detail} » est fausse à ce moment-là.` };
    case 7: return { titre: 'Double delete', texte: 'Tu libères deux fois la même mémoire. Après un delete, mets le pointeur à nullptr. Si ta classe a un pointeur, vérifie aussi le constructeur par copie et l’opérateur =.' };
    case 8: return { titre: 'delete impossible', texte: 'Tu fais delete sur une adresse qui ne vient pas d’un new, ou la mémoire autour a été abîmée par une écriture hors d’un tableau.' };
    case 9: { const [t, w] = r.detail.split('\x01'); const n = nomType(t || ''); return { titre: 'Exception non rattrapée', texte: n ? `Le programme a lancé ${n}${EXC[n] ? ` : ${EXC[n]}` : w ? ` (${w})` : ''}. Rattrape-la avec try / catch, ou corrige la cause.` : 'Le programme a fait un throw, et aucun catch ne l’a rattrapé.' }; }
    case 'pile': return { titre: 'Trop d’appels imbriqués', texte: `${r.fonction ? `« ${r.fonction} » s’appelle` : 'Une fonction s’appelle'} elle-même sans s’arrêter. Vérifie le cas de base de ta récursivité.` };
    default: return { titre: 'Accès mémoire interdit', texte: `Le programme a touché une adresse invalide${r.fonction ? ` dans « ${r.fonction} »` : ''}. C’est l’équivalent d’un « segmentation fault » : souvent un pointeur jamais initialisé, déjà libéré, ou un indice trop grand.` };
  }
}
