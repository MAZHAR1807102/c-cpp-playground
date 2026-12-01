# Desktop app

The playground (C, C++, Java, Python) wrapped in [Electron](https://www.electronjs.org/) so it works with no internet connection. Users should download it from the [Releases page](https://github.com/MAZHAR1807102/c-cpp-playground/releases/latest); this page is for building it.

## How it works

- `scripts/prepare-web.mjs` copies the website (`../index.html`, `../compiler.js`, `../runner.js`, `../python-runner.js`, `../guide.js`, `../guide-more.js`) into `web/` and replaces every CDN address with a local copy from `node_modules`: Clang (`@yowasp/clang`), the WASI shim, Pyodide (`pyodide`), the Java engine (`@live-codes/java-wasm`), CodeMirror 5 and the fonts. The build fails if anything would still be loaded from the internet.
- `main.js` serves `web/` from the private `app://` scheme (module workers and WebAssembly need a real origin), blocks all `http(s)` requests, and handles the menu, files, the unsaved-changes prompt and exam mode.
- `preload.js` gives the page `window.desktop`. The page shows New/Open/Save and listens for exam mode only when that exists, so the website is unaffected.
- Exam mode is stored in `settings.json` in the app's user-data folder, with the password hashed by scrypt.
- `git.js` is the Git and GitHub back end, run in the main process with [isomorphic-git](https://isomorphic-git.org/) (pure JavaScript, so users need no git installed). The page (`../git-panel.js`, `../git-panel.css`) asks for each action through one `git` message; the page itself stays offline. The GitHub token is encrypted with Electron's `safeStorage` (`github-token.bin` in the user-data folder) and is only sent to github.com. Git settings (auto-pull, auto-push, commit on save, name and email, recent repositories) are kept in `settings.json`.
- "Sign in with the browser" (GitHub's device flow) appears only when a GitHub OAuth App Client ID is set: `GITHUB_CLIENT_ID` in `git.js`, or the `PLAYGROUND_GITHUB_CLIENT_ID` environment variable. Without one, users sign in with a personal access token.

## Commands

```sh
npm ci                 # once
npm start              # run the app from source
npm run dist:win       # Windows: dist/…-Windows-Setup.exe and …-Windows-Portable.exe
npm run dist:mac       # macOS (must run on a Mac): dist/…-Mac.dmg, universal (Apple Silicon + Intel)
npm run dist:linux     # Linux (run on Linux or WSL): dist/…-Linux-amd64.deb and …-Linux-x86_64.AppImage
```

To publish a release, raise `version` in `package.json`, commit, and push a tag: `git tag desktop-v1.0.1 && git push origin desktop-v1.0.1`. The workflow `.github/workflows/desktop.yml` builds both platforms and attaches the files to a GitHub release.

The apps are not signed with paid certificates: the Mac app gets an ad-hoc signature (`scripts/after-pack.cjs`), which Apple Silicon requires. Users confirm the app once on first launch (see the main README).
