# Muscle & Exercise Atlas

Pick a muscle or tendon on a 3D body and get the three best exercises for your level and the equipment you have. Or search for an exercise or a piece of equipment and see everything it works, lit up on the body. Each exercise has a 3D demo you can turn, and form cues.

The My week tab plans 1 to 7 days. Pick a goal (strength, hypertrophy or get fit), the equipment on hand or a full gym, then a body part, and flip through its exercises. The goal sets the reps and rest. Exercises can be grouped into blocks done back to back, Evaluation shows what a day or the week mostly works on the 3D body, and a day or the whole week can be saved as a PDF made for a phone screen.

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
| `src/workout` | My week. `goals.ts` holds the rep ranges and rests, `parts.ts` the body parts and their exercises, `plan.ts` the load and time estimates, and `heat.ts` the load colors. `pdf.ts` draws the PDF |
| `src/calories` | Calories tab and its formulas (`estimate.ts`) |
| `src/data` | Muscles, exercises and study sources as JSON, with their types, and `search.ts` |
| `public/model` | Body models, mesh-to-muscle map and model credits |
| `scripts` | `npm run check:contact` lists demos where the body goes through the floor or its gear. `npm run build:demo-body` makes the posable `demo-body.glb` from `body.glb` |

## How rankings work

Each exercise has a score from 0 to 100 for every muscle it works, so one exercise can rank first for one muscle and third for another. Scores only compare exercises for the same muscle.

A score with `evidence` follows the order found in a published source and links to it. Scores are adjusted to one scale, so they are not the study's raw percentages. A score without `evidence` is an estimate, and the app labels it that way. Exercises that score under 40 for a muscle are not recommended for it.

## Levels

Each exercise is Beginner, Intermediate or Expert. A muscle's list starts at the level the person picked and fills up from the next lower levels. If there is nothing at or below that level for their equipment, it shows the easiest harder exercises and says so.

## How My week estimates load and time

Both are estimates in `src/workout/plan.ts`, not measurements.

- **Load:** for each muscle, sets × the exercise's score for it. A set counts the same for every goal, since fewer reps come with more weight. Muscles that only help count for 70%. The hardest worked muscle sets the top of the scale, unless the plan is very short.
- **Time:** a 5 minute warm-up, then for each exercise 45 seconds to set up, the middle of the goal's rep range at the pace of the demo (both sides where it applies) and the rest between sets. In a block, one set of each exercise makes a round, with 10 seconds to change over and the rest only after each round.

Plans are saved in the browser. Going down to fewer days keeps the extra ones aside until the number goes back up.

## How Calories works them out

`src/calories/estimate.ts` starts from the Mifflin-St Jeor equation for calories burned at rest ([study](https://pubmed.ncbi.nlm.nih.gov/2305711/)), times an activity factor. Losing weight takes 15% off and gaining adds 15%. Protein is 0.8 to 1.2 g per pound of body weight, fat 30% to a third of the calories, and carbs the rest. Without an age or activity it assumes 35 and light activity. Someone underweight gets the maintenance number in place of a cut.

## Add an exercise

Add an entry to `src/data/exercises.json`. `equipment` lists alternatives: `[["dumbbells"], ["kettlebells"]]` means either one works, and `[["dip_bar", "dumbbells"]]` needs both. `demo` names a motion in `src/demos/motions.ts`. Machine demos are built from parts such as `pad`, `roller`, `levers` and `stack` (see `Prop` in the same file). Set `timed` for holds and carries, which are planned in seconds, and `perSide` for one side at a time. `npm test` checks that everything lines up.

## Links

Add a muscle to the address to open it directly, for example `#glutes` or `#achilles-tendon`. Exercises work too, with `ex-` in front: `#ex-kettlebell-swing`. `#my-week` and `#calories` open those tabs.

## Credits

3D body: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International. See [`public/model/CREDITS.md`](public/model/CREDITS.md).

General fitness information, not medical advice.
