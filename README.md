# Night Siege

A dark-fantasy tower defense that runs in the browser. Night has fallen, the dead are on the road, and yours is the last fortress. Build towers, merge them into stronger ones and ring the bell when things get desperate. The game's Russian title is "Ночная осада".

**[Play in the browser](https://night-siege.hight1337.workers.dev)** (needs a computer with a mouse; the game itself is in Russian)

![The bell sends every tower into a rage](docs/battle.jpg)

## What's in the game

- **A campaign of 15 levels in two locations.** The Pass teaches the basics, and Frozen Lake adds thin ice that cracks under fire and drops the dead into the water. Every level gives up to three stars, and four bosses wait along the way.
- **Merging instead of plain upgrades.** Drag one tower onto another and they become a new one. Four basic towers give ten merges, and the result is shown before you let go.
- **The bell.** Kills charge it on their own. One press sends every tower into a rage, and merged towers answer with a special strike.
- **A fortress that grows.** Seven buildings hold 28 upgrades, paid for with stars. You can take all the stars back for free and spend them differently.
- **A book of enemies.** Everyone you have fought gets a page with their strengths, weaknesses and the towers that beat them. The advice is measured in thousands of simulated fights, and after a lost battle the game shows who broke through and what would have stopped them.
- **A short tutorial** on the first level that teaches by doing and can be skipped.
- **The field comes first.** The battle screen shows only gold, gate and wave. The next enemy waits in a mark by the road, and a trail of fire shows where a new wave will go.
- **Two spells and ten relics** to find during the campaign.
- **No grind and no difficulty menu.** Levels get harder step by step, and an autopilot plays them many times over to keep the curve even.
- **Everything is made with code.** Blender scripts build the models, textures, icons and interface frames, and the game synthesizes its own music and sounds. There are no audio files in the project.

![Morena, the last boss of Frozen Lake](docs/lake.jpg)

| Fortress | Map | Book of enemies |
|---|---|---|
| ![Fortress with its upgrades](docs/fortress.jpg) | ![Map of Frozen Lake](docs/map.jpg) | ![Page of the frost giant](docs/book.jpg) |

## Controls

| Input | Action |
|---|---|
| Click a building spot | build a tower |
| Drag a tower onto another | merge them |
| 1–4 | pick a tower for the open spot |
| U, Q, X | upgrade, merge or sell the selected tower |
| Space | ring the bell |
| E, R | rain of fire, stone wall |
| N or Enter | call the next wave early for extra gold |
| F | game speed |
| Tab | book of enemies and merges |
| Esc | pause, volume, screen shake |

## Running it locally

You need Node.js 22.12 or newer and a browser with WebGPU. Without WebGPU the game falls back to WebGL 2.

```bash
npm install
npm run dev
```

Progress is stored in the browser; there is no server.

## Development

- `npm run build` checks the types, builds `dist/` and compresses the models there, from about 160 MB to 64 MB. The originals in `public/models` stay untouched.
- `npm run check` builds the same release with the debugging handle `G` in the console and serves it at http://localhost:5181.
- `bash tools/curve.sh [runs]` plays every level on autopilot without a browser (or only some of them with `LEVELS=1,2`) and shows how much tougher the enemies could get before a player starts to lose.
- `node tools/duel.mjs '<level>:<pilot>:<json>' ...` compares balance changes side by side. Run `tools/curve.sh` once first, because it builds the simulator.
- `node tools/perks.mjs`, `relics.mjs` and `tune.mjs` measure upgrades, relics and enemy toughness in the same simulator.
- `node tools/foes.mjs [runs] [write]` measures which towers work best against every enemy and writes the advice for the book. Build the tool first with `npx vite build --ssr src/dev-duel.ts --outDir art/out/sim --emptyOutDir false`.
- `bash art/build.sh <name ...>` rebuilds models and battlefields in Blender, or all of them with `all`. `art/ui.sh`, `art/keep.sh`, `art/perks.sh` and `art/logo.sh` do the same for the interface, the fortress, the upgrade icons and the title. They need Blender 5.3 and ffmpeg; set `BLENDER` to point to a different path.

| Where | What |
|---|---|
| `src/game/data.ts` | Balance: towers, merges, enemies, spells, upgrades, relics |
| `src/game/levels.ts`, `maps.json` | Levels and waves; roads and building spots |
| `src/game/sim.ts` | Battle rules, independent of the graphics |
| `src/campaign.ts`, `src/save.ts` | Stars, purchases and browser saves |
| `src/gfx/` | Scene, lighting, crowds, animation, particles, ice |
| `src/ui/` | Battle interface, map, fortress and other screens |
| `src/audio/` | Mixer, music and sounds, all synthesized |
| `src/dev-*.ts` | Autopilot and measurements for testing, not included in the build |
| `art/` | Blender scripts: `chars.py`, `towers.py`, `props.py`, `ground.py`, `keep.py`, `ui.py` and others; shared code in `lib.py` and `kit.py` |
| `tools/` | Model compression, balance studies, map layout |

Add `?webgl` to the address to force WebGL 2.

Made with [Three.js](https://threejs.org) and TypeScript, built with [Vite](https://vite.dev). The Alegreya and Alegreya Sans fonts are licensed under the SIL Open Font License.

## Deployment

Every commit to `main` is built and published to Cloudflare automatically. If the build fails, the site stays as it was. `npm run deploy` publishes by hand (sign in once with `npx cf auth login`).
