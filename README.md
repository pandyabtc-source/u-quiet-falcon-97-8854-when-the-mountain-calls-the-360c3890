[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/pandyabtc-source/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/pandyabtc-source/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

An original desktop browser roguelike drawn in ASCII. One `@` climber crosses
a seeded mountain pass of nine connected regions, one keyboard turn at a time.

- **Seeded pass**: each seed builds the same nine-region mountain, and sets
  exactly one quest — recover the Sunstone Idol, break the mountain curse, or
  drive out the Ridge Beast.
- **True clue**: an old climber's journal in region 2 names the real goal and
  the real way there. A torn map in region 4 lies about it.
- **Gear opens the way**: crampons for the ice bridge, a lantern for the dark
  tunnel, a rope for the cliff ledge, a storm cloak for the ridge storm, a
  pickaxe for the rubble. Each waits one region before the gate that needs it.
- **Real tactical choice in ordinary encounters**: goats lower their horns and
  telegraph a charge — step aside; a wolf that has just bitten is winded and
  takes double damage; wraiths drain warmth but burn beside campfire light.
- **The pass changes behind you**: once the summit goal is done, rockfall
  seals the trail, a goat-track opens low down, fresh wolves move in, and the
  cold bites twice as fast — then you must come home to base camp.
- **Death ends the run**, and the end screen reports the outcome: seed, quest,
  turns, how far the climb reached, and the gear carried.

## Play

Serve `game/` with `node serve.ts` and open http://localhost:8080, or open
`game/index.html` from any static server. Arrows / WASD / HJKL move, `.`
waits, `R` rests by a fire, `T` waves a torch at wolves, `E` eats a ration.
`?seed=N` fixes the mountain; `?shot=start|play|return|end&seed=N` stages a
screenshot scene from the real rules.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library.
All art is original ASCII drawn by the game's own code; no borrowed assets,
no borrowed code, no network requests.
