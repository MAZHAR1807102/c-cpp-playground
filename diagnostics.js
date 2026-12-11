// Language data and compiler-message hints for the code editor (index.html): which header or package each name
// comes from, the words the completion list offers, and a plain-English explanation (with a fix when there is an
// obvious one) for Clang, javac and Python errors. Pure functions with no page or editor access, so the same file
// runs in the browser (window.PGDiag) and in the tests (require('./diagnostics.js')).
(function (root) {
'use strict';
const LANGS = { c: 1, cpp: 1, java: 1, python: 1 };
const isClang = l => l === 'c' || l === 'cpp';

const KW = {
  c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while main'.split(' '),
  cpp: 'alignas alignof auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit extern false final float for friend goto if inline int long mutable namespace new noexcept nullptr operator override private protected public register reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this throw true try typedef typename union unsigned using virtual void volatile while main std'.split(' '),
  java: 'abstract assert boolean break byte case catch char class continue default do double else enum extends final finally float for if implements import instanceof int interface long new package private protected public record return short static super switch this throw throws try var void while true false null main args'.split(' '),
  python: 'False None True and as assert break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self'.split(' ')
};
const LIB = {
  c: {
    'stdio.h': 'printf scanf puts getchar putchar fprintf sprintf snprintf sscanf fgets fputs stdin stdout stderr EOF FILE NULL',
    'stdlib.h': 'malloc calloc realloc free exit abs rand srand atoi atof qsort RAND_MAX EXIT_SUCCESS EXIT_FAILURE',
    'string.h': 'strlen strcpy strncpy strcat strcmp strncmp strchr strstr memset memcpy memcmp',
    'math.h': 'sqrt pow sin cos tan atan atan2 exp log log10 fabs floor ceil round fmod hypot',
    'ctype.h': 'isdigit isalpha isalnum isspace isupper islower toupper tolower',
    'stdbool.h': 'bool true false',
    'limits.h': 'INT_MAX INT_MIN LLONG_MAX LLONG_MIN UINT_MAX CHAR_MAX',
    'stdint.h': 'int64_t uint64_t int32_t uint32_t uint8_t',
    'time.h': 'time clock CLOCKS_PER_SEC',
    'assert.h': 'assert'
  },
  cpp: {
    'iostream': 'cout cin cerr endl', 'string': 'string getline to_string stoi stoll stod',
    'vector': 'vector', 'map': 'map multimap', 'set': 'set multiset', 'unordered_map': 'unordered_map', 'unordered_set': 'unordered_set',
    'queue': 'queue priority_queue', 'stack': 'stack', 'deque': 'deque', 'list': 'list', 'array': 'array', 'bitset': 'bitset',
    'algorithm': 'sort stable_sort reverse max min swap max_element min_element find count count_if binary_search lower_bound upper_bound fill unique next_permutation all_of any_of',
    'numeric': 'accumulate iota gcd lcm', 'iomanip': 'setw setprecision setfill fixed', 'utility': 'pair make_pair',
    'sstream': 'stringstream istringstream ostringstream', 'functional': 'function greater less', 'memory': 'unique_ptr shared_ptr make_unique make_shared',
    'tuple': 'tuple make_tuple tie',
    'cmath': 'sqrt pow abs sin cos tan floor ceil round log exp fabs hypot', 'cstdio': 'printf scanf puts', 'cstring': 'strlen strcpy strcmp memset',
    'cstdlib': 'rand srand exit malloc free', 'climits': 'INT_MAX INT_MIN LLONG_MAX LLONG_MIN', 'cassert': 'assert'
  },
  java: {   // package -> classes; java.lang needs no import
    'java.lang': 'System String StringBuilder Math Integer Long Double Character Boolean Object Exception RuntimeException',
    'java.util': 'Scanner ArrayList List HashMap Map HashSet Set TreeMap TreeSet LinkedHashMap LinkedHashSet LinkedList Queue Deque ArrayDeque PriorityQueue Stack Arrays Collections Random Iterator Comparator Collection Objects Optional StringJoiner InputMismatchException NoSuchElementException',
    'java.util.stream': 'Collectors IntStream Stream',
    'java.io': 'BufferedReader InputStreamReader IOException PrintWriter'
  },
  python: {   // module -> names; built-ins need no import
    'built-in': 'print input int float str bool len range list dict set tuple sorted sum min max abs round enumerate zip map filter reversed any all ord chr divmod pow isinstance type hex bin format open',
    'math': 'sqrt pi floor ceil factorial gcd lcm isqrt hypot log log2 log10 exp sin cos tan radians degrees inf comb perm',
    'random': 'randint random choice shuffle sample uniform seed',
    'collections': 'Counter deque defaultdict OrderedDict namedtuple',
    'itertools': 'permutations combinations product accumulate count cycle chain',
    'functools': 'lru_cache cache reduce cmp_to_key',
    'heapq': 'heappush heappop heapify nlargest nsmallest',
    'bisect': 'bisect_left bisect_right insort',
    'sys': 'sys stdin setrecursionlimit',
    'string': 'ascii_lowercase ascii_uppercase digits punctuation',
    'statistics': 'mean median mode stdev',
    'time': 'time sleep perf_counter',
    'datetime': 'datetime date timedelta',
    're': 're findall sub search match fullmatch',
    'fractions': 'Fraction', 'decimal': 'Decimal', 'json': 'json dumps loads'
  }
};
// common methods, offered after a dot (and anywhere else)
const METHODS = {
  java: 'println print printf length charAt substring equals equalsIgnoreCase compareTo indexOf contains toUpperCase toLowerCase trim split replace isEmpty toCharArray nextInt nextLine next nextDouble nextLong hasNext hasNextInt hasNextLine readLine size add get set remove put containsKey getOrDefault keySet values entrySet sort parseInt valueOf toString append reverse',
  python: 'append extend insert pop remove sort reverse index count split join strip lower upper replace startswith endswith find format items keys values get update add discard isdigit isalpha most_common appendleft popleft'
};
const NOT_STD = new Set(['cmath', 'cstdio', 'cstring', 'cstdlib', 'climits', 'cassert']);   // these names also work without std::
const HEADER_OF = {}, POOL = {};
for (const l of Object.keys(LANGS)) {
  HEADER_OF[l] = {};
  for (const [h, names] of Object.entries(LIB[l])) for (const n of names.split(' ')) if (!HEADER_OF[l][n]) HEADER_OF[l][n] = h;
  POOL[l] = [...KW[l].map(t => ({ text: t, tag: 'keyword' })), ...Object.entries(HEADER_OF[l]).filter(([n]) => !KW[l].includes(n)).map(([n, h]) => ({ text: n, tag: isClang(l) ? '<' + h + '>' : h }))];
  if (METHODS[l]) for (const m of METHODS[l].split(' ')) if (!HEADER_OF[l][m]) POOL[l].push({ text: m, tag: 'method' });
}
const PY_MODULES = Object.keys(LIB.python).filter(m => m !== 'built-in').concat(['os', 'copy', 'array', 'operator', 'typing', 'dataclasses', 'enum', 'textwrap', 'calendar']);
const JAVA_IMPORTS = ['java.util.*', 'java.util.Scanner', 'java.util.ArrayList', 'java.util.HashMap', 'java.util.Arrays', 'java.util.stream.*', 'java.io.*'];
const HEADERS = { c: [...Object.keys(LIB.c), 'stddef.h', 'stdarg.h', 'float.h', 'errno.h'], cpp: ['bits/stdc++.h', ...Object.keys(LIB.cpp)] };
const DIRECTIVES = ['include', 'define', 'undef', 'ifdef', 'ifndef', 'if', 'else', 'elif', 'endif', 'pragma'];

/* ---------- error hints: a plain explanation and, when possible, a fix ---------- */
// the same as util.js's PGUtil.esc (this file also runs in Node, where there is no window)
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const T = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
function distance(a, b) {   // edit distance, counting a swap of neighbours as one edit
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function closest(word, cands) {
  if (word.length < 3) return null;
  let best = null, bd = word.length <= 4 ? 1 : 2;
  for (const c of cands) { const k = distance(word, c) - (c.toLowerCase() === word.toLowerCase() ? .5 : 0); if (k <= bd && (best == null || k < bd)) { best = c; bd = k; } }
  return best;
}
const CPP_ONLY = { cout: 'In C, print with `printf("...")` from `<stdio.h>`.', cin: 'In C, read input with `scanf` from `<stdio.h>`.', endl: 'In C, end a line with `"\\n"` inside the printf string.', string: 'C has no string type; use a char array such as `char s[100];`.', vector: 'C has no vector; use an array such as `int a[100];`.' };
const SIMPLE = [
  [/^expected ';' after (struct|class|union)/, 'A struct or class definition ends with `};`: put a semicolon after its closing brace.'],
  [/^expected ';'/, 'Every statement ends with a semicolon `;`. It is usually missing at the end of the line before the marked spot.'],
  [/^expected '\}'/, 'A `{` is never closed. Add `}` where the block should end; the note below shows where the `{` opened.'],
  [/^expected '\)'/, 'A `(` is not closed. Add the missing `)`.'],
  [/^expected '\]'/, 'A `[` is not closed. Add the missing `]`.'],
  [/^extraneous closing brace/, 'There is one `}` too many here. Remove it, or check that the braces above are balanced.'],
  [/^expected '\(' after '(if|while|for|switch)'/, 'Put the condition in parentheses, for example `if (x > 0) { ... }`.'],
  [/^expected expression/, 'Clang expected a value here. Look for a missing operand (like `a + ;`), an extra symbol, or an unfinished line.'],
  [/^expected unqualified-id|^expected identifier or '\('/, 'Something is out of place. Often a `}` closed a function too early, or a statement is outside any function.'],
  [/^expected member name or ';' after declaration specifiers|^declaration does not declare anything/, 'A declaration is missing its variable name, e.g. `int count;`.'],
  [/^missing terminating " character/, 'A string is not closed. Add the closing `"` on the same line.'],
  [/^missing terminating ' character/, 'A character literal is not closed. A single character is written `\'a\'`; text uses double quotes: `"text"`.'],
  [/^format specifies type/, 'The `%` code does not match the value: `%d` int, `%ld` long, `%lld` long long, `%f` double (printf), `%lf` double (scanf), `%c` char, `%s` string.'],
  [/more '%' conversions than data arguments|data argument not used by format string/, 'The number of `%` codes in the format string does not match the number of values after it.'],
  [/^format string is not a string literal/, 'Pass the text as the format: `printf("%s", s)` instead of `printf(s)`.'],
  [/using the result of an assignment as a condition/, '`=` stores a value and `==` compares two values. In a condition you almost always want `==`.'],
  [/equality comparison result unused/, '`==` only compares. To store a value, use `=`.'],
  [/is uninitialized when used|may be uninitialized when used/, 'This variable is used before it is given a value, so it holds garbage. Give it a starting value, e.g. `= 0`.'],
  [/^unused variable/, 'This variable is declared but never used. Use it or delete it.'],
  [/^unused parameter/, 'This parameter is never used inside the function.'],
  [/non-void function does not return a value|control reaches end of non-void function|should return a value/, 'This function promises to return a value but can reach its end without `return`. Add a `return` statement.'],
  [/^redefinition of/, 'This name is declared twice in the same scope. Rename one, or to change the value write `x = ...` without the type.'],
  [/^no matching function for call/, 'No version of this function takes these arguments. Check how many arguments you pass and their types (see the notes).'],
  [/^too few arguments to function call/, 'The call passes fewer arguments than the function needs (the note shows its definition).'],
  [/^too many arguments to function call/, 'The call passes more arguments than the function takes (the note shows its definition).'],
  [/comparison of integers of different signs/, 'One side is unsigned (for example `v.size()`) and the other is signed. Use `size_t` for the loop variable, or compare with `(int)v.size()`.'],
  [/^array index .* is past the end of the array/, 'An array of size n has valid indexes 0 to n - 1 only.'],
  [/^invalid operands to binary expression/, 'This operator cannot be used with these two types (shown in the brackets).'],
  [/^(cannot initialize|assigning to|incompatible)/, 'The value has a different type from the variable it is stored in.'],
  [/^member reference type .* is a pointer/, 'Use `->` to reach a member through a pointer, e.g. `p->name`.'],
  [/^member reference type .* is not a pointer/, 'Use `.` (not `->`) for a variable that is not a pointer.'],
  [/^'main' must return 'int'/, 'Write `int main()` and end it with `return 0;`.'],
  [/is a private member of/, 'Private members can be used only inside the class. Make it `public:`, or add a public function that returns it.'],
  [/^division by zero/, 'Dividing by zero is undefined. Check the divisor.'],
  [/^implicit conversion .* changes value/, 'The value changes when converted (for example 3.7 becomes 3 in an int). Use a `double` variable, or round on purpose.'],
  [/expression result unused/, 'This line computes a value and then throws it away. Did you mean to assign it, print it, or use `==`/`=` differently?'],
  [/^switch case is in protected scope|^cannot jump from switch statement/, 'A variable declared inside a `case` needs its own block: wrap that case in `{ ... }`.'],
  [/^case value is not a constant expression/, 'A `case` label must be a constant, like `case 1:` or `case \'a\':`.']
];
/* hints shared by Java and Python */
// a fix that replaces the first whole-word `name` on a line
function swapWord(L, line, name, to) {
  const m = new RegExp('(^|[^\\w.])' + name.replace(/[$]/g, '\\$&') + '(?!\\w)').exec(L[line] || '');
  if (!m) return null;
  const c = m.index + m[1].length;
  return { label: `Change to ${to}`, edits: [{ l1: line, c1: c, l2: line, c2: c + name.length, text: to }] };
}
// a fix that adds text at the end of a line's code (before a trailing comment)
function appendToLine(L, line, text, commentMark) {
  const s = L[line];
  if (s == null) return null;
  let end = s.replace(/\s+$/, '').length;
  const k = s.indexOf(commentMark);
  if (k >= 0 && !/["']/.test(s.slice(0, k))) end = s.slice(0, k).replace(/\s+$/, '').length;
  return { label: `Add ${text.trim()} at the end of line ${line + 1}`, edits: [{ l1: line, c1: end, l2: line, c2: end, text }] };
}
const idsIn = src => [...new Set(src.match(/[A-Za-z_]\w{2,}/g) || [])];

const JAVA_SIMPLE = [
  [/^'\)' expected/, 'A `(` is not closed. Add the missing `)`.'],
  [/^'\]' expected/, 'A `[` is not closed. Add the missing `]`.'],
  [/^'(\(|\{)' expected/, 'Java expected `$1` here. Check the line against the usual form, e.g. `public static void main(String[] args) {`.'],
  [/reached end of file while parsing/, 'A `{` is never closed: the file ended while Java was still inside a class or method. Add the missing `}` at the end.'],
  [/class, interface, enum, or record expected/, 'This line is outside every class. There is probably one `}` too many above it, or this code belongs inside a class.'],
  [/^<identifier> expected/, 'Java expected a name here. Statements such as `System.out.println(...)` must be inside a method, for example inside `main`.'],
  [/^illegal start of (expression|type)/, 'Something is out of place: often a missing `}` or `)` on an earlier line, or a method written inside another method.'],
  [/^not a statement/, 'This line is a value on its own, not an action. Did you mean to store it (`x = ...`) or print it?'],
  [/^unclosed string literal/, 'A string is not closed. Add the closing `"` on the same line.'],
  [/^unclosed character literal|^empty character literal/, 'A `char` holds one character in single quotes, like `\'a\'`. Text uses double quotes: `"text"`.'],
  [/^incompatible types: possible lossy conversion from (\w+) to (\w+)/, 'A `$1` value may not fit in an `$2`. Convert it on purpose with a cast, for example `($2) x`, or change the variable\'s type.'],
  [/^incompatible types: (java\.lang\.)?String cannot be converted to (int|double|long)/, 'Text cannot be stored in a number variable. To turn text into a number use `Integer.parseInt(s)` or `Double.parseDouble(s)`; to read a number use `sc.nextInt()`.'],
  [/^incompatible types: (int|double|long|char) cannot be converted to (java\.lang\.)?String/, 'To store a number as text use `String.valueOf(n)` or `"" + n`.'],
  [/^incompatible types: .* cannot be converted to boolean/, 'A condition must be true or false. To compare, use `==` (not `=`), for example `if (x == 5)`.'],
  [/^incompatible types/, 'The value has a different type from the variable it is stored in.'],
  [/^missing return statement/, 'This method promises to return a value, but can reach its end without `return`. Add a `return` at the end.'],
  [/^variable (\w+) might not have been initialized/, 'Give `$1` a starting value before it is used, for example `int $1 = 0;`.'],
  [/^variable (\w+) is already defined/, '`$1` is declared twice in the same method. Rename one, or to change its value write `$1 = ...` without the type.'],
  [/^unreachable statement/, 'This line can never run, because a `return`, `break` or endless loop comes before it.'],
  [/^non-static (method|variable) (\w+).* cannot be referenced from a static context/, '`main` is `static`, so it can only use `static` methods and variables directly. Make `$2` `static`, or create an object first, for example `new Main()`.'],
  [/^bad operand types? for binary operator '(.+)'/, 'The operator `$1` cannot be used with these two types. To compare strings use `a.equals(b)`, not `==`.'],
  [/^cannot assign a value to final variable (\w+)/, '`$1` is `final`, so it cannot change after it gets its first value.'],
  [/^method (\w+) in class (\w+) cannot be applied to given types/, 'The call passes the wrong number or types of arguments for `$1`. Compare it with the method\'s definition.'],
  [/^(char|int|double|long|boolean) cannot be dereferenced/, '`$1` is a primitive type, so it has no methods. For example use `Character.isDigit(c)` rather than `c.isDigit()`.'],
  [/^array required, but (.+) found/, 'Only arrays can be indexed with `[ ]`. For a String use `s.charAt(i)`; for a List use `list.get(i)`.'],
  [/^incompatible types: unexpected return value|^cannot return a value from method whose result type is void/, 'This method is `void`, so it cannot return a value. Change `void` to the type it returns, or remove the value after `return`.'],
  [/^'else' without 'if'/, 'This `else` has no matching `if`. Look for a `;` right after `if (...)` or a misplaced `}`.'],
  [/^break outside switch or loop/, '`break` can only be used inside a loop or a `switch`.'],
  [/^(\w+) is abstract; cannot be instantiated/, '`$1` is abstract, so you cannot write `new $1(...)`. Create an object of a class that extends it.']
];
function explainJava(p, src) {
  const L = src.split('\n'), msg = p.msg, full = p.lines.join('\n');
  let m;
  if (/^';' expected/.test(msg)) return { text: 'Every statement ends with a semicolon `;`. Add it at the end of this line.', fix: appendToLine(L, p.line, ';', '//') };
  if ((m = msg.match(/^unreported exception (\S+); must be caught or declared to be thrown/))) {
    const i = L.findIndex(l => /static\s+void\s+main\s*\([^)]*\)/.test(l) && !/throws/.test(l));
    const k = i >= 0 ? L[i].search(/\)\s*\{?\s*$/) : -1;
    return { text: `This call can throw \`${m[1].split('.').pop()}\`. Either wrap it in \`try { ... } catch (Exception e) { ... }\`, or add \`throws Exception\` after \`main(String[] args)\`.`, fix: k >= 0 ? { label: 'Add throws Exception to main', edits: [{ l1: i, c1: k + 1, l2: i, c2: k + 1, text: ' throws Exception' }] } : null };
  }
  if ((m = msg.match(/^package (\w+) does not exist/))) {
    const c = closest(m[1], [...Object.keys(HEADER_OF.java), ...idsIn(src).filter(x => x !== m[1])]);
    return c ? { text: `Did you mean \`${c}\`? Names must be spelled exactly, and upper and lower case are different.`, fix: swapWord(L, p.line, m[1], c) }
             : { text: `Java does not know \`${m[1]}\`. Check the spelling, or add the \`import\` it needs.` };
  }
  if (/^cannot find symbol/.test(msg)) {
    const s = full.match(/symbol:\s+(variable|class|method)\s+(\w+)/);
    if (!s) return { text: 'Java does not know this name. Check the spelling: names are case-sensitive.' };
    const [, kind, name] = s, pkg = HEADER_OF.java[name];
    if (kind === 'class' && pkg && pkg !== 'java.lang' && !new RegExp(`import\\s+${pkg.replace(/\./g, '\\.')}\\.(\\*|${name})\\s*;`).test(src)) {
      let at = -1; L.forEach((l, i) => { if (/^\s*(import|package)\b/.test(l)) at = i; });
      return { text: `\`${name}\` is in \`${pkg}\`. Add \`import ${pkg}.${name};\` at the top of the file (or \`import ${pkg}.*;\` for the whole package).`, fix: { label: `Add import ${pkg}.${name};`, edits: [{ l1: at + 1, c1: 0, l2: at + 1, c2: 0, text: `import ${pkg}.${name};\n` }] } };
    }
    const c = closest(name, [...KW.java, ...Object.keys(HEADER_OF.java), ...METHODS.java.split(' '), ...idsIn(src).filter(x => x !== name)]);
    if (c) return { text: `Did you mean \`${c}\`? Names must be spelled exactly, and upper and lower case are different.`, fix: swapWord(L, p.line, name, c) };
    if (kind === 'class') return { text: `There is no class \`${name}\`. Check the spelling (class names start with a capital letter), or add the \`import\` it needs.` };
    if (kind === 'method') return { text: `There is no method \`${name}\` with these arguments here. Check the spelling, and the number and types of the arguments.` };
    return { text: `\`${name}\` has not been declared. Declare it before using it (for example \`int ${name} = 0;\`), and check it is not declared inside a \`{ }\` block that has already ended.` };
  }
  for (const [re, text] of JAVA_SIMPLE) if ((m = msg.match(re))) return { text: text.replace(/\$(\d)/g, (_, i) => m[i] || '') };
  return null;
}

const PY_SIMPLE = [
  [/^SyntaxError: '([(\[{])' was never closed/, 'A `$1` on this line is never closed. Add the matching closing bracket.'],
  [/^SyntaxError: unmatched '(.)'/, 'There is an extra `$1` here with no opening bracket before it.'],
  [/^SyntaxError: closing parenthesis '(.)' does not match opening parenthesis '(.)'/, 'The brackets are mixed up: `$2` is closed with `$1`.'],
  [/^SyntaxError: unterminated (triple-quoted )?string literal/, 'A string is not closed. Add the closing quote.'],
  [/^SyntaxError: invalid syntax\. Maybe you meant '==' or ':=' instead of '='/, 'To compare, use `==`. A single `=` stores a value and cannot be used in a condition.'],
  [/^SyntaxError: invalid syntax\. Perhaps you forgot a comma/, 'Items in a list, a tuple or a function call are separated by commas.'],
  [/^SyntaxError: invalid character '(.)'/, 'This line contains `$1`, which Python does not accept. It is often a curly quote or dash pasted from a document: retype it.'],
  [/^SyntaxError: Missing parentheses in call to 'print'/, 'In Python 3, `print` is a function: write `print("text")`.'],
  [/^SyntaxError: cannot assign to/, 'The left side of `=` must be a variable. To compare, use `==`.'],
  [/^SyntaxError: '(return|yield)' outside function/, '`$1` can only be used inside a function (`def`).'],
  [/^SyntaxError: '(break|continue)' (outside loop|not properly in loop)/, '`$1` can only be used inside a `for` or `while` loop.'],
  [/^SyntaxError: invalid decimal literal/, 'A name cannot start with a digit, and a number cannot have letters right after it (write `2 * x`, not `2x`).'],
  [/^SyntaxError/, 'Python could not understand this line. Look for a missing bracket, quote, comma or colon here or on the line above.'],
  [/^IndentationError: expected an indented block/, 'The line after a `:` must be indented (4 spaces) to show it belongs to that block.'],
  [/^IndentationError: unexpected indent/, 'This line is indented more than the lines around it. Remove the extra spaces at its start.'],
  [/^IndentationError: unindent does not match/, 'This line\'s indentation does not line up with any block above. Use 4 spaces per level everywhere.'],
  [/^TabError/, 'Tabs and spaces are mixed in the indentation. Use only spaces.'],
  [/^TypeError: can only concatenate str \(not "(\w+)"\) to str/, 'This value is a `$1`, not text, so it cannot be joined to text with `+`. Convert it with `str(x)`, or use an f-string: `f"Total: {x}"`.'],
  [/^TypeError: (unsupported operand type\(s\)|'.+' not supported between instances of) .*'str'/, 'One value is text (`str`) and the other a number. `input()` always returns text: convert it with `int(input())` or `float(input())`.'],
  [/^TypeError: (\w+)\(\) missing (\d+) required positional argument/, 'The call to `$1()` passes too few arguments. Compare it with its `def` line.'],
  [/^TypeError: (\w+\.)?(\w+)\(\) takes (\d+) positional arguments? but (\d+) (were|was) given/, 'The call to `$2()` passes too many arguments. Methods in a class need `self` as their first parameter.'],
  [/^TypeError: '(\w+)' object is not subscriptable/, 'A `$1` cannot be indexed with `[ ]`.'],
  [/^TypeError: '(\w+)' object is not callable/, 'A `$1` is not a function. Perhaps a variable has the same name as a function (for example `sum = 0` hides `sum()`).'],
  [/^TypeError: '(\w+)' object is not iterable/, 'A `for` loop needs a sequence. To repeat something n times, use `range(n)`.'],
  [/^TypeError: (list|string|tuple) indices must be integers/, 'Positions must be whole numbers. `/` gives a decimal; use `//` or `int(...)`.'],
  [/^TypeError: '(\w+)' object does not support item assignment/, 'A `$1` cannot be changed in place. Build a new one, or use a list.'],
  [/^ValueError: invalid literal for int\(\) with base 10: '(.*)'/, '`int()` could not turn `\'$1\'` into a number. Each `input()` reads one whole line; for several numbers on one line use `list(map(int, input().split()))`.'],
  [/^ValueError: could not convert string to float/, '`float()` could not turn this text into a number. Check the Input box.'],
  [/^ValueError: (not enough|too many) values to unpack/, 'The number of variables on the left does not match the number of values on the right.'],
  [/^ZeroDivisionError/, 'A number is divided by zero. Check the divisor before dividing.'],
  [/^IndexError: (list|string|tuple) index out of range/, 'The position is outside the $1: valid positions are 0 to `len(x) - 1`.'],
  [/^IndexError: pop from empty/, 'There is nothing left to remove. Check `if items:` first.'],
  [/^KeyError: (.*)/, 'The dictionary has no key $1. Check with `if key in d:` first, or use `d.get(key, default)`.'],
  [/^AttributeError: '(\w+)' object has no attribute '(\w+)'/, 'A `$1` has no `$2`. (Lists add items with `.append()`; strings cannot be changed in place.)'],
  [/^AttributeError: module '(\w+)' has no attribute '(\w+)'/, 'The `$1` module has no `$2`. Check the spelling.'],
  [/^EOFError/, '`input()` ran out of input. Add more lines in the Input box: each `input()` reads one line.'],
  [/^RecursionError/, 'The function calls itself too many times. Check that the recursion has a base case that stops it.'],
  [/^ModuleNotFoundError: No module named '(\w+)'/, 'Only Python\'s standard library is available here (math, random, collections and so on), not `$1`.'],
  [/^UnboundLocalError: cannot access local variable '(\w+)'/, '`$1` is assigned inside this function, so Python treats it as a new local variable. Pass it in as a parameter, or write `global $1` at the start of the function.'],
  [/^OverflowError/, 'The number is too large for this operation (for example `math.exp` of a big number, or a float that is too big).']
];
function explainPython(msg, line, src) {
  const L = src.split('\n');
  let m;
  if (/^SyntaxError: expected ':'/.test(msg)) return { text: 'Lines that start a block (`if`, `elif`, `else`, `for`, `while`, `def`, `class`, `try`, `except`, `with`) end with a colon `:`.', fix: appendToLine(L, line, ':', '#') };
  if ((m = msg.match(/^NameError: name '(\w+)' is not defined(?:\. Did you mean: '(\w+)'\?)?/))) {
    const name = m[1], mod = HEADER_OF.python[name];
    if (PY_MODULES.includes(name)) return { text: `\`${name}\` is a module. Add \`import ${name}\` at the top of the file.`, fix: { label: `Add import ${name}`, edits: [{ l1: 0, c1: 0, l2: 0, c2: 0, text: `import ${name}\n` }] } };
    if (mod && mod !== 'built-in') return { text: `\`${name}\` is in the \`${mod}\` module. Add \`from ${mod} import ${name}\` at the top, or \`import ${mod}\` and write \`${mod}.${name}\`.`, fix: { label: `Add from ${mod} import ${name}`, edits: [{ l1: 0, c1: 0, l2: 0, c2: 0, text: `from ${mod} import ${name}\n` }] } };
    const c = m[2] || closest(name, [...KW.python, ...Object.keys(HEADER_OF.python), ...idsIn(src).filter(x => x !== name)]);
    if (c) return { text: `Did you mean \`${c}\`? Names must be spelled exactly, and upper and lower case are different (\`True\`, \`False\`, \`None\` start with a capital).`, fix: line >= 0 ? swapWord(L, line, name, c) : null };
    return { text: `\`${name}\` has not been given a value yet. Assign it first (for example \`${name} = 0\`), and check the spelling. To use text, put it in quotes: \`"${name}"\`.` };
  }
  if ((m = msg.match(/^AttributeError: .* has no attribute '(\w+)'\. Did you mean: '(\w+)'\?/))) return { text: `Did you mean \`.${m[2]}\`?`, fix: line >= 0 ? swapWord(L, line, m[1], m[2]) : null };
  for (const [re, text] of PY_SIMPLE) if ((m = msg.match(re))) return { text: text.replace(/\$(\d)/g, (_, i) => m[i] || '') };
  return null;
}

function explain(p, src, lang) {
  if (lang === 'java') return explainJava(p, src);
  const L = src.split('\n'), msg = p.msg;
  const at = (n) => (L[p.line] || '').substr(p.col, n.length) === n;
  const swap = (n, to) => at(n) ? { label: `Change to ${to}`, edits: [{ l1: p.line, c1: p.col, l2: p.line, c2: p.col + n.length, text: to }] } : null;
  let m;
  if ((m = msg.match(/^'([^']+)' file not found/))) {
    if (m[1] === 'bits/stdc++.h' && lang === 'c') return { text: '`<bits/stdc++.h>` is a C++ header, but the language is set to C. Switch the language to C++, or include C headers such as `<stdio.h>`.' };
    const c = closest(m[1], HEADERS[lang]), k = (L[p.line] || '').indexOf(m[1]);
    if (lang === 'c' && LIB.cpp[m[1]] != null) return { text: `\`<${m[1]}>\` is a C++ header, but the language is set to C. Switch to C++, or use C headers such as \`<stdio.h>\`.` };
    return { text: c ? `There is no header \`<${m[1]}>\`. Did you mean \`<${c}>\`?` : `There is no header \`<${m[1]}>\`. Check the spelling.`, fix: c && k >= 0 ? { label: `Change to <${c}>`, edits: [{ l1: p.line, c1: k, l2: p.line, c2: k + m[1].length, text: c }] } : null };
  }
  if ((m = msg.match(/^(use of undeclared identifier|unknown type name|call to undeclared (?:library )?function|implicitly declaring library function|no (?:member|type|template) named) '(\w+)'/))) {
    const name = m[2], isType = /type|template/.test(m[1]), isFn = /function/.test(m[1]);
    const dym = msg.match(/did you mean '([^']+)'/);
    if (dym && dym[1] === 'std::' + name) return { text: `\`${name}\` is in the \`std\` namespace. Write \`std::${name}\`, or add \`using namespace std;\` after the includes.` };
    if (dym) return { text: `Did you mean \`${dym[1]}\`? Names must be spelled exactly, and upper and lower case are different.` };
    if (/did you mean/.test(msg)) return { text: 'Clang found a similar name. Check the spelling: names are case-sensitive.' };
    if (lang === 'c' && CPP_ONLY[name]) return { text: `\`${name}\` is C++, but the language is set to C. ${CPP_ONLY[name]} Or switch the language to C++.` };
    if (name === 'std') return { text: '`std` is the C++ standard library. Include the header you need first, e.g. `#include <iostream>`.' };
    const h = HEADER_OF[lang][name];
    if (h) {
      const included = new RegExp('#\\s*include\\s*<' + h.replace(/[.+]/g, '\\$&') + '>').test(src);
      const needStd = lang === 'cpp' && !NOT_STD.has(h) && !/using\s+namespace\s+std\s*;/.test(src) && !(L[p.line] || '').slice(0, p.col).endsWith('std::');
      if (!included) {
        let at = -1; L.forEach((l, i) => { if (/^\s*#\s*include\b/.test(l)) at = i; });
        return { text: `\`${name}\` comes from \`<${h}>\`. Add \`#include <${h}>\` at the top of the file.` + (needStd ? ` Then write \`std::${name}\`, or add \`using namespace std;\` after the includes.` : ''), fix: { label: `Add #include <${h}>`, edits: [{ l1: at + 1, c1: 0, l2: at + 1, c2: 0, text: `#include <${h}>\n` }] } };
      }
      if (needStd) return { text: `\`${name}\` is in the \`std\` namespace. Write \`std::${name}\`, or add \`using namespace std;\` after the includes.`, fix: swap(name, 'std::' + name) };
    }
    const c = closest(name, [...KW[lang], ...Object.keys(HEADER_OF[lang])]);
    if (c) return { text: `Did you mean ${KW[lang].includes(c) ? 'the keyword ' : ''}\`${c}\`? Names must be spelled exactly, and upper and lower case are different.`, fix: swap(name, c) };
    if (isType) return { text: `\`${name}\` is not a type Clang knows. Check the spelling, include the header that defines it, or define it (for example as a struct) above this line.` };
    if (isFn) return { text: `There is no function \`${name}\` above this line. Define it, or write its prototype above \`main\`, and check the spelling.` };
    return { text: `\`${name}\` has not been declared. Declare it before using it (for example \`int ${name} = 0;\`) and check the spelling: names are case-sensitive.` };
  }
  if (/(if statement|for loop|while loop) has empty body/.test(msg))
    return { text: 'There is a `;` right after the condition, so the body is empty and the next lines are not part of it. Remove that `;`.', fix: at(';') ? { label: 'Remove the ;', edits: [{ l1: p.line, c1: p.col, l2: p.line, c2: p.col + 1, text: '' }] } : null };
  for (const [re, text] of SIMPLE) if (re.test(msg)) return { text };
  return null;
}
const unC = s => s.replace(/\\(?:([0-7]{1,3})|(.))/g, (_, o, c) => o ? String.fromCharCode(parseInt(o, 8)) : ({ n: '\n', t: '\t' }[c] || c));
function describe(edits, src) {
  const L = src.split('\n'), q = s => '"' + s.replace(/\n/g, '⏎') + '"';
  return edits.map(e => {
    const old = e.l1 === e.l2 ? (L[e.l1] || '').slice(e.c1, e.c2) : '…';
    return !old ? `Insert ${q(e.text)}` : !e.text ? `Remove ${q(old)}` : `Change ${q(old)} to ${q(e.text)}`;
  }).join(', ');
}
// Group clang's output: each error or warning with its notes, source excerpt and fix-its.
function parseDiag(diag) {
  const head = /^(?:\.\/)?([\w.\-\/]+\.(?:c|cc|cpp|cxx|h|hh|hpp|hxx|java|py)):(\d+)(?::(\d+))?: (fatal error|error|warning|note): (.*)$/, fixit = /^fix-it:"[^"]*":\{(\d+):(\d+)-(\d+):(\d+)\}:"(.*)"$/;
  const groups = []; let cur = null, item = null;
  for (const line of diag.replace(/\n$/, '').split('\n')) {
    const f = line.match(fixit);
    if (f) { if (item) item.edits.push({ l1: f[1] - 1, c1: f[2] - 1, l2: f[3] - 1, c2: f[4] - 1, text: unC(f[5]) }); continue; }
    const m = line.match(head);
    if (m) {
      item = { file: m[1], line: m[2] - 1, col: m[3] ? m[3] - 1 : 0, hasCol: !!m[3], kind: m[4], msg: m[5], lines: [line], edits: [] };
      item.pre = `${m[1]}:${m[2]}${m[3] ? ':' + m[3] : ''}`;
      if (m[4] === 'note' && cur) cur.notes.push(item); else { cur = { main: item, notes: [] }; groups.push(cur); }
    } else if (item) item.lines.push(line);
    else groups.push({ main: { lines: [line], edits: [] }, notes: [] });
  }
  return groups;
}


{
  const api = { KW, LIB, METHODS, NOT_STD, HEADER_OF, POOL, PY_MODULES, JAVA_IMPORTS, HEADERS, DIRECTIVES, esc, T, distance, closest, explain, explainJava, explainPython, describe, parseDiag, unC };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PGDiag = api;
}
})(typeof self !== 'undefined' ? self : this);
