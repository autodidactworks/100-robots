# 100 robots run your AI's code

**[Open the page](https://autodidactworks.github.io/100-robots/)**

[![100 robot arms at their tables. 100 say the job is done, 29 did it.](docs/share.png)](https://autodidactworks.github.io/100-robots/)

Ask any AI to program a robot arm, paste what it writes, and 100 simulated arms try it, each in a different room. In most rooms something goes wrong on the way: the cup gets moved, or the block slips. The page counts how many programs *say* the job is done against how many *did* it, and shows why the others failed.

It runs in your browser. There is no server and no account, and your code is not uploaded.

## What is in it

- **Real physics.** MuJoCo compiled to WebAssembly, one arm per worker, 500 steps a second of robot time.
- **A sealed box for pasted code.** A sandboxed frame with no network and no storage, and a new worker for every room. The program can only ask for one move at a time, and the judge never runs in the same place as the program.
- **Causes, not just scores.** Each failure is diagnosed from the recording: when the fingers let go, how far the cup was, what tipped first. The program's own claim is never trusted.
- **Fair comparisons.** The standard 100 rooms never change. Scores come with a 95% Wilson interval, and two programs are compared room by room with McNemar's exact test.
- **A stress test.** The same 20 rooms under each kind of trouble alone, then all together, with a camera that is off by about 8 mm.

## The study

What should you tell an AI when its robot code fails? 16 chats with two small Gemini models gave 208 programs. The averages below are for 100 rooms that no feedback came from, after two rewrites.

| What the AI was told | Passed, of 100 |
| --- | --- |
| Nothing yet (first answers) | 19 |
| "Check your program again" | 39 |
| The same, plus a one-sentence warning about what goes wrong | 45 |
| Its results, pasted back | 58 |

Results beat no results in 15 of 16 chats. Results against the warning alone is not settled (p = 0.23), and how detailed the results were made no clear difference. Two small models and one task, so read it as a hint and not a law. The plan, written before the runs with later changes dated, is in [study/PLAN.md](study/PLAN.md), and every answer is in [study/data](study/data).

## Run it

```sh
npm start        # the page, on http://localhost:8000 (needs Python 3)
npm test         # known failures get the right cause, and the examples keep their scores (needs Node 22, about a minute)
node tests/run.mjs my-program.js          # any program on the standard 100 rooms, no browser
node tests/run.mjs my-program.js 1 stress # another set of rooms, stress test
node study/final.mjs                      # the study's numbers from the raw data
```

There is nothing to install and no build step. `docs/` is the whole page.

| Path | What it does |
| --- | --- |
| `docs/sim.js`, `docs/world.js` | the rooms, the physics, the arm's solver and the judge |
| `docs/diagnose.js` | the cause of each failure, from the recording |
| `docs/sandbox.html`, `docs/runner.js` | the sealed box |
| `docs/stage.js` | the 3D picture |
| `docs/tape.js`, `docs/tape-*.json` | the recorded run the page opens with; `tests/recording.mjs` checks it against a new run |
| `docs/prompt.js` | the prompt, and the failure note you paste back |
| `docs/tests.js` | stress test and statistics |
| `study/frozen/` | the simulator as it was when the study ran |

## Limits

One arm and one job. The gripper only points down, the camera knows every object by name, and the cup and vase are solid cylinders to the physics. A good score is not proof that code is safe on a real robot.

## Made with

Built with Claude. Uses [MuJoCo](https://github.com/google-deepmind/mujoco), the UFACTORY xArm7 model from [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie), [three.js](https://threejs.org) and Inter. Their licences are in [docs/licenses.txt](docs/licenses.txt).
