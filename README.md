# Pixelated

A browser sandbox **god sim** inspired by WorldBox and Stronghold.

Kingdoms farm, haul, raise walls, and wage war on their own.  
You watch from above and interfere only when you want to.

## Features

- Procedural island with forests, rock, and coast
- Autonomous kingdoms (personalities: turtle, raider, farmer, proud)
- Economy: food, wood, stone, farms, stockpiles, quarries
- Walls, gates, towers, upgrades (palisade → stone)
- Soldiers, archers, wolves
- Kingdom wars with rams, catapults, sallies, breach repair
- God tools: paint, lightning, fertility, blight, fire, rain, quake, inspire, fear, spark war, truce, gift
- Seasons, world laws, chronicle, save/load
- Half-size pixel characters, top-down view

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

## Build

```bash
npm run build
npm run preview
```

## Deploy with GitHub Pages

1. Create a new GitHub repository
2. Upload / push this project (or unzip and `git init`)
3. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**
4. Push to `main` (or run the workflow manually)

The included workflow (`.github/workflows/deploy.yml`) builds with Vite and publishes the `dist` folder.

If the site is served from a subpath (`https://user.github.io/repo/`), `vite.config.ts` already uses `base: './'` so assets resolve correctly.

## Controls

| Input | Action |
|-------|--------|
| Drag | Pan camera |
| Scroll | Zoom |
| Left tools | God powers & paint |
| 1 / 2 / 3 / 4 | Pan / Inspect / Paint / Lightning |
| Space | Pause |
| Speed buttons | 1× · 3× · 10× |

## Project layout

```
src/
  main.ts          entry, input, HUD, game loop
  style.css        UI
  game/
    types.ts       constants & interfaces
    path.ts        BFS pathfinding
    world.ts       generation, paint, plant, save
    sim.ts         tick, roles, economy, people AI
    combat.ts      wars, rams, sieges, projectiles
    render.ts      pixel renderer + minimap
```

## License

MIT — do what you want.
