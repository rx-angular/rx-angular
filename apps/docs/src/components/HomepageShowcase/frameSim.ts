/**
 * A tiny model of the browser's main thread, used by the homepage showcase.
 *
 * Rendering jobs and user input compete for one thread. In `blocking` mode a
 * job runs as one long task; in `concurrent` mode it runs in budget-sized
 * chunks and yields between them, the way RxAngular's concurrent strategies do.
 * All times are simulated milliseconds.
 */

export type Mode = 'blocking' | 'concurrent';

export type Segment = { start: number; end: number; kind: 'render' | 'input' };

export type Input = { arrival: number; handled: number | null; user: boolean };

export type Frame = { at: number; dropped: boolean };

export type Sim = {
  t: number;
  cursor: number;
  yieldUntil: number;
  mode: Mode;
  /** When the current mode started, so stats only cover that mode. */
  modeSince: number;
  segments: Segment[];
  inputs: Input[];
  frames: Frame[];
  nextJob: number;
  jobLeft: number;
  nextInput: number;
  nextFrame: number;
  seed: number;
};

export type Stats = {
  longestTask: number;
  worstDelay: number;
  droppedFrames: number;
};

export const FRAME = 1000 / 60;
export const LONG_TASK = 50;
/** Simulated time shown across the track. */
export const VIEW = 1000;
const JOB_EVERY = 760;
const JOB_WORK = 280;
const CHUNK = 10;
const YIELD = 3;
export const INPUT_COST = 4;
const STAT_WINDOW = 1600;

export function createSim(mode: Mode): Sim {
  return {
    t: 0,
    cursor: 0,
    yieldUntil: 0,
    mode,
    modeSince: 0,
    segments: [],
    inputs: [],
    frames: [],
    nextJob: 140,
    jobLeft: 0,
    nextInput: 220,
    nextFrame: FRAME,
    seed: 11,
  };
}

function random(sim: Sim): number {
  // mulberry32: deterministic, so every visit sees the same story.
  sim.seed = (sim.seed + 0x6d2b79f5) | 0;
  let t = sim.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Queues an input event, keeping the list ordered by arrival. */
export function addInput(sim: Sim, arrival: number, user: boolean): Input {
  const input: Input = { arrival, handled: null, user };
  let i = sim.inputs.length;
  while (i > 0 && sim.inputs[i - 1].arrival > arrival) i--;
  sim.inputs.splice(i, 0, input);
  return input;
}

function firstPending(sim: Sim, at: number): Input | undefined {
  return sim.inputs.find((i) => i.handled === null && i.arrival <= at);
}

function nextArrivalAfter(sim: Sim, at: number): number {
  let next = sim.nextJob;
  for (const input of sim.inputs) {
    if (input.handled === null && input.arrival > at) {
      next = Math.min(next, input.arrival);
      break;
    }
  }
  return next;
}

/** Runs the thread forward until simulated time `to`. */
export function advance(sim: Sim, to: number): void {
  sim.t = to;
  while (sim.nextInput <= sim.t) {
    addInput(sim, sim.nextInput, false);
    sim.nextInput += 150 + random(sim) * 380;
  }

  let guard = 0;
  while (sim.cursor < sim.t && guard++ < 10000) {
    const now = sim.cursor;
    while (sim.nextJob <= now) {
      sim.jobLeft += JOB_WORK;
      sim.nextJob += JOB_EVERY;
    }

    // Input always runs first once the thread is free.
    const pending = firstPending(sim, now);
    if (pending) {
      pending.handled = now;
      sim.segments.push({ start: now, end: now + INPUT_COST, kind: 'input' });
      sim.cursor = now + INPUT_COST;
      continue;
    }

    if (sim.jobLeft > 0) {
      if (now < sim.yieldUntil) {
        // The scheduler yielded: the thread is free until the next chunk.
        sim.cursor = Math.min(sim.yieldUntil, nextArrivalAfter(sim, now));
        continue;
      }
      const work =
        sim.mode === 'blocking' ? sim.jobLeft : Math.min(CHUNK, sim.jobLeft);
      sim.segments.push({ start: now, end: now + work, kind: 'render' });
      sim.jobLeft -= work;
      sim.cursor = now + work;
      if (sim.mode === 'concurrent') sim.yieldUntil = sim.cursor + YIELD;
      continue;
    }

    sim.cursor = Math.min(sim.t, nextArrivalAfter(sim, now));
  }

  // A frame is dropped when one task covers the whole frame interval.
  while (sim.nextFrame <= sim.t) {
    const at = sim.nextFrame;
    const dropped = sim.segments.some(
      (s) => s.start <= at - FRAME && s.end >= at,
    );
    sim.frames.push({ at, dropped });
    sim.nextFrame += FRAME;
  }

  const horizon = sim.t - Math.max(VIEW, STAT_WINDOW) - 100;
  sim.segments = sim.segments.filter((s) => s.end > horizon);
  sim.inputs = sim.inputs.filter(
    (i) => i.handled === null || i.arrival > horizon,
  );
  sim.frames = sim.frames.filter((f) => f.at > horizon);
}

/** Whether the thread has been busy with one task for at least a frame. */
export function isFrozen(sim: Sim): boolean {
  return sim.segments.some((s) => s.start <= sim.t - FRAME && s.end > sim.t);
}

/** Switches the mode; the stats start over so they describe the new mode. */
export function setMode(sim: Sim, mode: Mode): void {
  if (sim.mode === mode) return;
  sim.mode = mode;
  sim.modeSince = sim.t;
}

export function computeStats(sim: Sim): Stats {
  const from = Math.max(sim.t - STAT_WINDOW, sim.modeSince);
  let longestTask = 0;
  for (const s of sim.segments) {
    // A task that began in the previous mode belongs to that mode's numbers.
    if (s.end > from && s.start >= sim.modeSince) {
      longestTask = Math.max(longestTask, Math.min(s.end, sim.t) - s.start);
    }
  }
  let worstDelay = 0;
  for (const i of sim.inputs) {
    if (i.arrival > from) {
      worstDelay = Math.max(worstDelay, (i.handled ?? sim.t) - i.arrival);
    }
  }
  const droppedFrames = sim.frames.filter(
    (f) => f.dropped && f.at > Math.max(sim.t - 1000, sim.modeSince),
  ).length;
  return { longestTask, worstDelay, droppedFrames };
}
