# C/C++ Playground

Write **C, C++, Java or Python** in the browser and see the output beside the editor. There is no compile button: a moment after you stop typing, the program is compiled and run again, and the output updates. A light, dark or system theme can be chosen in the toolbar.

**Live site:** https://mazhar1807102.github.io/c-cpp-playground/

## How it works

Everything runs in the browser; nothing is sent to a server. Each language's tools are loaded the first time that language is used, from jsDelivr, and cached after that.

- **C and C++:** Clang/LLVM 22 compiled to WebAssembly ([YoWASP](https://yowasp.org/) build), about 100 MB. `compiler.js` keeps Clang loaded in one worker; `runner.js` runs each program (WebAssembly/WASI, with [browser_wasi_shim](https://github.com/bjorn3/browser_wasi_shim)) in a fresh worker, so a run longer than 5 seconds can be stopped.
- **Python:** CPython 3.14 compiled to WebAssembly ([Pyodide](https://pyodide.org/)), about 14 MB, with the standard library. `python-runner.js` keeps the interpreter in a worker and runs each program in a fresh namespace; a run longer than 5 seconds is stopped and the interpreter reloaded.
- **Java:** OpenJDK's `javac` plus the [TeaVM](https://teavm.org/) compiler, both running in the browser ([LiveCodes java-wasm](https://github.com/live-codes/java)), about 8 MB. Java source is compiled to class files and then to WebAssembly, and runs on TeaVM's implementation of the standard library.

## Supported

- C (C89 to C23) and C++ (C++11 to C++23), `-O0` to `-O2`, warnings with `-Wall -Wextra`.
- `#include <bits/stdc++.h>` in C++. libc++ has no such header, so `compiler.js` supplies one that includes every standard header that compiles here (all but `<csetjmp>` and `<csignal>`), guarded by `__cplusplus` for each standard, plus GCC's `__gcd` and `__lg`.
- Python 3.14 with its standard library (math, random, collections, itertools, heapq, bisect, functools, re, json, datetime, statistics…). `input()`, `sys.exit`, tracebacks with line numbers.
- Java at language level 25 (records, `var`, switch expressions, text blocks) with the common library classes: `Scanner`, `BufferedReader`, `String`, `StringBuilder`, `Math`, arrays, `ArrayList`, `HashMap`/`TreeMap`, `HashSet`/`TreeSet`, `ArrayDeque`, `PriorityQueue`, `Collections`, streams. Any class may hold `main`; `System.exit(n)` works.
- Standard input from the Input box (read all at once; end-of-file after that).
- Compile errors and warnings are listed with clickable line numbers and highlighted in the editor.
- **Suggestions** (on by default, untick to turn off): while you type, a list offers keywords, library names (with the header, package or module they come from), names from your own code, `#include` headers, Java packages and Python modules (<kbd>Ctrl</kbd>+<kbd>Space</kbd> opens it any time). Errors get a plain-English hint under the line, and a button that applies the fix when there is an obvious one — for example a missing `;` or `:`, a missing `#include`, `import java.util.Scanner;` or `from math import sqrt`, `std::`, `throws Exception`, or a misspelled name such as `retrun` → `return` or `Sytem` → `System`.

## Editor settings, formatting and naming

- **Aa** (above the editor) opens the editor settings, shared by every editor in the app: the font (JetBrains Mono, Fira Code, Source Code Pro, IBM Plex Mono, Roboto Mono, Inconsolata, Ubuntu Mono, the monospace fonts on the computer, or any other by name), text size, line spacing, ligatures, tab width, tabs or spaces, word wrap, line numbers, current-line highlight, closing brackets, folding and highlighting other uses of a name.
- **Text size:** <kbd>Ctrl</kbd> + mouse wheel over the editor, or <kbd>Ctrl</kbd>+<kbd>=</kbd> / <kbd>Ctrl</kbd>+<kbd>-</kbd>, and <kbd>Ctrl</kbd>+<kbd>0</kbd> for the default (in the desktop app these are in the View menu; <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>=</kbd> zooms the whole window).
- **{ } Format** (<kbd>Shift</kbd>+<kbd>Alt</kbd>+<kbd>F</kbd>): C, C++ and Java with [Artistic Style (AStyle)](https://astyle.sourceforge.net/) compiled to WebAssembly ([wastyle](https://github.com/Menci/wastyle)): Allman, Java, K&R, Stroustrup, Google, Linux, GNU, Whitesmiths and other brace styles, spaces around operators and after `if`/`for`, added braces, pointer alignment and any other AStyle option, with a live preview. Python with [Ruff](https://docs.astral.sh/ruff/formatter/)'s formatter; Verilog is re-indented. <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes it.
- **Naming tips** (part of Suggestions): names that do not follow the chosen style are underlined — for example `total_sum` → `totalSum` for a C++ variable, or `GetArea` → `get_area` for a Python function. The style is chosen per language for variables, functions, types and constants (camelCase, PascalCase, snake_case, UPPER_CASE or any). **Rename** (or <kbd>Ctrl</kbd>+<kbd>.</kbd>) changes every use of the name; <kbd>F2</kbd> renames any name.
- **Shortcuts:** <kbd>Ctrl</kbd>+<kbd>/</kbd> comment, <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> move lines, <kbd>Shift</kbd>+<kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd> copy lines, <kbd>Ctrl</kbd>+<kbd>F</kbd> find, <kbd>Ctrl</kbd>+<kbd>H</kbd> replace, <kbd>Ctrl</kbd>+<kbd>G</kbd> go to line, <kbd>Ctrl</kbd>+<kbd>Q</kbd> fold.

## Several files (classes, headers, modules)

The **☰ Files** button above the editor opens a drawer with the program's files: the main file (`main.c`, `main.cpp`, `Main.java`, `main.py`) and any number of others. **New file** makes a class (C++: `.h` + `.cpp`; Java: a class, subclass, interface or abstract class; Python: a module or class) or a plain header or source file; files can be renamed and deleted. Each language keeps its own files.

- **C / C++:** every `.c` / `.cpp` file is compiled and linked with main; `#include "shape.h"` finds the headers.
- **Java:** all the files are compiled together, so classes in different files can extend and use each other (main stays in `Main.java`).
- **Python:** the files sit next to `main.py`, so `from shapes import Circle` works; edits to a module take effect on the next run.

Errors in any file show its name and line; clicking one opens that file at the line. The Example menu has a *Classes in several files (OOP)* group: shapes with a base class and subclasses in C++, Java and Python, and a C module in a header and a source file.

## Resizing

Every border between panes can be dragged: editor and output, output and input, the files drawer, the Animation / Visualize panel (and its flowchart and step-through), and on the Verilog page the workspace, editor, results and the waveform's name column. Sizes are remembered; double-click a border to go back to the default.

## Examples

The **Example** menu has 58 programs in each language, in groups: *Getting started*; *Classic programs* (Fibonacci, palindrome number and string, prime check, sieve of Eratosthenes, reverse a number, count and sum digits, Armstrong and perfect numbers, factorial, GCD and LCM, leap year, swap); *Number conversions* (decimal to binary/octal/hex with the division steps, binary to decimal, any base to any base); *Patterns* (triangles, pyramid, diamond, Floyd's and Pascal's triangles, hollow square); *Arrays* (max/min/sum/average, reverse, second largest, linear search, insert and delete, rotate, remove duplicates, frequencies, matrix add/multiply/transpose); *Algorithms, step by step*, which print every step so the output shows how the algorithm works (bubble, selection, insertion, merge, quick and counting sort, binary search, Tower of Hanoi, Kadane's maximum subarray, BFS and DFS); and *Graphs, strings, DP and games* (Dijkstra, Kruskal, KMP, prefix sums, 0/1 knapsack, N-Queens, travelling salesman, minimax with alpha-beta). The C, C++, Java and Python versions read the same input and print exactly the same output. They are in `examples-c.js`, `examples-cpp.js`, `examples-java.js`, `examples-python.js` and `examples-algo.js`.

## Visualize: flowcharts and step-through

The **◇ Visualize** button opens a panel beside the editor.

- **Flowchart (C, C++, Java, Python):** the code is drawn as a flowchart, one chart per function (pick it in the list; in Python the main program has its own chart). Diamonds are decisions and loop tests, slanted boxes are input and output, boxes with double sides are calls to your own functions (double-click one to open that function's chart), and rounded boxes are start, `return` and end. Loops go back up on the left and leave on the right; `break` and `continue` point to a lettered circle where the program goes on. `switch`/`match` cases sit side by side. The chart redraws as you type; clicking a shape puts the cursor on its line, and moving the cursor highlights the shape. Zoom with the buttons or Ctrl + mouse wheel, drag to move around.
- **Step through (C, C++, Java, Python):** the program runs one line at a time (with the Input box as its input) and every step is recorded: the line about to run is highlighted in the editor and in the flowchart, which follows into each function as it is called. Each call shows its own variables; lists are drawn as cells (or bars), lists of lists as grids, dictionaries as tables, objects with their attributes, and values that just changed are marked. Play, pause, step forwards and backwards, or drag the slider; at most 1,500 steps are recorded.

For C, C++ and Java, `instrument.js` adds a step recorder to the code before it is compiled: before every statement it prints the line and every variable in scope (C++ uses templates that print any standard container; C uses the declared types; Java prints any object), functions report entering and returning, and the records are separated from the program's own output afterwards. If a program cannot be compiled with the variables, it is stepped through line by line only.

How it works: `visualize.js` parses the code with [tree-sitter](https://tree-sitter.github.io/) (WebAssembly; one grammar per language, about 0.4–3.4 MB, loaded the first time) and `flowchart.js` turns the syntax tree into a flowchart and lays it out as SVG. `python-tracer.js` is a separate Pyodide worker that runs the program under `sys.settrace` and sends back every step.

## Verilog (waveforms, truth tables, circuits)

The **Verilog** tab is a workspace for digital design. There is no run button: a moment after you stop typing, the design is compiled and simulated again and every view updates.

- **Workspace:** several projects, each with several files (`.v`, `.sv`); add, rename, delete, open files from the computer, download a file or the whole project as a `.zip`. Example projects: adders built from half adders, a counter with a testbench, multiplexers, a decoder and priority encoder, a traffic-light state machine, a shift register, an ALU.
- **Waveform / timing diagram:** each signal in its own colour, buses with their values (hex, decimal, signed or binary). A playhead sweeps through the run so the signals can be followed; zoom with the wheel, drag to move, click to put a cursor that shows every value at that time; save as PNG.
- **Inputs without writing a testbench:** if the project has a testbench (a module without ports) it drives the simulation. Otherwise one is made for the module being edited: every input combination for combinational logic (up to 10 input bits), or a clock, a reset and changing inputs for clocked logic.
- **Logic:** the truth table of the module being edited, found by simulating every combination, with the minimised equations (Quine–McCluskey: sum of products, product of sums, Σm/ΠM) and Karnaugh maps. **Design from a truth table:** click the output cells (0, 1, don't-care) or type a formula such as `A'B + AC`, and get the equations, a Verilog module and a testbench that checks every row.
- **Circuit:** the module drawn as logic gates or as blocks (its sub-modules, adders, multiplexers, registers), coloured with the simulation: wires carrying 1 glow, 0 is dim, unknown is red. Play runs through the simulated time; clicking the waveform moves the circuit to that moment.
- **Console:** `$display` / `$monitor` output and compiler errors (click one to jump to the line).
- **Draw circuit:** a board for drawing circuits instead of writing them: inputs (switches), a clock, constants, outputs (lights), AND, OR, NOT, NAND, NOR, XOR, XNOR (2 to 8 inputs), buffer, 2:1 multiplexer and D flip-flop. Drag parts from the left, drag from an output ● to an input to wire them. The circuit runs as it is drawn: click a switch, press **Tick** for a clock pulse, and wires carrying 1 turn green. The Verilog module is written live (as gate primitives or `assign` statements), with the truth table and simplest equations; **Add to project** puts it into the workspace, where the waveform, logic and circuit views take over. Undo/redo, examples (adders, multiplexer, majority, SR latch, counter), and SVG export.

How it works: [Icarus Verilog](https://github.com/steveicarus/iverilog) compiled to WebAssembly (the `@veriflow/iverilog-wasm` build, about 3 MB, GPL-2.0-or-later; corresponding source: https://github.com/AlexMercer12138/iverilog) simulates in `verilog-worker.js`; [Yosys](https://yosyshq.net/yosys/) (YoWASP build, about 80 MB, loaded when the Circuit tab is first opened) makes the netlist in `circuit-worker.js`, drawn by [netlistsvg](https://github.com/nturley/netlistsvg) with ELK. `wave.js` reads the VCD and draws the timing diagram, `logic.js` minimises truth tables.

## Algorithm animations

**Algorithms** at the top of the page (`algorithms.html`) shows the animated, step-by-step simulations from [Algorithm Simulations](https://github.com/MAZHAR1807102/algorithm-simulations): insertion, bubble, counting, merge and quick sort; graph search (BFS, DFS, UCS, A*…); shortest paths; minimum spanning trees; string matching; prefix sums; dynamic programming; N-Queens; the travelling salesman problem; and game theory. Each one has buttons that open the matching program in C, C++, Java or Python in the editor.

In the editor, an example that has an animation shows an **▶ Animation** button: the animation opens in a panel on the right while the code and output stay visible on the left.

The simulations are copied into `sims/` by `node tools/sync-sims.mjs` (run it again after changing the algorithm-simulations repository, then commit `sims/`).

## Practice (Codeforces and CodeChef)

**Practice** (`practice.html`) lists every Codeforces problem (about 11,500) and the rated CodeChef problems (about 6,500), with filters for the judge, topics (dp, greedy, graphs, math…), a difficulty range, a name or ID search, and sorting (most solved, easiest, hardest, newest, shuffle). For each problem:

- **Problem ↗** opens the statement on the judge's site.
- **Solve in editor** opens the code editor with a starting program in C, C++, Java or Python. The problem stays pinned above the editor (with its link, hints and Submit), and the work on each problem is kept.
- **Submit ↗** copies the code and opens the judge's submit page in the browser; paste it there and choose the language. Log in to the judge once in that browser ("Remember me") and Submit goes straight to the form after that.
- **Hints** are given one at a time: how to read the limits, then for each of the problem's topics the idea, when it fits, the steps and common mistakes, with links to the matching animation or STL page, and finally a search for the official editorial. They are built from the problem's topics and difficulty, not written for each problem.
- **Mark solved** and **Hide solved** keep track of progress in the browser.

The lists are saved in `practice-data.js` by `node tools/fetch-problems.mjs` (Codeforces' public API and CodeChef's problem list); run it again to bring in new problems. In the desktop app the list works offline, and Problem and Submit open the browser.

## Tabs and the Window menu

The tab bar at the top switches between the pages. Its **Window** button (and the **Window** menu in the desktop app) chooses which tabs are shown; the code editor is always shown. The choice is remembered.

## C++ STL guide

**C++ STL** at the top of the page (`stl.html`) explains the Standard Template Library topic by topic: `vector`, `string`, `array`, `deque`, `list`, `stack`, `queue`, `priority_queue`, `set`/`multiset`, `map`/`multimap`, the unordered containers, `pair`/`tuple`, `bitset`, iterators, lambdas and comparators, and the algorithms (sorting, searching, min/max, changing ranges, numeric, permutations and set operations, `all_of`/`any_of`). Each topic has a table of the main operations with their time cost and examples that can be edited and run right there (<kbd>Ctrl</kbd>+<kbd>Enter</kbd>), with their own input box; **Open in editor** copies an example into the code editor. The content is in `stl-data.js`.

## Header and library guide

Below the editor, a searchable guide lists the common headers and libraries — 10 for C, 19 for C++, 12 for Java, 12 for Python: what each is for, its main functions with their syntax and meaning, and a runnable example that **Load into editor** opens in the editor. It follows the language switch. The data is in `guide.js` (C, C++) and `guide-more.js` (Java, Python).

## Notebook (Python for data science and machine learning)

**Notebook** at the top of the page (`notebook.html`) is a Jupyter-style notebook for Python: code cells and Markdown text cells, variables shared between cells, tables and plots shown under each cell.

- **Libraries:** numpy, pandas, scipy, scikit-learn, matplotlib and seaborn load automatically the first time a cell imports them. Others can be added with **Packages** or a `%pip install name` line: most of the [Pyodide package collection](https://pyodide.org/en/stable/usage/packages-in-pyodide.html) (statsmodels, sympy, networkx…) and pure-Python packages from PyPI.
- **Data:** **Files** adds CSV, Excel or text files that the code reads by name (`pd.read_csv("data.csv")`); files the code writes can be downloaded from there.
- **Examples:** NumPy, pandas, plotting, linear regression (with gradient descent), classification, k-means, a neural network written from scratch in NumPy, and handwritten-digit recognition with an MLP.
- **Saving:** kept in the browser automatically; **Download** / **Open** use the Jupyter `.ipynb` format, so notebooks move to and from Jupyter, VS Code and Google Colab.
- Suggestions come from the live variables (type `df.` and press <kbd>Ctrl</kbd>+<kbd>Space</kbd>), and common errors get a hint, for example a variable from a cell that has not run yet, or a library that is not installed (with an **Install** button).
- **Limits:** Python runs in WebAssembly on one core with no GPU. PyTorch and TensorFlow do not run in WebAssembly, so deep learning is limited to small networks (NumPy, scikit-learn's `MLPClassifier`). On the website, **Stop** has to restart Python (clearing variables); the desktop app stops just the cell.

The kernel is `notebook-runner.js` (Pyodide in a worker); the page is `notebook.js`, and the examples are in `notebook-examples.js`.

## Desktop app (offline, with exam mode)

When the app starts, a small card ("PLAYGROUND by Mazhar") shows at once while the editor loads, then fades away. The icon is a pair of code brackets around a play button: write code, run it.


For computers with no internet, such as an exam hall, the playground is also a desktop app called **Playground** for **Windows**, **macOS** (Apple Silicon and Intel) and **Linux** (64-bit, such as Ubuntu). All four languages, the editor, fonts, examples and the guide are inside it, and it uses the network only for Git and GitHub, when you use them. **Download it from the [Releases page](https://github.com/MAZHAR1807102/c-cpp-playground/releases/latest).**

- **Windows:** `…-Windows-Setup.exe` installs it; `…-Windows-Portable.exe` runs without installing (for example from a USB stick). The first time, Windows may show "Windows protected your PC": click **More info → Run anyway**.
- **Mac:** open the `.dmg` and drag the app to Applications. The first time, macOS blocks it: open **System Settings → Privacy & Security** and click **Open Anyway**. If it says the app "is damaged", run `xattr -cr /Applications/Playground.app` once in Terminal.
- **Linux (Ubuntu/Debian):** download `…-Linux-amd64.deb` and run `sudo apt install ./Playground-*-Linux-amd64.deb`, then open **Playground** from the app menu. On other distributions use `…-Linux-x86_64.AppImage`: `chmod +x Playground-*.AppImage`, then run it (if FUSE is missing: `sudo apt install libfuse2t64`, or `libfuse2` on Ubuntu 22.04).
- **Files:** New, Open… and Save (Ctrl/Cmd + N, O, S) work with `.c`, `.cpp`, `.java` and `.py` files, and with `.ipynb` notebooks in the notebook. Closing with unsaved changes asks first.
- **Pages:** **View → Code editor** (Ctrl/Cmd + 1), **Algorithm animations** (Ctrl/Cmd + 2), **C++ STL guide** (Ctrl/Cmd + 3) and **Notebook** (Ctrl/Cmd + 4) and **Practice** (Ctrl/Cmd + 5); **Window** chooses which tabs are shown. Exam mode hides the animations, the STL guide and Practice along with the other aids.
- **Notebook:** The app carries numpy, pandas, scipy, scikit-learn, matplotlib, seaborn, statsmodels, sympy, networkx and openpyxl, so the notebook works offline; other libraries need the website.
- **Work in a folder:** **File → Open Folder…** (Ctrl/Cmd + Shift + O) opens any folder on the computer in the **Explorer** beside the code (Ctrl/Cmd + Shift + E shows or hides it).
  - Click a file to edit it. Programs (`.c`, `.cpp`, `.h`, `.java`, `.py`) run as you type; other text files (notes, input data, README) are edited but not run.
  - **New file** (Ctrl/Cmd + Alt + N) creates it in the selected folder and opens it; **Save** (Ctrl/Cmd + S) writes straight into the folder, with no dialog. Turn on **Auto-save** to save a moment after you stop typing.
  - The Explorer also creates folders and renames, duplicates, moves (drag and drop) and deletes files (right-click for everything); Open and Save As start in the open folder.
  - The folder, and the file you were editing, open again the next time the app starts.
  - Exam mode keeps folder work (students can open, write and save their files) but switches Git off.
- **Git and GitHub:** the **Git** button (or the **Git** menu, Ctrl/Cmd + Shift + G) opens a panel beside the editor. Git is built in, so nothing else has to be installed.
  - **Sign in** to GitHub with a personal access token (the panel opens GitHub's token page with the right permissions). The sign-in is kept encrypted by the system and sent only to github.com.
  - **Open** a folder, **clone** one of your repositories (private ones too) from a list, or **publish** a folder as a new GitHub repository.
  - **Changes:** see every changed file with a line-by-line diff; stage, unstage or discard; commit (or amend the last commit), or **Commit & push** in one step.
  - **Pull, push and fetch**, with ↑/↓ counts of commits to push and to pull. A pull that meets conflicts leaves the usual `<<<<<<<` markers; fix them, save and commit to finish the merge (or abort it).
  - **Automatic:** pull when the app starts and every few minutes (only when you have no uncommitted changes), push after every commit, and, if you want, commit and push a file every time it is saved. Files open in the editor are reloaded when a pull changes them.
  - **History** with the files and diff of every commit; **branches** (new, switch, merge, rename, delete, check out a branch from GitHub, delete it on GitHub); **tags**; **stashes**; **remotes**.
  - **Files:** a file manager for the open folder, also for folders that are not repositories yet. Create files and folders (a new file goes into the selected folder and opens in the editor), rename (F2), duplicate, delete (to the Recycle Bin or Trash; Delete key), move by dragging onto a folder, find a file by name, copy a file's path, and show it in Explorer or Finder (right-click for all of these). The editor follows a file that is renamed or moved; if the open file is deleted, its text stays in the editor until you save it somewhere.
  - Exam mode switches Git off.
- **Exam mode:** **Exam → Start exam mode…** and choose a password. Suggestions, error hints, the examples and the guide are turned off, links are blocked and an "Exam mode" badge is shown. It stays on after the app restarts until **Exam → End exam mode…** with the same password. (The password is stored hashed in the app's settings file; it stops students from switching the aids back on in the app, but it is not protection against someone who edits files on the computer.)

The app's source is in [`desktop/`](desktop/). Pushing a tag such as `desktop-v1.0.2` makes GitHub Actions build both versions and publish them as a release.

## Not supported

- C++ exceptions (`throw`, `try`): the bundled libc++ is built without exception support, so C++ is compiled with `-fno-exceptions`.
- Python packages in the code editor (use the notebook for numpy, pandas and the rest); PyTorch and TensorFlow anywhere.
- Java: classes that TeaVM's library does not implement; catching an out-of-bounds array access (it stops the program); output while a Java program is still running (it appears when the program finishes). A Java run, compiling included, is stopped after 10 seconds.
- Threads, sockets, and interactive input while the program is running.

Plain HTML, CSS and JavaScript; no build step. To run locally, serve the folder over HTTP (module workers do not load from `file://`), for example `npx http-server .`.

Made by Mazharul Islam.
