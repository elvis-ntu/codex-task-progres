# Branch consolidation

As of v0.4.7 (2026-12-02), main is the unified installation and development source for CLI, Windows desktop and Chrome/Edge Web Chat. The experimental/native-session-pairing branch has been merged; its history remains available. Users should migrate with a clean checkout using:

```powershell
git fetch origin
git switch main
git pull --ff-only
npm run build:web-extension
```

The unified tree retains legacy reporting and opt-in Native Session pairing. The latter is a preview feature with one demonstrated real Edge fresh-chat success, not blanket host or multi-conversation acceptance. Historical v0.3.7 is available at 03f4a20457d2d2a5e74b67d963eccfeec94b5936. The new branch consolidation does not alter core native pairing/lifecycle code. The relay remains v0.4.2-experimental. Windows icon installation uses the existing launcher and supervisor; validate the actual Windows desktop separately. Focused icon/build tests passed 2/2; full-suite results are not claimed.
