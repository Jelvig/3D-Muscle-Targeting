# Muscle & Exercise Atlas

Pick a muscle or tendon on a 3D body and get the three best exercises for your level and the equipment you have. Or search for an exercise or a piece of equipment and see everything it works, lit up on the body. Each exercise has a 3D demo you can turn, and form cues.

## Run it

```sh
npm install
npm run dev      # local development
npm test         # data, recommendation and search checks
npm run build    # static site in dist/, works from any folder or host
```

`/demo-gallery.html` shows the exercise demos side by side, 24 at a time (`?from=24`, `?only=curl,dip`, `?back`), while `npm run dev` is running.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/body3d` | 3D body, hover and click, camera, layers |
| `src/equipment` | Equipment filter |
| `src/exercises` | Side panel: levels, search, exercise view, and the ranking logic (`recommend.ts`) |
| `src/demos` | 3D demos. Movements are in `motions.ts`, posing in `rig.ts`, `body.ts` and `pose.ts`, gear in `props.ts`, drawing in `stage.ts` |
| `src/data` | Muscles, exercises and study sources as JSON, with their types, and `search.ts` |
| `public/model` | Body models, mesh-to-muscle map and model credits |
| `scripts` | `npm run check:contact` lists demos where the body goes through the floor or its gear. `npm run build:demo-body` makes the posable `demo-body.glb` from `body.glb` |

## How rankings work

Each exercise has a score from 0 to 100 for every muscle it works, so one exercise can rank first for one muscle and third for another. Scores only compare exercises for the same muscle.

A score with `evidence` follows the order found in a published source and links to it. Scores are adjusted to one scale, so they are not the study's raw percentages. A score without `evidence` is an estimate, and the app labels it that way. Exercises that score under 40 for a muscle are not recommended for it.

## Levels

Each exercise is Beginner, Intermediate or Expert. A muscle's list starts at the level the person picked and fills up from the next lower levels. If there is nothing at or below that level for their equipment, it shows the easiest harder exercises and says so.

## Add an exercise

Add an entry to `src/data/exercises.json`. `equipment` lists alternatives: `[["dumbbells"], ["kettlebells"]]` means either one works, and `[["dip_bar", "dumbbells"]]` needs both. `demo` names a motion in `src/demos/motions.ts`. `npm test` checks that everything lines up.

## Links

Add a muscle to the address to open it directly, for example `#glutes` or `#achilles-tendon`. Exercises work too, with `ex-` in front: `#ex-kettlebell-swing`.

## Credits

3D body: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. See [`public/model/CREDITS.md`](public/model/CREDITS.md).

General fitness information, not medical advice.
