# Scheduler benchmark

Measures how the concurrent strategies of `@rx-angular/cdk` behave with native `scheduler.postTask()` scheduling, against the scheduler on `main`. It belongs to the netidee AP5 task "Integration of Native Scheduling Techniques".

**Results: [results/results.md](results/results.md). Verdict: [Findings](#findings).**

## What is compared

| Variant              | What it is                                                                                                                                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseline`           | The scheduler on `main`. A work loop runs queued render work until a 10 ms frame budget is used, then continues in a new task, posted with `MessageChannel`.                                                                     |
| `post-task-per-item` | The approach of PR #1672: no work loop. Every piece of render work is its own `scheduler.postTask()` task, with `user-blocking`, `user-visible` or `background` priority.                                                        |
| `use-post-task`      | `provideRxRenderStrategies({ usePostTask: true })`. The same work loop as `baseline`, but it continues in a `scheduler.postTask()` task with the priority of the most urgent queued work, instead of a `MessageChannel` message. |

`post-task-per-item` is a port of #1672's strategies onto the current `scheduleOnQueue` ([src/app/post-task-strategies.ts](src/app/post-task-strategies.ts)), with the same error and `NgZone` handling as the other concurrent strategies, so only the scheduling differs.

## Workloads

The app renders a list with `*rxFor` on a concurrent strategy. Each item costs a fixed amount of main-thread time when it is created, so the render work is known exactly.

| Scenario                 | Strategy       | Items | Cost per item | Other work on the page                 |
| ------------------------ | -------------- | ----- | ------------- | -------------------------------------- |
| `heavy-normal`           | `normal`       | 300   | 4 ms          | none                                   |
| `heavy-userBlocking`     | `userBlocking` | 300   | 4 ms          | none                                   |
| `light-normal`           | `normal`       | 4000  | 0.05 ms       | none, so the scheduling overhead shows |
| `competing-userBlocking` | `userBlocking` | 300   | 4 ms          | another script, see below              |
| `competing-normal`       | `normal`       | 300   | 4 ms          | another script                         |
| `competing-low`          | `low`          | 300   | 4 ms          | another script                         |

The other script stands for an analytics or third-party script that starts up while the list renders: it has 1.5 s of work, done in 5 ms chunks, and yields between them with `postMessage`, the usual way to split long work into tasks. Task priorities only matter when there is other work to order against, so these scenarios are where `use-post-task` can differ from `baseline`.

Every scenario runs with the CPU at normal speed and 4× slower (Chrome's CPU throttling, roughly a mid-range phone). The cost per item and the other script's chunks are wall-clock time (a busy loop on `performance.now()`), so they stay the same under throttling. Only the work of Angular, RxAngular and the scheduler gets 4× slower.

## What is measured

While the list renders, the runner clicks a button every 100 ms with real input events (Chrome DevTools Protocol `Input.dispatchMouseEvent`, so they go through the browser's input pipeline like a user's click). The click handler does 1 ms of work.

- **Render done:** from the start of the render until RxFor's `renderCallback` reports every item rendered.
- **Longest frame:** the longest gap between two animation frames.
- **Frames missed:** frames the display could have shown while the main thread was busy.
- **Blocking time:** over all [long animation frames](https://developer.chrome.com/docs/web-platform/long-animation-frames) (over 50 ms), the sum of the time above 50 ms.
- **Input delay p95:** from the click until its handler started, 95th percentile of the clicks in a run.
- **Click → next frame p95:** from the click until the frame after its handler, 95th percentile. Close to what INP measures.
- **Main thread for the other script:** the share of the render's time that the other script got, in the scenarios that have one.

Each cell runs 10 times after a warm-up. The variants run in turns (round-robin), so a slow drift of the machine hits every variant alike. The summary shows the median with the 25th–75th percentile, and the difference to `baseline` with a bootstrap 95% interval.

## Run it

```bash
npx nx build scheduler-benchmark
node apps/scheduler-benchmark/run-benchmark.mjs
```

Options through environment variables: `RUNS` (default 10), `CPU` (default `1,4`), `SCENARIOS` (comma separated), `CHROME` (path to the Chrome binary), `REPORT_ONLY` (rewrite `results.md` from `results.json` without measuring). It needs Google Chrome and uses `chrome-remote-interface` from the workspace. To look at a variant by hand, run `npx nx serve scheduler-benchmark` and open `http://localhost:4210/?variant=use-post-task&base=normal&items=300&cost=4&competing=5`, then call `await __bench.run()` in the console.

## Findings

Measured on 2026-12-18, Chrome 159 headless, Apple silicon Mac, 10 runs per cell. Full tables: [results/results.md](results/results.md), raw runs: `results/results.json`. Differences below are medians against `baseline`; "no difference" means the 95% interval contains 0.

### `use-post-task` costs nothing without competing work

| Scenario, CPU 1× / 4×             | Render done, `baseline` | `use-post-task` | `post-task-per-item`           |
| --------------------------------- | ----------------------- | --------------- | ------------------------------ |
| `normal`, 300 × 4 ms              | 1254 / 1482 ms          | no difference   | +78 ms / no difference         |
| `userBlocking`, 300 × 4 ms        | 1215 / 1289 ms          | no difference   | +124 / +245 ms                 |
| `normal`, 4000 cheap items        | 565 / 2089 ms           | no difference   | +72 / **+1195 ms (+57%)**      |
| Longest frame, 4000 items, CPU 4× | 17 ms                   | 17 ms           | **100 ms, 12.5 frames missed** |

The work loop stays the same, so the render time, frames and click response stay the same. Posting one task per piece of work, as #1672 did, costs a task's overhead per item and lets frames slip once many tasks are queued.

### With other work on the page, the priorities take effect

Another script has 1.5 s of work in 5 ms chunks while the list renders:

| Strategy, CPU 1× / 4× | Render done, `baseline` | `use-post-task`            | Main thread for the other script, `baseline` → `use-post-task` |
| --------------------- | ----------------------- | -------------------------- | -------------------------------------------------------------- |
| `userBlocking`        | 1293 / 1351 ms          | **−77 / −64 ms (−6%/−5%)** | 5% → 0%                                                        |
| `normal`              | 1849 / 2014 ms          | no difference              | 27% → 27%                                                      |
| `low`                 | 1836 / 2030 ms          | **+1067 / +1109 ms**       | 27% → 52% / 25% → 48%                                          |

- `userBlocking` renders run ahead of the other script, as `user-blocking` tasks should.
- `normal` renders share the main thread with it, as today: `user-visible` has the same priority as an ordinary task.
- `low` renders let the other script finish first. That is what `low` means, but it is a change: today `low` renders get the same share as any other task. Apps that turn the option on should know their `low` and `idle` renders can wait longer when other scripts are busy.
- Click → next frame p95 rises by up to 3 ms in the scenarios with competing work, for `post-task-per-item` and `use-post-task` alike, and stays within one frame (16.7 ms).

### What it does not fix

The `userBlocking` freeze stays: after its 250 ms deadline the scheduler runs the rest of the work in one block, about 1 s here, with every variant except `post-task-per-item`. That is the deadline handling, not the way the loop continues, and #2021 addresses it.

### Verdict

`usePostTask` is safe to offer as an opt-in: no measurable cost, and the browser learns how urgent the render work is. Its gain is modest and appears only when other scripts compete for the main thread. One `postTask` per piece of work (#1672) is not worth it: it costs up to 57% render time and misses frames with many small items.

### Limits

- One machine, Chrome only. Firefox supports `scheduler.postTask` since version 142 but was not measured.
- Synthetic items with a fixed cost and a synthetic competing script.
- Headless Chrome with CPU throttling, not a real phone.
