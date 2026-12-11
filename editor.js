// The code editor page (index.html): editor, files, examples, guide, suggestions, running the program
// (Clang, Pyodide, javac + TeaVM), practice problems, and the desktop app's files and exam mode.
(function () {
  const $ = PGUtil.$;
  const EXAMPLES = {
    c: {
      'Hello, world': ['#include <stdio.h>\n\nint main(void) {\n    printf("Hello, world!\\n");\n    return 0;\n}\n', ''],
      'Read two numbers': ['#include <stdio.h>\n\nint main(void) {\n    int a, b;\n    scanf("%d %d", &a, &b);\n    printf("%d + %d = %d\\n", a, b, a + b);\n    printf("%d * %d = %d\\n", a, b, a * b);\n    return 0;\n}\n', '5 7'],
      'Loops: multiplication table': ['#include <stdio.h>\n\nint main(void) {\n    int n = 5;\n    for (int i = 1; i <= 10; i++)\n        printf("%d x %2d = %3d\\n", n, i, n * i);\n    return 0;\n}\n', ''],
      'Arrays: bubble sort': ['#include <stdio.h>\n\nint main(void) {\n    int a[] = {5, 2, 9, 1, 7, 3};\n    int n = sizeof a / sizeof a[0];\n    for (int i = 0; i < n - 1; i++)\n        for (int j = 0; j < n - 1 - i; j++)\n            if (a[j] > a[j + 1]) {\n                int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;\n            }\n    for (int i = 0; i < n; i++) printf("%d ", a[i]);\n    printf("\\n");\n    return 0;\n}\n', ''],
      'Recursion: factorial and Fibonacci': ['#include <stdio.h>\n\nlong long fact(int n) { return n <= 1 ? 1 : n * fact(n - 1); }\nint fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }\n\nint main(void) {\n    for (int i = 0; i <= 10; i++)\n        printf("%2d! = %-8lld  F(%d) = %d\\n", i, fact(i), i, fib(i));\n    return 0;\n}\n', ''],
      'Structs and pointers': ['#include <stdio.h>\n#include <string.h>\n\nstruct Student { char name[20]; int marks; };\n\nvoid bonus(struct Student *s, int extra) { s->marks += extra; }\n\nint main(void) {\n    struct Student st[3] = {{"Rahim", 72}, {"Karim", 85}, {"Ayesha", 91}};\n    bonus(&st[0], 5);\n    for (int i = 0; i < 3; i++)\n        printf("%-8s %d\\n", st[i].name, st[i].marks);\n    return 0;\n}\n', ''],
      'Math library': ['#include <stdio.h>\n#include <math.h>\n\nint main(void) {\n    double x;\n    while (scanf("%lf", &x) == 1)\n        printf("sqrt(%g) = %.4f   sin(%g) = %.4f\\n", x, sqrt(x), x, sin(x));\n    return 0;\n}\n', '2 9 3.14159']
    },
    cpp: {
      'Hello, world': ['#include <iostream>\n\nint main() {\n    std::cout << "Hello, world!" << std::endl;\n    return 0;\n}\n', ''],
      'Read input with cin': ['#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    int age;\n    cin >> name >> age;\n    cout << "Hi " << name << ", next year you will be " << age + 1 << ".\\n";\n    return 0;\n}\n', 'Mazhar 21'],
      'vector and sort': ['#include <algorithm>\n#include <iostream>\n#include <numeric>\n#include <vector>\nusing namespace std;\n\nint main() {\n    vector<int> v;\n    int x;\n    while (cin >> x) v.push_back(x);\n    sort(v.begin(), v.end());\n    cout << "sorted:";\n    for (int y : v) cout << \' \' << y;\n    cout << "\\nsum: " << accumulate(v.begin(), v.end(), 0) << "\\n";\n    return 0;\n}\n', '42 7 19 3 88 1'],
      'map: word count': ['#include <iostream>\n#include <map>\n#include <string>\nusing namespace std;\n\nint main() {\n    map<string, int> count;\n    string w;\n    while (cin >> w) count[w]++;\n    for (const auto& [word, c] : count)\n        cout << word << ": " << c << "\\n";\n    return 0;\n}\n', 'the cat and the dog and the bird'],
      'Classes': ['#include <iostream>\n#include <string>\nusing namespace std;\n\nclass Shape {\npublic:\n    virtual double area() const = 0;\n    virtual string name() const = 0;\n    virtual ~Shape() = default;\n};\n\nclass Rect : public Shape {\n    double w, h;\npublic:\n    Rect(double w, double h) : w(w), h(h) {}\n    double area() const override { return w * h; }\n    string name() const override { return "rectangle"; }\n};\n\nclass Circle : public Shape {\n    double r;\npublic:\n    explicit Circle(double r) : r(r) {}\n    double area() const override { return 3.14159265 * r * r; }\n    string name() const override { return "circle"; }\n};\n\nint main() {\n    Rect a(3, 4);\n    Circle b(2);\n    const Shape* shapes[] = {&a, &b};\n    for (const Shape* s : shapes)\n        cout << s->name() << " area = " << s->area() << "\\n";\n    return 0;\n}\n', ''],
      'Dynamic programming: LCS': ['#include <iostream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nint main() {\n    string x, y;\n    cin >> x >> y;\n    int m = x.size(), n = y.size();\n    vector<vector<int>> c(m + 1, vector<int>(n + 1, 0));\n    for (int i = 1; i <= m; i++)\n        for (int j = 1; j <= n; j++)\n            c[i][j] = x[i - 1] == y[j - 1] ? c[i - 1][j - 1] + 1 : max(c[i - 1][j], c[i][j - 1]);\n    string lcs;\n    for (int i = m, j = n; i > 0 && j > 0;) {\n        if (x[i - 1] == y[j - 1]) { lcs = x[i - 1] + lcs; i--; j--; }\n        else if (c[i - 1][j] >= c[i][j - 1]) i--;\n        else j--;\n    }\n    cout << "LCS length " << c[m][n] << ": " << lcs << "\\n";\n    return 0;\n}\n', 'ABCBDAB BDCABA'],
      'Templates and lambdas': ['#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\ntemplate <typename T>\nT biggest(const vector<T>& v) { return *max_element(v.begin(), v.end()); }\n\nint main() {\n    vector<int> a{4, 8, 15, 16, 23, 42};\n    vector<double> b{2.5, 1.5, 9.75};\n    cout << biggest(a) << " " << biggest(b) << "\\n";\n    auto evens = count_if(a.begin(), a.end(), [](int x) { return x % 2 == 0; });\n    cout << evens << " even numbers\\n";\n    return 0;\n}\n', '']
    },
    java: {
      'Hello, world': [String.raw`public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, world!");
    }
}
`, ''],
      'Read input with Scanner': [String.raw`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String name = sc.next();
        int age = sc.nextInt();
        System.out.println("Hi " + name + ", next year you will be " + (age + 1) + ".");
    }
}
`, 'Mazhar 21'],
      'Loops and arrays: bubble sort': [String.raw`import java.util.Arrays;

public class Main {
    public static void main(String[] args) {
        int[] a = {5, 2, 9, 1, 7, 3};
        for (int i = 0; i < a.length - 1; i++)
            for (int j = 0; j < a.length - 1 - i; j++)
                if (a[j] > a[j + 1]) {
                    int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
                }
        System.out.println(Arrays.toString(a));
        for (int i = 1; i <= 5; i++)
            System.out.printf("%d x %d = %2d%n", 7, i, 7 * i);
    }
}
`, ''],
      'Methods and recursion': [String.raw`public class Main {
    static long factorial(int n) {
        return n <= 1 ? 1 : n * factorial(n - 1);
    }

    static int fib(int n) {
        return n < 2 ? n : fib(n - 1) + fib(n - 2);
    }

    public static void main(String[] args) {
        for (int i = 0; i <= 10; i++)
            System.out.println(i + "! = " + factorial(i) + ",  F(" + i + ") = " + fib(i));
    }
}
`, ''],
      'Classes and objects': [String.raw`import java.util.ArrayList;
import java.util.List;

abstract class Shape {
    abstract double area();
    abstract String name();
}

class Rect extends Shape {
    private final double w, h;
    Rect(double w, double h) { this.w = w; this.h = h; }
    double area() { return w * h; }
    String name() { return "rectangle"; }
}

class Circle extends Shape {
    private final double r;
    Circle(double r) { this.r = r; }
    double area() { return Math.PI * r * r; }
    String name() { return "circle"; }
}

public class Main {
    public static void main(String[] args) {
        List<Shape> shapes = new ArrayList<>();
        shapes.add(new Rect(3, 4));
        shapes.add(new Circle(2));
        for (Shape s : shapes)
            System.out.printf("%s area = %.2f%n", s.name(), s.area());
    }
}
`, ''],
      'ArrayList and HashMap: word count': [String.raw`import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        Map<String, Integer> count = new TreeMap<>();   // TreeMap keeps the words sorted
        List<String> words = new ArrayList<>();
        while (sc.hasNext()) {
            String w = sc.next();
            words.add(w);
            count.put(w, count.getOrDefault(w, 0) + 1);
        }
        System.out.println(words.size() + " words");
        for (Map.Entry<String, Integer> e : count.entrySet())
            System.out.println(e.getKey() + ": " + e.getValue());
    }
}
`, 'the cat and the dog and the bird'],
      'Strings: palindromes': [String.raw`import java.util.Scanner;

public class Main {
    static boolean isPalindrome(String s) {
        String t = s.toLowerCase().replaceAll("[^a-z0-9]", "");
        return new StringBuilder(t).reverse().toString().equals(t);
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        while (sc.hasNextLine()) {
            String line = sc.nextLine();
            System.out.println(line + " -> " + (isPalindrome(line) ? "palindrome" : "not a palindrome"));
        }
    }
}
`, 'Racecar\nhello\nNever odd or even']
    },
    python: {
      'Hello, world': [String.raw`print("Hello, world!")
`, ''],
      'Read input': [String.raw`name = input()
age = int(input())
print(f"Hi {name}, next year you will be {age + 1}.")

numbers = list(map(int, input().split()))
print("sum:", sum(numbers), " largest:", max(numbers))
`, 'Mazhar\n21\n4 8 15 16 23 42'],
      'Loops and lists': [String.raw`a = [5, 2, 9, 1, 7, 3]

# bubble sort
for i in range(len(a) - 1):
    for j in range(len(a) - 1 - i):
        if a[j] > a[j + 1]:
            a[j], a[j + 1] = a[j + 1], a[j]
print(a)

for i in range(1, 6):
    print(f"7 x {i} = {7 * i:2}")

squares = [x * x for x in range(10) if x % 2 == 0]
print(squares)
`, ''],
      'Functions and recursion': [String.raw`from functools import lru_cache

def factorial(n):
    return 1 if n <= 1 else n * factorial(n - 1)

@lru_cache(maxsize=None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

for i in range(11):
    print(f"{i}! = {factorial(i)},  F({i}) = {fib(i)}")
print("F(90) =", fib(90))
`, ''],
      'Dictionaries: word count': [String.raw`from collections import Counter

text = input()
words = text.split()
count = {}
for w in words:
    count[w] = count.get(w, 0) + 1

for word in sorted(count):
    print(f"{word}: {count[word]}")

print("most common:", Counter(words).most_common(2))
`, 'the cat and the dog and the bird'],
      'Classes and objects': [String.raw`import math

class Shape:
    def area(self):
        raise NotImplementedError

class Rect(Shape):
    def __init__(self, w, h):
        self.w, self.h = w, h
    def area(self):
        return self.w * self.h

class Circle(Shape):
    def __init__(self, r):
        self.r = r
    def area(self):
        return math.pi * self.r ** 2

for s in [Rect(3, 4), Circle(2)]:
    print(f"{type(s).__name__} area = {s.area():.2f}")
`, ''],
      'Sorting with keys': [String.raw`students = [("Rahim", 72), ("Ayesha", 91), ("Karim", 85)]

by_mark = sorted(students, key=lambda s: s[1], reverse=True)
for rank, (name, mark) in enumerate(by_mark, start=1):
    print(rank, name, mark)

best = max(students, key=lambda s: s[1])
print("best:", best[0])
`, '']
    }
  };
  // per-language settings: file name, editor mode, version menu, what reads the Input box
  const LANGS = {
    c: { file: 'main.c', mode: 'text/x-csrc', label: 'C', reads: 'scanf' },
    cpp: { file: 'main.cpp', mode: 'text/x-c++src', label: 'C++', reads: 'cin' },
    java: { file: 'Main.java', mode: 'text/x-java', label: 'Java', reads: 'Scanner / BufferedReader' },
    python: { file: 'main.py', mode: 'text/x-python', label: 'Python', reads: 'input()' }
  };
  const STDS = { c: ['c17', 'c11', 'c99', 'c89', 'c23'], cpp: ['c++20', 'c++17', 'c++14', 'c++11', 'c++23'], java: ['Java 25'], python: ['Python 3.14'] };
  const isClang = l => l === 'c' || l === 'cpp';
  // the Example menu: the first examples, then the groups from examples-*.js (classic programs, patterns, algorithms…)
  const EX_GROUPS = {};
  for (const l of Object.keys(EXAMPLES)) {
    EX_GROUPS[l] = { 'Getting started': Object.keys(EXAMPLES[l]) };
    for (const [group, name, code, input, files] of (window.MORE_EXAMPLES || {})[l] || []) {
      (EX_GROUPS[l][group] = EX_GROUPS[l][group] || []).push(name);
      EXAMPLES[l][name] = [code, input, files];
    }
  }
  const store = PGUtil.store('ccp.');

  let lang = LANGS[store.get('lang')] ? store.get('lang') : 'cpp';

  /* ---------- theme ---------- */
  // the simulations use the same Light / Dark / System setting as the playground
  const themeFrame = f => { try { const t = document.documentElement.dataset.theme, r = f.contentDocument.documentElement; if (t) r.dataset.theme = t; else delete r.dataset.theme; } catch (_) {} };
  $('theme').value = store.get('theme') || 'system';
  $('theme').onchange = () => {
    const t = $('theme').value;
    store.set('theme', t);
    if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    themeFrame($('simFrame'));
  };
  $('simFrame').addEventListener('load', () => themeFrame($('simFrame')));
  const cm = CodeMirror($('editor'), { lineNumbers: true, indentUnit: 4, tabSize: 4, matchBrackets: true, autoCloseBrackets: true, mode: 'text/x-c++src', extraKeys: { 'Ctrl-Enter': () => runNow(), 'Cmd-Enter': () => runNow(), Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    ') } });
  // font, size, tabs, formatting and naming tips (editor-kit.js); the parser comes from visualize.js once it has loaded
  const kit = EditorKit.attach(cm, { lang: () => lang, naming: true, chip: $('nameChip'),
    parser: l => window.PGParser ? window.PGParser(l) : null, enabled: () => !examOn && $('sugg').checked });
  $('fmtBtn').onclick = () => { EditorKit.format(cm); cm.focus(); };
  $('edSet').onclick = () => EditorKit.openSettings();


  /* ---------- the program's files: the main file (main.cpp, Main.java, main.py…) plus extra files ---------- */
  // Extra files are kept per language. C/C++: every .c/.cpp is compiled and linked, headers can be #included.
  // Java: all files are compiled together. Python: the files sit next to main.py, so "import shapes" works.
  const mainDoc = cm.getDoc();
  let extra = [];                 // [{ name, doc }] for the current language
  const EXT_MODE = n => /\.(c|h)$/i.test(n) && lang === 'c' ? 'text/x-csrc' : /\.(cpp|cc|cxx|h|hh|hpp|hxx)$/i.test(n) ? 'text/x-c++src' : /\.java$/i.test(n) ? 'text/x-java' : /\.py$/i.test(n) ? 'text/x-python' : LANGS[lang].mode;
  const KINDS = {
    c: [['Header + source (.h + .c)', 'pair'], ['Source file (.c)', 'c'], ['Header (.h)', 'h']],
    cpp: [['Class (.h + .cpp)', 'class'], ['Subclass of… (.h)', 'sub'], ['Header (.h)', 'h'], ['Source file (.cpp)', 'cpp']],
    java: [['Class', 'class'], ['Subclass of…', 'sub'], ['Interface', 'iface'], ['Abstract class', 'abstract']],
    python: [['Module (.py)', 'mod'], ['Class (.py)', 'class'], ['Subclass of… (.py)', 'sub']]
  };
  function loadExtra() {
    const list = PGUtil.loadJSON(store, 'files.' + lang, [], Array.isArray);
    extra = list.filter(f => f && f.name).map(f => ({ name: f.name, doc: CodeMirror.Doc(f.text || '', EXT_MODE(f.name)) }));
    if (cm.getDoc() !== mainDoc) cm.swapDoc(mainDoc);
    renderFiles();
  }
  function saveExtra() { store.set('files.' + lang, JSON.stringify(extra.map(x => ({ name: x.name, text: x.doc.getValue() })))); }
  const isMain = name => !name || name === LANGS[lang].file;
  function docOf(name) { if (isMain(name)) return mainDoc; const n = String(name).replace(/^\.\//, ''); const x = extra.find(x => x.name === n); return x ? x.doc : null; }
  const viewing = () => cm.getDoc() === mainDoc ? '' : (extra.find(x => x.doc === cm.getDoc()) || {}).name || '';
  function showFile(name) {
    const d = docOf(name) || mainDoc;
    if (cm.getDoc() !== d) cm.swapDoc(d);
    $('fname').textContent = d === mainDoc ? ($('fname').dataset.main || LANGS[lang].file) : name;
    renderFiles();
  }
  const projectFiles = () => extra.map(x => ({ name: x.name, text: x.doc.getValue() }));
  function setFiles(list) {   // replace the extra files (for example with an example's files)
    extra = (list || []).map(([name, text]) => ({ name, doc: CodeMirror.Doc(text, EXT_MODE(name)) }));
    saveExtra(); showFile('');
    if (extra.length) openFiles(true);
  }
  function renderFiles() {
    const cur = viewing();
    $('filesN').textContent = extra.length ? ' ' + (extra.length + 1) : '';
    $('flist').innerHTML = `<li data-f=""${!cur ? ' aria-current="true"' : ''} title="The program starts here"><span>${esc(LANGS[lang].file)}</span><span class="tag">main</span></li>` +
      extra.map(x => `<li data-f="${esc(x.name)}"${cur === x.name ? ' aria-current="true"' : ''}><span>${esc(x.name)}</span><span class="x"><button type="button" data-act="ren" title="Rename">✎</button><button type="button" data-act="del" title="Delete">✕</button></span></li>`).join('');
    $('fkind').innerHTML = KINDS[lang].map(([l, v]) => `<option value="${v}">${l}</option>`).join('');
    $('fnote').textContent = { c: 'Every .c file is compiled and linked with main.c; #include "name.h" finds the headers here.', cpp: 'Every .cpp file is compiled and linked with main.cpp; #include "name.h" finds the headers here.', java: 'All the files are compiled together, so classes can use and extend each other. Keep main in Main.java.', python: 'The files sit next to main.py: write "from shapes import Circle" or "import shapes".' }[lang];
  }
  function openFiles(on) { $('fdrawer').hidden = !on; $('filesBtn').setAttribute('aria-pressed', on); store.set('drawer', on ? '1' : '0'); cm.refresh(); }
  $('filesBtn').onclick = () => openFiles($('fdrawer').hidden);
  $('flist').onclick = e => {
    const li = e.target.closest('li[data-f]'); if (!li) return;
    const name = li.dataset.f, act = e.target.closest('button') && e.target.closest('button').dataset.act;
    if (act === 'del') {
      if (!confirm('Delete ' + name + '?')) return;
      extra = extra.filter(x => x.name !== name); saveExtra(); showFile(''); schedule(0);
    } else if (act === 'ren') {
      const nn = (prompt('New name for ' + name, name) || '').trim();
      if (!nn || nn === name || isMain(nn) || extra.some(x => x.name === nn)) return;
      const x = extra.find(x => x.name === name); x.name = nn; saveExtra(); showFile(nn); schedule(0);
    } else { showFile(name); cm.focus(); }
  };
  const ident = s => /^[A-Za-z_]\w*$/.test(s);
  function template(kind, name, base) {
    const N = name, low = name.toLowerCase(), G = name.toUpperCase() + '_H';
    if (lang === 'java') {
      if (kind === 'iface') return [[N + '.java', `public interface ${N} {\n    void run();\n}\n`]];
      if (kind === 'abstract') return [[N + '.java', `public abstract class ${N} {\n    protected final String name;\n\n    protected ${N}(String name) { this.name = name; }\n\n    public abstract void speak();\n\n    public String getName() { return name; }\n}\n`]];
      if (kind === 'sub') return [[N + '.java', `public class ${N} extends ${base} {\n    public ${N}() {\n        super();\n    }\n}\n`]];
      return [[N + '.java', `public class ${N} {\n    private int value;\n\n    public ${N}(int value) { this.value = value; }\n\n    public int getValue() { return value; }\n\n    @Override\n    public String toString() { return "${N}(" + value + ")"; }\n}\n`]];
    }
    if (lang === 'python') {
      if (kind === 'mod') return [[low + '.py', `def greet(name):\n    return f"Hello, {name}!"\n`]];
      if (kind === 'sub') return [[low + '.py', `from ${base.toLowerCase()} import ${base}\n\n\nclass ${N}(${base}):\n    def __init__(self):\n        super().__init__()\n`]];
      return [[low + '.py', `class ${N}:\n    def __init__(self, value):\n        self.value = value\n\n    def __repr__(self):\n        return f"${N}({self.value})"\n`]];
    }
    if (lang === 'cpp') {
      if (kind === 'h') return [[low + '.h', `#pragma once\n\n`]];
      if (kind === 'cpp') return [[low + '.cpp', `#include <iostream>\n\n`]];
      if (kind === 'sub') return [[low + '.h', `#pragma once\n#include "${base.toLowerCase()}.h"\n\nclass ${N} : public ${base} {\npublic:\n    using ${base}::${base};\n};\n`]];
      return [[low + '.h', `#pragma once\n#include <string>\n\nclass ${N} {\npublic:\n    explicit ${N}(int value);\n    virtual ~${N}() = default;\n    int value() const;\n    virtual std::string describe() const;\nprotected:\n    int value_;\n};\n`],
              [low + '.cpp', `#include "${low}.h"\n\n${N}::${N}(int value) : value_(value) {}\n\nint ${N}::value() const { return value_; }\n\nstd::string ${N}::describe() const { return "${N}(" + std::to_string(value_) + ")"; }\n`]];
    }
    if (kind === 'h') return [[low + '.h', `#ifndef ${G}\n#define ${G}\n\n#endif\n`]];
    if (kind === 'c') return [[low + '.c', `#include <stdio.h>\n\n`]];
    return [[low + '.h', `#ifndef ${G}\n#define ${G}\n\nint ${low}_add(int a, int b);\n\n#endif\n`], [low + '.c', `#include "${low}.h"\n\nint ${low}_add(int a, int b) { return a + b; }\n`]];
  }
  $('fadd').onclick = () => {
    const kind = $('fkind').value, raw = $('fname2').value.trim();
    if (!ident(raw)) { $('fname2').focus(); $('fnote').textContent = 'Give the file a name made of letters, digits and _ (for example Animal).'; return; }
    let base = '';
    if (kind === 'sub') {
      base = (prompt('Which class does ' + raw + ' extend?', 'Animal') || '').trim();
      if (!ident(base)) return;
    }
    const name = lang === 'java' || kind !== 'mod' && kind !== 'h' && kind !== 'c' && kind !== 'cpp' && kind !== 'pair' ? raw[0].toUpperCase() + raw.slice(1) : raw;
    const made = template(kind, name, base);
    for (const [n, t] of made) if (!extra.some(x => x.name === n) && !isMain(n)) extra.push({ name: n, doc: CodeMirror.Doc(t, EXT_MODE(n)) });
    saveExtra(); showFile(made[0][0]); $('fname2').value = ''; schedule(0);
  };
  $('fname2').addEventListener('keydown', e => { if (e.key === 'Enter') $('fadd').click(); });
  // Java: the files become one compilation unit (imports first, no package lines, only Main may stay public);
  // map[line] says which file and line each line of the merged source came from
  function javaMerge(mainSrc, files) {
    const parts = [[LANGS.java.file, mainSrc], ...files.filter(f => /\.java$/i.test(f.name)).map(f => [f.name, f.text])];
    const imports = new Set(), out = [], map = [];
    for (const [name, text] of parts) {
      text.split('\n').forEach((line, i) => {
        let l = line;
        const im = /^\s*import\s+[\w.*\s]+;/.exec(l);
        if (im) { imports.add(im[0].trim()); l = ' '.repeat(im[0].length) + l.slice(im[0].length); }
        if (/^\s*package\s+[\w.]+\s*;/.test(l)) l = '';
        if (name !== LANGS.java.file) l = l.replace(/^(\s*)public(\s+(?:(?:final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|interface|enum|record)\s)/, '$1      $2');
        out.push(l); map.push({ file: name, line: i + 1 });
      });
    }
    if (imports.size) out[0] = [...imports].join(' ') + ' ' + out[0];
    return { src: out.join('\n'), map };
  }
  if (store.get('drawer') === '1') openFiles(true);

  function setLang(l, keepText) {
    if (cm.getDoc() !== mainDoc) cm.swapDoc(mainDoc);
    lang = l; store.set('lang', l);
    loadExtra();   // this language's files first, so a starter example does not see the previous language's files
    langHooks.forEach(fn => fn(l));
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
    cm.setOption('mode', LANGS[l].mode);
    $('fname').textContent = LANGS[l].file;
    $('std').innerHTML = STDS[l].map(s => `<option>${s}</option>`).join(''); $('std').value = store.get('std.' + l) || STDS[l][0];
    $('std').disabled = STDS[l].length < 2;
    $('stdlabel').firstChild.textContent = isClang(l) ? 'Standard ' : 'Version ';
    $('optlabel').hidden = !isClang(l);
    $('stdinnote').textContent = `read by ${LANGS[l].reads}; the program runs again when it changes`;
    $('ex').innerHTML = '<option value="">Choose…</option>' + Object.entries(EX_GROUPS[l]).map(([g, names]) =>
      `<optgroup label="${g}">` + names.map(k => `<option value="${k.replace(/"/g, '&quot;')}">${k}</option>`).join('') + '</optgroup>').join('');
    renderGuide();
    if (!keepText) { const saved = store.get('code.' + l); if (saved != null) { cm.setValue(saved); $('stdin').value = store.get('stdin.' + l) || ''; } else loadExample(Object.keys(EXAMPLES[l])[1]); }
    if (!keepText) setExample(store.get('example.' + l) || '');   // each language remembers its own example
    renderFiles();
  }
  // for visualize.js (the flowchart and step-through panel)
  const langHooks = [];
  window.PG = { cm, lang: () => lang, stdin: () => $('stdin').value, onLang: fn => langHooks.push(fn), closeSim: () => closeSim(),
    mainText: () => mainDoc.getValue(), files: () => projectFiles(), viewingMain: () => cm.getDoc() === mainDoc, showMain: () => showFile(''), javaMerge: (src, files) => javaMerge(src, files) };
  function loadExample(name) {
    if (practice) stopPractice();
    const [code, input, files] = EXAMPLES[lang][name];
    // an example with several files brings them; a one-file example asks before removing the program's other files
    if (files) setFiles(files);
    else if (extra.length && confirm('This example has one file. Remove the other files of this program (' + extra.map(x => x.name).join(', ') + ')?')) setFiles([]);
    showFile('');
    cm.setValue(code); $('stdin').value = input; store.set('stdin.' + lang, input); setExample(name); schedule(0); }
  /* ---------- the animated simulation that goes with the loaded example (sims/, see examples-algo.js) ---------- */
  let curExample = '';
  let practice = null;   // the Practice problem being solved (set further down)
  const SIMS = window.EXAMPLE_SIMS || {};
  function setExample(name) {
    curExample = name || '';
    store.set('example.' + lang, curExample);
    const sim = SIMS[curExample];
    $('animBtn').hidden = !sim;
    if (!sim) closeSim(); else if (!$('simPanel').hidden) openSim();
  }
  function openSim() {
    const sim = SIMS[curExample];
    if (!sim) return;
    if (window.Viz) window.Viz.close();
    $('simName').textContent = curExample + ' — animation';
    const url = 'sims/' + sim + '/index.html';
    if ($('simFrame').getAttribute('src') !== url) $('simFrame').setAttribute('src', url);
    $('simFull').href = 'algorithms.html#' + sim;
    $('simPanel').hidden = false;
    document.body.classList.add('simopen');
    cm.refresh();
  }
  function closeSim() { $('simPanel').hidden = true; document.body.classList.remove('simopen'); cm.refresh(); }
  $('animBtn').onclick = () => { if ($('simPanel').hidden) openSim(); else closeSim(); };
  $('simClose').onclick = closeSim;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('simPanel').hidden && !document.querySelector('dialog[open]')) closeSim(); });
  document.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b || b.dataset.lang === lang) return; setLang(b.dataset.lang, keepTextOnToggle()); schedule(0); });
  let keepTextOnToggle = () => false;   // the desktop app keeps an open file's text when the language changes
  $('ex').onchange = () => { if ($('ex').value) loadExample($('ex').value); $('ex').value = ''; };
  $('std').onchange = () => { store.set('std.' + lang, $('std').value); schedule(0); };
  $('opt').onchange = () => schedule(0);
  $('auto').checked = store.get('auto') !== '0';
  $('auto').onchange = () => { store.set('auto', $('auto').checked ? '1' : '0'); if ($('auto').checked) schedule(0); };
  $('run').onclick = () => runNow();
  cm.on('changes', () => { if (cm.getDoc() === mainDoc) store.set('code.' + lang, cm.getValue()); else saveExtra(); if ($('auto').checked) schedule(650); });
  cm.on('cursorActivity', () => { const p = cm.getCursor(); $('pos').textContent = `line ${p.line + 1}, column ${p.ch + 1}`; });
  $('stdin').addEventListener('input', () => { store.set('stdin.' + lang, $('stdin').value); if ($('auto').checked) schedule(650); });

  /* ---------- header guide ---------- */
  function renderGuide() {
    const q = $('gq').value.trim().toLowerCase(), data = window.HEADER_GUIDE ? HEADER_GUIDE[lang] : [];
    const hl = s => {
      if (!q) return esc(s);
      let out = '', i = 0, j;
      const low = s.toLowerCase();
      for (; (j = low.indexOf(q, i)) >= 0; i = j + q.length) out += esc(s.slice(i, j)) + '<mark>' + esc(s.slice(j, j + q.length)) + '</mark>';
      return out + esc(s.slice(i));
    };
    $('guide-title').textContent = isClang(lang) ? 'Header guide' : 'Library guide';
    $('gq').placeholder = 'Search, e.g. ' + { c: 'printf, strlen, sqrt', cpp: 'sort, vector, setprecision', java: 'Scanner, substring, HashMap', python: 'input, append, Counter' }[lang];
    $('gsub').textContent = isClang(lang)
      ? `${LANGS[lang].label} headers: which one to include for each function, how to write it, and what it does. Switch the language in the toolbar for the others.`
      : `${LANGS[lang].label}: what to import for each class or function, how to write it, and what it does. Switch the language in the toolbar for the others.`;
    let shown = 0;
    $('glist').innerHTML = data.map((g, gi) => {
      const headerHit = q && (g.show || g.h).toLowerCase().includes(q);
      const rows = g.items.filter(([s, d]) => !q || headerHit || (s + ' ' + d).toLowerCase().includes(q));
      if (q && !rows.length) return '';
      shown++;
      return `<details class="hdr"${q ? ' open' : ''}><summary><span class="hname">${hl(g.show || '#include <' + g.h + '>')}</span><span class="habout">${esc(g.about)}</span></summary><div class="hbody">`
        + rows.map(([s, d]) => `<div class="hrow"><code>${hl(s)}</code><span>${hl(d)}</span></div>`).join('')
        + (g.ex ? `<div class="hex"><div class="exhead">Example<button type="button" class="fix exbtn" data-ex="${gi}">Load into editor</button></div><pre class="cm-s-default" data-code="${gi}"></pre>${g.input ? `<div class="exin">Input: <code>${esc(g.input.replace(/\n/g, ' ⏎ '))}</code></div>` : ''}</div>` : '')
        + '</div></details>';
    }).join('');
    $('gnone').hidden = shown > 0;
    $('glist').querySelectorAll('pre[data-code]').forEach(pre => CodeMirror.runMode(data[+pre.dataset.code].ex, LANGS[lang].mode, pre));
  }
  $('gq').addEventListener('input', () => renderGuide());
  $('glist').addEventListener('click', e => {
    const b = e.target.closest('[data-ex]');
    if (!b) return;
    const g = HEADER_GUIDE[lang][+b.dataset.ex];
    if (mainDoc.getValue().trim() && mainDoc.getValue() !== g.ex && !confirm('Replace the code in the editor with this example?')) return;
    showFile(''); cm.setValue(g.ex); $('stdin').value = g.input || ''; store.set('stdin.' + lang, g.input || '');
    schedule(0);
    $('drawer').close();   // back to the editor, where the example now is
  });

  /* ---------- guide and help panel ---------- */
  const drawer = $('drawer');
  function openDrawer() { if (!drawer.open) { drawer.showModal(); $('gq').focus(); } }
  $('menuBtn').onclick = openDrawer;
  $('drawerClose').onclick = () => drawer.close();
  drawer.addEventListener('click', e => { if (e.target === drawer) drawer.close(); });   // a click on the dimmed backdrop
  drawer.addEventListener('close', () => cm.focus());

  /* ---------- status ---------- */
  function status(kind, text) { $('dot').className = 'dot ' + kind; $('stat').textContent = text; }
  function exitBadge(code) { const e = $('exit'); if (code == null) { e.hidden = true; return; } e.hidden = false; e.textContent = typeof code === 'number' ? `exit ${code}` : code; e.className = 'exit ' + (code === 0 ? 'ok' : 'bad'); }

  /* ---------- suggestions: words the completion list offers ---------- */
  // the language data and the error explainer live in diagnostics.js (no page access, so they can be tested)
  const { KW, LIB, METHODS, NOT_STD, HEADER_OF, POOL, PY_MODULES, JAVA_IMPORTS, HEADERS, DIRECTIVES } = window.PGDiag;
  let examOn = false;   // desktop app only: set by the teacher, turns suggestions, examples and the guide off
  const suggOn = () => $('sugg').checked && !examOn;

  function completions(c) {
    const cur = c.getCursor(), line = c.getLine(cur.line), before = line.slice(0, cur.ch);
    let m, list, from;
    const pick = (cands, word) => cands.filter(x => x.text !== word && x.text.toLowerCase().startsWith(word.toLowerCase()))
      .sort((a, b) => (b.text.startsWith(word) - a.text.startsWith(word)) || rank(a) - rank(b) || a.text.length - b.text.length || a.text.localeCompare(b.text)).slice(0, 40);
    const rank = x => x.tag === 'in your code' ? 0 : x.tag === 'keyword' ? 1 : 2;
    if (isClang(lang) && (m = before.match(/^\s*#\s*include\s*<([\w./+]*)$/))) {
      const close = line.slice(cur.ch).startsWith('>') ? '' : '>';
      list = pick(HEADERS[lang].map(h => ({ text: h, tag: 'header' })), m[1]).map(x => ({ ...x, text: x.text + close, shown: x.text }));
      from = cur.ch - m[1].length;
    } else if (lang === 'python' && (m = before.match(/^\s*(?:import|from)\s+(\w*)$/))) {
      list = pick(PY_MODULES.map(t => ({ text: t, tag: 'module' })), m[1]); from = cur.ch - m[1].length;
    } else if (lang === 'java' && (m = before.match(/^\s*import\s+([\w.*]*)$/))) {
      list = pick(JAVA_IMPORTS.map(t => ({ text: t, tag: 'package' })), m[1]); from = cur.ch - m[1].length;
    } else if (isClang(lang) && (m = before.match(/^\s*#\s*(\w*)$/))) {
      list = pick(DIRECTIVES.map(d => ({ text: d, tag: 'directive' })), m[1]); from = cur.ch - m[1].length;
    } else {
      const tok = c.getTokenAt(cur);
      if (tok.type && /string|comment|meta/.test(tok.type)) return null;
      if (!(m = before.match(/(?:^|[^\w])([A-Za-z_]\w*)$/))) return null;
      const word = m[1], src = c.getValue(), pos = c.indexFromPos(cur), mine = new Map();
      for (const id of src.matchAll(/[A-Za-z_]\w{2,}/g)) if (id.index + id[0].length !== pos && !mine.has(id[0])) mine.set(id[0], { text: id[0], tag: 'in your code' });
      const seen = new Set(), all = [];
      for (const x of [...POOL[lang], ...mine.values()]) if (!seen.has(x.text)) { seen.add(x.text); all.push(x); }
      list = pick(all, word); from = cur.ch - word.length;
    }
    if (!list.length) return null;
    const to = cur.ch + (line.slice(cur.ch).match(/^\w*/)[0].length);
    return {
      list: list.map(x => ({ text: x.text, render(el) { el.innerHTML = `<span>${esc(x.shown || x.text)}</span><span class="hk">${esc(x.tag)}</span>`; } })),
      from: CodeMirror.Pos(cur.line, from), to: CodeMirror.Pos(cur.line, to)
    };
  }
  const HINT_OPTS = { hint: completions, completeSingle: false, closeCharacters: /[\s()\[\]{};:,=+\-*\/%&|!?."'>]/ };
  cm.setOption('extraKeys', { ...cm.getOption('extraKeys'), 'Ctrl-Space': c => { if (!examOn) c.showHint(HINT_OPTS); } });
  cm.on('inputRead', (c, ch) => {
    if (!suggOn() || c.state.completionActive || ch.origin !== '+input' || ch.text.length !== 1 || ch.text[0].length !== 1) return;
    const before = c.getLine(c.getCursor().line).slice(0, c.getCursor().ch);
    if ((isClang(lang) && (/^\s*#\s*include\s*<[\w./]*$/.test(before) || /^\s*#\w*$/.test(before))) || /(?:^|[^\w])[A-Za-z_]\w+$/.test(before)) c.showHint(HINT_OPTS);
  });

  /* ---------- error hints: see diagnostics.js; here only the current language is added ---------- */
  const { esc, T, describe, parseDiag, explainPython } = window.PGDiag;
  const explain = (p, src) => window.PGDiag.explain(p, src, lang);

  /* ---------- output ---------- */
  let marks = [], widgets = [], fixes = [], compiledSrc = '';
  function clearMarks() { marks.forEach(([d, l, c]) => d.removeLineClass(l, 'background', c)); marks = []; clearWidgets(); }
  function clearWidgets() { widgets.forEach(w => w.clear()); widgets = []; }
  function itemHtml(it) {
    return it.lines.map((line, i) => {
      if (i || !it.kind) return `<span class="d">${esc(line)}</span>`;
      const kind = it.kind.includes('error') ? 'e' : it.kind === 'warning' ? 'w' : 'd';
      const d = docOf(it.file);
      if (kind !== 'd' && d && it.line < d.lineCount()) { const c = kind === 'e' ? 'errline' : 'warnline'; d.addLineClass(it.line, 'background', c); marks.push([d, it.line, c]); }
      return `<span class="${kind}"><span class="ln" data-file="${esc(isMain(it.file) ? '' : it.file)}" data-line="${it.line}" data-col="${it.col}">${esc(it.pre)}</span>${esc(line.slice(it.pre.length))}</span>`;
    }).join('\n') + '\n';
  }
  function showDiag(diag) {
    clearMarks(); fixes = [];
    if (!diag.trim()) return '';
    let html = '';
    const onLine = new Set(), seenHints = new Set(), stale = mainDoc.getValue() !== compiledSrc;
    for (const g of parseDiag(diag)) {
      html += itemHtml(g.main) + g.notes.map(itemHtml).join('');
      if (!suggOn() || !g.main.kind || g.main.kind === 'note' || !isMain(g.main.file)) continue;
      const ex = explain(g.main, compiledSrc) || {};
      const key = g.main.line + '|' + (ex.text || g.main.msg);   // javac can report the same problem twice on a line
      if (seenHints.has(key)) continue;
      seenHints.add(key);
      const opts = [];
      if (g.main.edits.length) opts.push({ label: describe(g.main.edits, compiledSrc), edits: g.main.edits });
      for (const n of g.notes) if (n.edits.length && !/to silence this warning$/.test(n.msg) || /^initialize the variable/.test(n.msg) && n.edits.length) opts.push({ label: /^did you mean '([^']+)'/.test(n.msg) ? 'Change to ' + n.msg.match(/'([^']+)'/)[1] : n.msg[0].toUpperCase() + n.msg.slice(1), edits: n.edits });
      if (!opts.length && ex.fix) opts.push(ex.fix);
      if (!ex.text && !opts.length) continue;
      const buttons = opts.slice(0, 2).map(o => { fixes.push(o); return `<button type="button" class="fix" data-fix="${fixes.length - 1}"${stale ? ' disabled' : ''}>${esc(o.label)}</button>`; }).join('');
      const body = (ex.text ? T(ex.text) : 'Clang suggests a fix:') + (buttons ? '<br>' + buttons : '');
      html += `<span class="hint"><b>Hint:</b> ${body}</span>`;
      if (!stale && g.main.kind.includes('error') && widgets.length < 3 && !onLine.has(g.main.line) && g.main.line < mainDoc.lineCount() && cm.getDoc() === mainDoc) {
        onLine.add(g.main.line);
        const node = document.createElement('div');
        node.className = 'hintw';
        node.innerHTML = `<b>${esc(g.main.msg.split(';')[0])}</b><br>${body}`;
        widgets.push(cm.addLineWidget(g.main.line, node, { noHScroll: true }));
      }
    }
    return html;
  }
  function applyFix(i) {
    const f = fixes[i];
    if (!f) return;
    if (mainDoc.getValue() !== compiledSrc) { status('busy', 'The code changed since this hint; waiting for the next run'); schedule(0); return; }
    showFile('');
    const P = (l, c) => CodeMirror.Pos(l, c);
    cm.operation(() => [...f.edits].sort((a, b) => b.l1 - a.l1 || b.c1 - a.c1).forEach(e => cm.replaceRange(e.text, P(e.l1, e.c1), P(e.l2, e.c2))));
    const e = f.edits[0]; cm.focus(); cm.setCursor(P(e.l1, e.c1 + e.text.length));
    if (!$('auto').checked) runNow();
  }
  document.addEventListener('click', e => { const b = e.target.closest('.fix:not(.exbtn)'); if (b && !b.disabled) applyFix(+b.dataset.fix); });
  $('out').addEventListener('click', e => { const t = e.target.closest('.ln'); if (!t) return; if (t.dataset.file != null && docOf(t.dataset.file)) showFile(t.dataset.file); cm.focus(); cm.setCursor({ line: +t.dataset.line, ch: +t.dataset.col }); cm.scrollIntoView(null, 80); });
  // once the code is edited, the hints refer to old positions: hide the editor hints and disable the buttons
  cm.on('changes', () => { clearWidgets(); document.querySelectorAll('#out .fix').forEach(b => b.disabled = true); });
  $('sugg').checked = store.get('sugg') !== '0';
  $('sugg').onchange = () => { store.set('sugg', $('sugg').checked ? '1' : '0'); if (!$('sugg').checked && cm.state.completionActive) cm.state.completionActive.close(); runNow(); kit.check(); };

  /* ---------- engines: Clang for C and C++, Pyodide for Python, javac + TeaVM for Java ---------- */
  // Each engine is loaded the first time its language is used.
  const JAVA_BASE = 'https://cdn.jsdelivr.net/npm/@live-codes/java-wasm@0.1.0/dist/';
  const engineOf = l => isClang(l) ? 'clang' : l;
  const ENGINE_NAME = { clang: 'the C/C++ compiler', python: 'Python', java: 'Java' };
  const engines = { clang: { state: 'idle' }, python: { state: 'idle' }, java: { state: 'idle' } };   // idle, loading or ready
  let plainFile = null;   // desktop app: the name of an open file that is not a program (README.md, data.txt): it is edited, not run
  let busy = false, pending = false, wantRun = false, reqId = 0, timer = null, reqSrc = '', reqFiles = [], reqLang = lang, javaMap = null;
  const fmtMs = ms => ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s';

  function ensureEngine(eng) {
    if (engines[eng].state !== 'idle') return;
    engines[eng].state = 'loading';
    if (engineOf(lang) === eng && wantRun) status('busy', `Loading ${ENGINE_NAME[eng]}…`);
    if (eng === 'clang') loadClang(); else if (eng === 'python') loadPython(); else loadJava();
  }
  function engineReady(eng, label) {
    engines[eng].state = 'ready';
    $('meter').hidden = true;
    if (engineOf(lang) !== eng || !wantRun) return;   // reloaded after a stop: keep "Time limit exceeded" showing
    status('ok', `${label} ready`);
    runNow();
  }
  function engineFailed(eng, message) {
    engines[eng].state = 'idle';   // the next run tries again
    if (engineOf(lang) !== eng) return;
    status('err', `Could not load ${ENGINE_NAME[eng]}`);
    $('out').innerHTML = `<span class="e">${esc(message)}</span>\n<span class="m">Check your internet connection, then edit the code or press Run now to try again.</span>`;
  }

  function schedule(ms) { clearTimeout(timer); timer = setTimeout(runNow, ms); }
  function runNow() {
    clearTimeout(timer);
    if (plainFile) { status('', 'Text file'); exitBadge(null); $('out').innerHTML = `<span class="m">${esc(plainFile)} is a text file, so it is not run. Open a .c, .cpp, .java or .py file to run a program.</span>`; return; }
    const eng = engineOf(lang);
    if (engines[eng].state !== 'ready') { wantRun = true; ensureEngine(eng); return; }
    if (busy) { pending = true; return; }
    busy = true; pending = false; wantRun = false; reqId++; reqSrc = mainDoc.getValue(); reqFiles = projectFiles(); reqLang = lang;
    exitBadge(null);
    if (eng !== 'clang') stopRunner();
    if (eng === 'clang') { status('busy', 'Compiling…'); compiler.postMessage({ type: 'compile', id: reqId, lang, source: reqSrc, files: reqFiles, std: $('std').value, opt: $('opt').value }); }
    else if (eng === 'python') runPython();
    else runJava();
  }
  // the run finished: false if its result is already out of date and a new run has started instead
  function finished() {
    busy = false;
    if (pending || reqLang !== lang) { runNow(); return false; }
    compiledSrc = reqSrc;
    return true;
  }
  function stopped(note, secs = 5) {
    $('out').insertAdjacentHTML('beforeend', `\n<span class="e">Stopped after ${secs} seconds. Is there an infinite loop?</span>${note ? `\n<span class="m">${note}</span>` : ''}`);
    status('err', 'Time limit exceeded'); exitBadge('stopped');
  }
  function appendChunks(chunks) {
    let add = '';
    chunks.forEach(([s, t]) => { add += s === 2 ? `<span class="e">${esc(t)}</span>` : esc(t); });
    $('out').insertAdjacentHTML('beforeend', add);
  }
  // a hint for an error found while the program ran (Python, Java): in the output and under the line
  function runtimeHint(ex, line, title) {
    if (!ex || !suggOn()) return;
    const opts = ex.fix ? [ex.fix] : [], stale = mainDoc.getValue() !== compiledSrc;
    const buttons = opts.map(o => { fixes.push(o); return `<button type="button" class="fix" data-fix="${fixes.length - 1}"${stale ? ' disabled' : ''}>${esc(o.label)}</button>`; }).join('');
    const body = T(ex.text) + (buttons ? '<br>' + buttons : '');
    $('out').insertAdjacentHTML('beforeend', `\n<span class="hint"><b>Hint:</b> ${body}</span>`);
    if (!stale && line >= 0 && line < cm.lineCount()) {
      const node = document.createElement('div');
      node.className = 'hintw';
      node.innerHTML = `<b>${esc(title)}</b><br>${body}`;
      widgets.push(cm.addLineWidget(line, node, { noHScroll: true }));
    }
  }
  function markLine(line) { if (line >= 0 && line < mainDoc.lineCount()) { mainDoc.addLineClass(line, 'background', 'errline'); marks.push([mainDoc, line, 'errline']); } }

  /* C and C++: compile in one worker, run each program in a fresh worker */
  let compiler = null;
  function loadClang() {
    compiler = new Worker('compiler.js', { type: 'module' });
    compiler.onmessage = ({ data }) => {
      if (data.type === 'progress') {
        if (engineOf(lang) !== 'clang') return;
        $('meter').hidden = false; $('bar').style.width = (100 * data.done / data.total).toFixed(1) + '%';
        status('busy', `Downloading the compiler… ${Math.round(100 * data.done / data.total)}% of ${(data.total / 1048576).toFixed(0)} MB`);
      }
      else if (data.type === 'ready') engineReady('clang', 'Compiler');
      else if (data.type === 'fatal') { compiler.terminate(); compiler = null; engineFailed('clang', data.message); }
      else if (data.type === 'compiled') { if (vizWait.has(data.id)) { vizWait.get(data.id)(data); vizWait.delete(data.id); } else onCompiled(data); }
    };
    compiler.postMessage({ type: 'load' });
  }
  let runner = null, killTimer = null, lastDiag = '';
  function stopRunner() { if (runner) { runner.terminate(); runner = null; } clearTimeout(killTimer); }
  function onCompiled(r) {
    if (!finished()) return;   // the code changed while compiling: this result is already stale
    lastDiag = showDiag(r.diag);
    if (!r.ok) { status('err', `Compile error (${(r.ms / 1000).toFixed(1)} s)`); exitBadge(null); $('out').innerHTML = lastDiag || '<span class="e">Compilation failed.</span>'; return; }
    startRun(r.wasm, r.ms);
  }
  function startRun(wasm, cms) {
    stopRunner();
    runner = new Worker('runner.js', { type: 'module' });
    let any = false;
    const out = $('out');
    out.innerHTML = lastDiag ? lastDiag + '<span class="m">— program output —</span>\n' : '';
    status('busy', 'Running…');
    runner.onmessage = ({ data }) => {
      if (data.type === 'out') { any = true; appendChunks(data.chunks); }
      else if (data.type === 'done') {
        stopRunner();
        if (data.trap) { out.insertAdjacentHTML('beforeend', `\n<span class="e">Runtime error: ${esc(data.trap)}</span>\n<span class="m">(for example an out-of-bounds access, a stack overflow from deep recursion, or division by zero)</span>`); status('err', 'Crashed'); exitBadge('crashed'); return; }
        if (!any) out.insertAdjacentHTML('beforeend', '<span class="m">(the program printed nothing)</span>');
        status('ok', `Compiled in ${(cms / 1000).toFixed(1)} s · ran in ${fmtMs(data.ms)}`);
        exitBadge(data.code);
      }
    };
    runner.onerror = e => { status('err', 'Runner failed'); out.insertAdjacentHTML('beforeend', `<span class="e">${esc(e.message || 'The runner could not start.')}</span>`); };
    killTimer = setTimeout(() => { if (!runner) return; stopRunner(); stopped(); }, 5000);
    runner.postMessage({ wasm, stdin: $('stdin').value }, [wasm.buffer]);
  }

  /* for the step-through of visualize.js: the same compiler (its own request ids), a Java runtime of its own */
  const vizWait = new Map();
  let vizN = 0, vizJava = null;
  function enginePromise(eng) {
    return new Promise((res, rej) => {
      let started = false;
      const tick = () => {
        const st = engines[eng].state;
        if (st === 'ready') return res();
        if (st === 'loading') started = true;
        else if (started) return rej(new Error('Could not load ' + ENGINE_NAME[eng] + '. Check the internet connection.'));
        else { ensureEngine(eng); started = true; }
        setTimeout(tick, 250);
      };
      tick();
    });
  }
  Object.assign(window.PG, {
    std: () => $('std').value,
    clangReady: () => engines.clang.state === 'ready',
    compile: async (l, source, std, files) => {
      await enginePromise('clang');
      return new Promise(res => { const id = 'viz' + (++vizN); vizWait.set(id, res); compiler.postMessage({ type: 'compile', id, lang: l, source, files: files || [], std, opt: 'O1' }); });
    },
    javaRun: async (source, input, mainClass) => {
      await loadScript(JAVA_BASE + 'java-wasm.iife.js');
      if (!vizJava) vizJava = JavaWasm.createRuntime({ baseUrl: new URL(JAVA_BASE, location.href).href, onProgress: () => {} });
      const rt = await vizJava;
      return rt.run(javaSource(source), { input, mainClass });
    },
    javaReset: () => { if (vizJava) vizJava.then(r => r.destroy(), () => {}); vizJava = null; },
    javaMainClass: src => javaMainClass(src)
  });

  /* Python: one worker keeps the interpreter loaded; it is replaced if a program has to be stopped */
  let pyWorker = null, pyKill = null, pyAny = false;
  function loadPython() {
    pyWorker = new Worker('python-runner.js', { type: 'module' });
    pyWorker.onmessage = onPython;
    pyWorker.onerror = e => { pyWorker = null; engineFailed('python', e.message || 'Python could not start.'); };
    pyWorker.postMessage({ type: 'load' });
  }
  function runPython() {
    clearMarks(); fixes = []; lastDiag = ''; pyAny = false;
    $('out').innerHTML = '';
    status('busy', 'Running…');
    pyWorker.postMessage({ type: 'run', source: reqSrc, stdin: $('stdin').value, files: reqFiles });
  }
  function onPython({ data }) {
    if (data.type === 'ready') engineReady('python', `Python ${data.version}`);
    else if (data.type === 'fatal') { pyWorker.terminate(); pyWorker = null; engineFailed('python', data.message); }
    else if (data.type === 'started') { clearTimeout(pyKill); pyKill = setTimeout(killPython, 5000); }
    else if (data.type === 'out') { if (!pending) { pyAny = true; appendChunks(data.chunks); } }
    else if (data.type === 'done') {
      clearTimeout(pyKill);
      if (!finished()) return;
      const out = $('out');
      if (!pyAny && !data.msg) out.insertAdjacentHTML('beforeend', '<span class="m">(the program printed nothing)</span>');
      if (data.msg) {
        const line = data.line - 1;
        markLine(line);
        runtimeHint(explainPython(data.msg, line, compiledSrc), line, data.msg);
        status('err', /^(SyntaxError|IndentationError|TabError)/.test(data.msg) ? 'Syntax error' : 'Runtime error');
      } else status('ok', `Ran in ${fmtMs(data.ms)}`);
      exitBadge(data.code);
    }
  }
  function killPython() {
    pyWorker.terminate(); pyWorker = null; engines.python.state = 'idle'; busy = false;
    stopped('Python restarts in the background, which takes a moment.');
    ensureEngine('python');   // load a fresh interpreter, but do not run the program again by itself
    if (pending) runNow();
  }

  /* Java: javac and TeaVM in a worker owned by the JavaWasm runtime */
  let javaRt = null, javaRunId = 0, javaKill = null;
  function loadScript(src) {
    return new Promise((ok, fail) => {
      if (window.JavaWasm) return ok();
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  async function loadJava() {
    try {
      await loadScript(JAVA_BASE + 'java-wasm.iife.js');
      javaRt = await JavaWasm.createRuntime({ baseUrl: new URL(JAVA_BASE, location.href).href, onProgress: javaProgress });
      engineReady('java', 'Java');
    } catch (e) { javaRt = null; engineFailed('java', String(e && e.message || e)); }
  }
  // javac wants a public class in a file named after it, and this engine has no System.exit:
  // adjust the source without moving any line, so that error line numbers stay right
  function javaSource(src) {
    let s = src;
    const pub = /\bpublic(\s+(?:final\s+|abstract\s+)*class\s+)(\w+)/.exec(s);
    if (pub && pub[2] !== 'Main') s = s.slice(0, pub.index) + '      ' + s.slice(pub.index + 6);
    if (/\bSystem\s*\.\s*exit\s*\(/.test(s)) {
      s = s.replace(/\bSystem\s*\.\s*exit\s*\(/g, '__PgExit.exit(');
      s += '\nclass __PgExit { static void exit(int c) { throw new __PgExitSignal(c); } }\nclass __PgExitSignal extends Error { __PgExitSignal(int c) { super("__PG_EXIT__" + c); } }\n';
    }
    return s;
  }
  // javac's "Main.java:3: message" lines, in the form the diagnostics view understands, with the source line
  function javacToDiag(err, src) {
    const L = src.split('\n');
    return err.split('\n').map(l => {
      const m = l.match(/^Main\.java:(\d+): (.*)$/);
      if (!m) return l;
      const at = javaMap && javaMap[m[1] - 1] || { file: 'Main.java', line: +m[1] };
      const fl = at.file === 'Main.java' ? L : (projectFiles().find(f => f.name === at.file) || { text: '' }).text.split('\n');
      const code = fl[at.line - 1];
      return `${at.file}:${at.line}: error: ${m[2]}` + (code != null ? `\n${String(at.line).padStart(5)} | ${code}` : '');
    }).join('\n');
  }
  const JAVA_RUNTIME = [
    [/out of bounds|IndexOutOfBounds/i, 'An index is outside the array, list or string: valid indexes are 0 to `length - 1`. (Here an out-of-bounds access stops the program even inside `try`/`catch`.)'],
    [/\/ by zero/, 'An integer is divided by zero (with `/` or `%`). Check the divisor first.'],
    [/null pointer|NullPointer/i, 'A variable is `null`, so there is no object to use. Give it a value (for example with `new`) before using it.'],
    [/call stack|StackOverflow/i, 'A method calls itself too many times. Check that the recursion has a base case that stops it.'],
    [/For input string: "(.*)"/, '`Integer.parseInt` (or `Double.parseDouble`) could not turn `"$1"` into a number. Check the Input box.'],
    [/NoSuchElement|No line found|No token available|InputMismatch|end of file|EOF/i, 'The program read more input than the Input box has, or found a word where it expected a number. Check the Input box.']
  ];
  function javaProgress() {}   // the engine does not report stages, so the time limit counts from the start of the run
  const JAVA_LIMIT = 10000;    // compiling takes about 0.3 to 2.5 s of this
  // the top-level class whose body contains main (the engine runs "Main" unless told otherwise)
  function javaMainClass(src) {
    const s = src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, m => ' '.repeat(m.length));
    const mainAt = s.search(/\bstatic\s+(?:public\s+|final\s+)*void\s+main\s*\(/);
    if (mainAt < 0) return 'Main';
    const re = /\b(?:class|record|enum|interface)\s+(\w+)|[{}]/g;
    let depth = 0, top = null, m;
    while ((m = re.exec(s)) && m.index < mainAt) {
      if (m[0] === '{') depth++; else if (m[0] === '}') depth--; else if (depth === 0) top = m[1];
    }
    return top || 'Main';
  }
  function runJava() {
    clearMarks(); fixes = []; lastDiag = '';
    $('out').innerHTML = '';
    status('busy', 'Compiling and running…');
    const id = ++javaRunId;
    clearTimeout(javaKill); javaKill = setTimeout(killJava, JAVA_LIMIT);
    const merged = javaMerge(reqSrc, reqFiles); javaMap = merged.map;
    javaRt.run(javaSource(merged.src), { input: $('stdin').value, mainClass: javaMainClass(merged.src) }).then(r => onJava(id, r), e => onJava(id, { ok: false, error: String(e && e.message || e), stderr: '' }));
  }
  function killJava() {
    javaRunId++;   // ignore the result if it ever arrives
    javaRt.destroy(); javaRt = null; engines.java.state = 'idle'; busy = false;
    stopped('Java programs get 10 seconds, compiling included. Java restarts in the background, which takes a moment. Java output appears when the program finishes, so a stopped program shows none.', 10);
    ensureEngine('java');
    if (pending) runNow();
  }
  function onJava(id, r) {
    if (id !== javaRunId) return;
    clearTimeout(javaKill);
    if (!finished()) return;
    const out = $('out'), err = String(r.stderr || r.error || '');
    if (!r.ok && r.generateMs == null && /^Main\.java:\d+: /m.test(err)) {
      lastDiag = showDiag(javacToDiag(err, compiledSrc));
      out.innerHTML = lastDiag;
      status('err', 'Compile error'); exitBadge(null);
      return;
    }
    if (r.stdout) out.insertAdjacentHTML('beforeend', esc(r.stdout));
    const exit = err.match(/__PG_EXIT__(-?\d+)/);
    const timing = r.compileMs != null ? `Compiled in ${((r.compileMs + (r.generateMs || 0)) / 1000).toFixed(1)} s · ran in ${fmtMs(r.runMs || 0)}` : 'Ran';
    if (r.ok || exit) {
      if (r.ok && err) out.insertAdjacentHTML('beforeend', `<span class="e">${esc(err)}</span>`);
      if (!r.stdout && !(r.ok && err)) out.insertAdjacentHTML('beforeend', '<span class="m">(the program printed nothing)</span>');
      status('ok', timing); exitBadge(exit ? +exit[1] : r.exitCode);
      return;
    }
    out.insertAdjacentHTML('beforeend', `${r.stdout && !r.stdout.endsWith('\n') ? '\n' : ''}<span class="e">Exception: ${esc(err || 'the program stopped with an error')}</span>`);
    let m, ex = null;
    for (const [re, text] of JAVA_RUNTIME) if ((m = err.match(re))) { ex = { text: text.replace(/\$(\d)/g, (_, i) => m[i] || '') }; break; }
    runtimeHint(ex, -1, err);
    status('err', 'Runtime error'); exitBadge(1);
  }

  // "Open in editor" on the STL page hands its program over through sessionStorage
  let handoff = null;
  try { handoff = JSON.parse(sessionStorage.getItem('ccp.handoff') || 'null'); sessionStorage.removeItem('ccp.handoff'); } catch (_) {}
  if (handoff && LANGS[handoff.lang] && typeof handoff.code === 'string') {
    lang = handoff.lang;
    store.set('example.' + lang, handoff.example || '');
    if (!handoff.practice) { try { localStorage.removeItem('ccp.practice.current'); } catch (_) {} }
    store.set('code.' + lang, handoff.code);
    store.set('stdin.' + lang, handoff.input || '');
  }
  setLang(lang);
  if (store.get('code.' + lang) == null) loadExample(Object.keys(EXAMPLES[lang])[1]);
  runNow();   // loads the engine for this language, then runs the program
  const p = cm.getCursor(); $('pos').textContent = `line ${p.line + 1}, column ${p.ch + 1}`;

  /* ---------- practice problem from the Practice page (practice.html) ---------- */
  try { practice = JSON.parse(store.get('practice.current') || 'null'); } catch (_) {}
  function showPractice() {
    $('pbar').hidden = !practice;
    if (!practice) return;
    $('pJudge').textContent = practice.judge === 'cf' ? 'CF' : 'CC';
    $('pJudge').className = 'pj ' + practice.judge;
    $('pName').textContent = practice.id + ' · ' + practice.name;
    $('pName').href = practice.url;
    $('pRating').textContent = practice.rating ? 'rating ' + practice.rating : '';
  }
  function stopPractice() { practice = null; try { localStorage.removeItem('ccp.practice.current'); } catch (_) {} showPractice(); }
  // keep the work on this problem, per language, so it comes back when the problem is opened again
  cm.on('changes', () => { if (practice && cm.getDoc() === mainDoc) store.set('practice.code.' + practice.key + '.' + lang, cm.getValue()); });
  $('stdin').addEventListener('input', () => { if (practice) store.set('practice.input.' + practice.key, $('stdin').value); });
  $('pHints').onclick = () => practice && PracticeHints.open(practice);
  $('pClose').onclick = stopPractice;
  let ptt = 0;
  $('pSubmit').onclick = () => {
    if (!practice) return;
    const judge = practice.judge;
    Practice.submit(practice, mainDoc.getValue()).then(copied => {
      let t = document.querySelector('.ptoast');
      if (!t) { t = document.createElement('div'); t.className = 'ptoast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = (copied ? 'Your code is copied: paste it into the submit box and choose the language there. ' : 'Copy your code (Ctrl + A, Ctrl + C) and paste it into the submit box. ') + Practice.NOTE[judge];
      t.hidden = false; clearTimeout(ptt); ptt = setTimeout(() => { t.hidden = true; }, 8000);
    });
  };
  showPractice();

  /* ---------- desktop app only: files and exam mode (window.desktop comes from the app's preload script) ---------- */

  /* ---------- drag handles between the panes (split.js); sizes are remembered, double-click resets ---------- */
  if (window.Split) {
    const S = Split.store, root = document.documentElement;
    const mainEl = document.querySelector('.main'), edPane = mainEl.children[0], rightEl = mainEl.querySelector('.right');
    const outPane = rightEl.children[0], inPane = rightEl.children[1];
    const setVar = (el, k, v) => v == null ? el.style.removeProperty(k) : el.style.setProperty(k, v);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const refresh = () => cm.refresh();
    const c = S.get('ed.cols'); if (c) { setVar(mainEl, '--c1', c + 'fr'); setVar(mainEl, '--c2', (1 - c) + 'fr'); }
    const r = S.get('ed.rows'); if (r) { setVar(mainEl, '--r1', r + 'fr'); setVar(mainEl, '--r2', (1 - r) + 'fr'); }
    const ih = S.get('ed.input'); if (ih) setVar(rightEl, '--inh', ih + 'px');
    // a side panel never leaves the code less than 440 px (it shrinks with the window)
    const sideMax = () => Math.max(320, innerWidth - 32 - 12 - 440);
    const sw = S.get('side'); if (sw) setVar(root, '--sidew', 'min(' + Math.round(+sw) + 'px, ' + sideMax() + 'px)');
    // side panels (Visualize, animation, Git, terminal) start level with the code, below the header and the toolbar,
    // which keep the full width; they follow the toolbar when it wraps onto more lines
    const sideTop = () => setVar(root, '--sidetop', Math.max(10, Math.round(mainEl.getBoundingClientRect().top)) + 'px');
    const topRO = new ResizeObserver(sideTop);
    for (const el of document.querySelector('.wrap').children) if (el !== mainEl) topRO.observe(el);
    addEventListener('resize', () => { sideTop(); const v = S.get('side'); if (v) setVar(root, '--sidew', 'min(' + Math.round(+v) + 'px, ' + sideMax() + 'px)'); });
    addEventListener('scroll', sideTop, { passive: true });
    sideTop();
    const fd = S.get('drawer'); if (fd) setVar($('edbody'), '--fdw', fd + 'px');
    const vc = S.get('vizchart'); if (vc) setVar($('vizPanel'), '--vch', vc + 'px');
    // editor | output and input (side by side)
    Split.handle(mainEl, edPane, rightEl, 'x', (px, d) => { const f = clamp(px / (d.ar.width + d.br.width), 0.2, 0.8); setVar(mainEl, '--c1', f + 'fr'); setVar(mainEl, '--c2', (1 - f) + 'fr'); S.set('ed.cols', f.toFixed(3)); refresh(); },
      () => { setVar(mainEl, '--c1'); setVar(mainEl, '--c2'); S.del('ed.cols'); refresh(); });
    // editor above output and input (when a side panel is open, or on a narrow screen)
    Split.handle(mainEl, edPane, rightEl, 'y', (px, d) => { const f = clamp(px / (d.ar.height + d.br.height), 0.15, 0.85); setVar(mainEl, '--r1', f + 'fr'); setVar(mainEl, '--r2', (1 - f) + 'fr'); S.set('ed.rows', f.toFixed(3)); refresh(); },
      () => { setVar(mainEl, '--r1'); setVar(mainEl, '--r2'); S.del('ed.rows'); refresh(); });
    // output above input
    Split.handle(rightEl, outPane, inPane, 'y', (px, d) => { const total = d.ar.height + d.br.height; const h = clamp(total - px, 70, total - 70); setVar(rightEl, '--inh', h + 'px'); S.set('ed.input', Math.round(h)); },
      () => { setVar(rightEl, '--inh'); S.del('ed.input'); });
    // the Explorer's width
    const ew = S.get('explorer'); if (ew) setVar($('edbody'), '--exw', ew + 'px');
    for (const next of [$('fdrawer'), $('editor')])
      Split.handle($('edbody'), $('explorer'), next, 'x', px => { const w = clamp(px, 160, 520); setVar($('edbody'), '--exw', w + 'px'); S.set('explorer', Math.round(w)); refresh(); },
        () => { setVar($('edbody'), '--exw'); S.del('explorer'); refresh(); });
    // the file drawer's width
    Split.handle($('edbody'), $('fdrawer'), $('editor'), 'x', px => { const w = clamp(px, 130, 420); setVar($('edbody'), '--fdw', w + 'px'); S.set('drawer', Math.round(w)); refresh(); },
      () => { setVar($('edbody'), '--fdw'); S.del('drawer'); refresh(); });
    // the width of the animation and Visualize panels
    for (const panel of [$('simPanel'), $('vizPanel'), $('gitPanel'), $('termPanel')]) {
      Split.handle(document.body, mainEl, panel, 'x', (px, d) => { const w = clamp(innerWidth - 16 - (d.ar.left + px) - 6, 320, sideMax()); setVar(root, '--sidew', w + 'px'); S.set('side', Math.round(w)); refresh(); },
        () => { setVar(root, '--sidew'); S.del('side'); refresh(); });
    }
    // Visualize: flowchart above the step-through
    const legend = document.querySelector('.vizlegend');
    Split.handle($('vizPanel'), legend, $('vizStepper'), 'y', (px, d) => { const top = $('vizChart').getBoundingClientRect().top, h = clamp(d.ar.top + px - d.ar.height - top, 80, innerHeight - 260); setVar($('vizPanel'), '--vch', h + 'px'); S.set('vizchart', Math.round(h)); },
      () => { setVar($('vizPanel'), '--vch'); S.del('vizchart'); });
  }

  const D = window.desktop;
  if (D) {
    $('filebtns').hidden = false;
    $('simFull').onclick = e => { e.preventDefault(); D.go('algorithms'); };
    $('pList').onclick = e => { e.preventDefault(); D.go('practice'); };
    let path = null, saved = mainDoc.getValue();
    const base = f => f.split(/[\\/]/).pop();
    const langOf = f => /\.c$/i.test(f) ? 'c' : /\.(cpp|cc|cxx|c\+\+|hpp|hh)$/i.test(f) ? 'cpp' : /\.java$/i.test(f) ? 'java' : /\.py$/i.test(f) ? 'python' : lang;
    const defaultName = () => LANGS[lang].file;
    let sentState = '';
    function update() {
      const dirty = mainDoc.getValue() !== saved;
      $('fname').dataset.main = (path ? base(path) : defaultName()) + (dirty ? ' •' : '');
      if (cm.getDoc() === mainDoc) $('fname').textContent = $('fname').dataset.main;
      const st = { dirty, path, name: path ? base(path) : 'Untitled' }, key = JSON.stringify(st);
      if (key !== sentState) { sentState = key; D.docState(st); }   // not on every keystroke, only when it changes
    }
    keepTextOnToggle = () => !!path;
    cm.on('changes', update);
    let autoSave = store.get('autosave') === '1', autoTimer = null;
    cm.on('changes', () => {
      clearTimeout(autoTimer);
      if (autoSave && path && cm.getDoc() === mainDoc) autoTimer = setTimeout(() => { if (path && mainDoc.getValue() !== saved) doSave(false, true); }, 900);
    });
    document.querySelector('.seg').addEventListener('click', () => setTimeout(update, 0));
    async function doOpen() {
      const r = await D.openFile();
      if (!r) return;
      openText(r.path, r.content);
    }
    const savedHooks = [], openedHooks = [];
    async function doSave(saveAs, auto) {
      const content = mainDoc.getValue();
      const p = await D.saveFile({ path: saveAs ? null : path, content, suggested: path ? base(path) : defaultName() });
      if (!p) return false;
      path = p; saved = content;
      store.set('lastfile', p);
      const wasPlain = plainFile;
      plainFile = PROGRAM.test(p) ? null : base(p);
      const l = langOf(p);
      if (l !== lang) { setLang(l, true); schedule(0); }
      if (!!wasPlain !== !!plainFile) { cm.setOption('mode', plainFile ? 'text/plain' : LANGS[lang].mode); schedule(0); }
      update();
      savedHooks.forEach(fn => fn(p, { auto: !!auto }));
      return true;
    }
    const PROGRAM = /\.(c|h|cpp|cc|cxx|c\+\+|hpp|hh|hxx|java|py)$/i;
    function openText(p, text) {
      plainFile = PROGRAM.test(p) ? null : base(p);
      const l = langOf(p);
      if (l !== lang) setLang(l, true);
      cm.setOption('mode', plainFile ? 'text/plain' : LANGS[lang].mode);
      path = p; saved = text;
      setExample('');
      stopPractice();
      showFile(''); cm.setValue(text); cm.clearHistory(); update(); schedule(0);
      store.set('lastfile', p);   // the Explorer opens it again with its folder when the app restarts
      openedHooks.forEach(fn => fn(p));
    }
    // used by the Git panel (git-panel.js): open a file of the repository, reload one that a pull changed
    window.PGDoc = {
      path: () => path,
      dirty: () => mainDoc.getValue() !== saved,
      async open(p, text) { if (!(await D.discardOk())) return false; openText(p, text); return true; },
      reload(p, text) {
        if (p !== path) return false;
        if (mainDoc.getValue() !== saved) return 'dirty';
        const c = cm.getCursor(); saved = text; cm.setValue(text); cm.setCursor(c); update(); schedule(0);
        return true;
      },
      onSaved: fn => savedHooks.push(fn),
      onOpened: fn => openedHooks.push(fn),
      save: () => doSave(false),
      autoSave(on) { if (on != null) { autoSave = !!on; store.set('autosave', on ? '1' : '0'); if (on && path && mainDoc.getValue() !== saved) doSave(false, true); } return autoSave; },
      // the file (or a folder holding it) was renamed or moved: keep editing it at its new place
      moved(from, to) {
        if (!path) return;
        const sep = from.includes('\\') ? '\\' : '/';
        if (path === from) path = to;
        else if (path.startsWith(from + sep)) path = to + path.slice(from.length);
        else return;
        update();
      },
      // the file (or its folder) was deleted: keep the text, which now has to be saved somewhere to keep it
      removed(p) {
        if (!path) return;
        const sep = p.includes('\\') ? '\\' : '/';
        if (path !== p && !path.startsWith(p + sep)) return;
        path = null; saved = null; update();
      }
    };
    async function doNew() {
      if (!(await D.discardOk())) return;
      setExample('');
      stopPractice();
      path = null; plainFile = null; cm.setOption('mode', LANGS[lang].mode);
      showFile(''); cm.setValue(EXAMPLES[lang]['Hello, world'][0]); cm.clearHistory();
      saved = mainDoc.getValue(); $('stdin').value = ''; store.set('stdin.' + lang, '');
      update(); schedule(0);
    }
    $('newBtn').onclick = doNew; $('openBtn').onclick = doOpen; $('saveBtn').onclick = () => doSave(false);

    /* exam mode: the password is checked by the app, not by this page */
    function applyExam(on) {
      examOn = on;
      setTimeout(() => kit.check(), 0);
      document.documentElement.classList.toggle('exam', on);
      $('exambadge').hidden = !on;
      $('sugg').disabled = on;
      $('sugg').checked = on ? false : store.get('sugg') !== '0';
      if (on && cm.state.completionActive) cm.state.completionActive.close();
      runNow();
    }
    const dlg = $('pwdlg');
    let pwMode = 'on';
    function askPassword(mode) {
      pwMode = mode;
      $('pwtitle').textContent = mode === 'on' ? 'Start exam mode' : 'End exam mode';
      $('pwtext').textContent = mode === 'on'
        ? 'Exam mode turns off suggestions and error hints, and hides the examples and the header guide. It stays on, even after the app restarts, until this password is entered. Choose a password that students do not know.'
        : 'Enter the password that was chosen when exam mode was started.';
      $('pw2row').hidden = mode !== 'on';
      $('pw1').value = $('pw2').value = ''; $('pwerr').textContent = '';
      dlg.showModal(); $('pw1').focus();
    }
    $('pwcancel').onclick = () => dlg.close();
    $('pwform').onsubmit = async e => {
      e.preventDefault();
      const pw = $('pw1').value;
      if (pwMode === 'on') {
        if (pw.length < 4) { $('pwerr').textContent = 'Use at least 4 characters.'; return; }
        if (pw !== $('pw2').value) { $('pwerr').textContent = 'The two passwords are different.'; return; }
        await D.examEnable(pw); dlg.close();
      } else if (await D.examDisable(pw)) dlg.close();
      else { $('pwerr').textContent = 'Wrong password.'; $('pw1').select(); }
    };
    D.onExam(applyExam);
    D.examState().then(on => { if (on) applyExam(true); });

    D.onMenu(async action => {
      if (action === 'new') doNew();
      else if (action === 'open') doOpen();
      else if (action === 'save') doSave(false);
      else if (action === 'saveAs') doSave(true);
      else if (action === 'saveThenClose') { if (await doSave(false)) D.closeNow(); }
      else if (action === 'run') runNow();
      else if (action === 'guide') openDrawer();
      else if (action === 'examOn') askPassword('on');
      else if (action === 'examOff') askPassword('off');
    });
    update();
  }
})();
