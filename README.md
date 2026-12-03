# SlowTime Fighter

A low-poly 3D browser fighter. You can slow time for a few seconds, but one hit and you're done. Survive three waves of armed enemies, then beat the boss.

**Play:** https://aekkapoomc-creator.github.io/Project-SlowTime-Fighter/

## Controls

| Key | Action |
|-----|--------|
| WASD | Move |
| Mouse | Aim |
| Click | Attack |
| Shift | Dash (brief dodge) |
| Space (hold) | Slow time (3 s meter) |
| E | Pick up a dropped weapon |
| R | Restart after win or death |

Weapons: sword (fast, short), spear (long reach, slower), bow (shoots arrows). Every enemy drops its weapon. The boss can only be hurt right after it lunges.

## Run locally

```bash
npm install
npm run dev
```

Tests: `npm test`. Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev).
