import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  addInput,
  advance,
  computeStats,
  createSim,
  FRAME,
  Input,
  INPUT_COST,
  isFrozen,
  LONG_TASK,
  Mode,
  setMode as setSimMode,
  Sim,
  Stats,
  VIEW,
} from './frameSim';
import { useInView, useReducedMotion } from './hooks';
import styles from './styles.module.css';

/** Simulated milliseconds per real millisecond: slowed down to be readable. */
const SPEED = 0.28;
const AUTO_SWITCH_MS = 8000;
const SNAPSHOT_AT = 2300;
const HEIGHT = 196;

/**
 * Canvas colors, read from the showcase's CSS tokens so the canvas follows the
 * site's light/dark theme. The values here are only a first-paint fallback.
 */
const C = {
  text: '#ededf0',
  label: '#8b8b94',
  lane: 'rgba(255, 255, 255, 0.06)',
  render: '#f354c9',
  onAccent: '#18181b',
  input: '#7aa7ff',
  long: '#f87171',
  longText: '#fca5a5',
  frame: 'rgba(255, 255, 255, 0.18)',
  now: '#a1a1aa',
};

function loadPalette(el: Element) {
  const css = getComputedStyle(el);
  const token = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  C.text = token('--sc-text', C.text);
  C.label = token('--sc-faint', C.label);
  C.lane = token('--sc-line', C.lane);
  C.render = token('--sc-accent', C.render);
  C.onAccent = token('--sc-on-accent', C.onAccent);
  C.input = token('--sc-input', C.input);
  C.long = token('--sc-red', C.long);
  C.longText = token('--sc-red-soft', C.longText);
  C.frame = token('--sc-frame', C.frame);
  C.now = token('--sc-muted', C.now);
}

const MODE_COPY: Record<Mode, { title: string; body: string }> = {
  blocking: {
    title: 'One long task',
    body: 'A synchronous re-render holds the thread for 280 ms. Clicks wait in line, frames are dropped, and the app freezes until it is done.',
  },
  concurrent: {
    title: 'Frame-budgeted chunks',
    body: 'The same 280 ms of work, sliced into chunks that fit the frame budget. Between chunks the scheduler yields, so input runs and frames paint on time.',
  },
};

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

type Lane = { y: number; h: number };
const LANES: Record<'input' | 'thread' | 'frames', Lane & { label: string }> = {
  input: { label: 'User input', y: 22, h: 26 },
  thread: { label: 'Main thread', y: 76, h: 52 },
  frames: { label: 'Frames', y: 156, h: 12 },
};

function makeHatch(ctx: CanvasRenderingContext2D, dpr: number) {
  const size = Math.round(8 * dpr);
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const t = tile.getContext('2d');
  if (!t) return null;
  t.strokeStyle = C.long;
  t.lineWidth = 2 * dpr;
  t.beginPath();
  t.moveTo(-1, size + 1);
  t.lineTo(size + 1, -1);
  t.stroke();
  const pattern = ctx.createPattern(tile, 'repeat');
  pattern?.setTransform(new DOMMatrix().scale(1 / dpr));
  return pattern;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function draw(
  ctx: CanvasRenderingContext2D,
  sim: Sim,
  width: number,
  dpr: number,
  hatch: CanvasPattern | null,
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, HEIGHT);

  const left = 14;
  const right = width - 14;
  const span = right - left;
  const x = (time: number) => right - ((sim.t - time) / VIEW) * span;
  const clampX = (v: number) => Math.max(left, Math.min(right, v));
  const viewStart = sim.t - VIEW;

  // Lanes.
  ctx.textBaseline = 'alphabetic';
  for (const lane of Object.values(LANES)) {
    ctx.fillStyle = C.lane;
    roundRect(ctx, left, lane.y, span, lane.h, 6);
    ctx.fill();
  }

  // Vsync grid behind the main thread.
  const { thread, input, frames } = LANES;
  ctx.strokeStyle = C.lane;
  ctx.lineWidth = 1;
  const firstFrame = Math.ceil(viewStart / FRAME) * FRAME;
  ctx.beginPath();
  for (let f = firstFrame; f <= sim.t; f += FRAME) {
    const fx = Math.round(x(f)) + 0.5;
    ctx.moveTo(fx, thread.y + 4);
    ctx.lineTo(fx, thread.y + thread.h - 4);
  }
  ctx.stroke();

  // Tasks on the main thread.
  const top = thread.y + 8;
  const height = thread.h - 16;
  for (const s of sim.segments) {
    if (s.end < viewStart || s.start > sim.t) continue;
    const x0 = clampX(x(s.start));
    const x1 = clampX(x(Math.min(s.end, sim.t)));
    const w = Math.max(1.5, x1 - x0 - 0.75);
    if (s.kind === 'input') {
      ctx.fillStyle = C.input;
      roundRect(ctx, x0, top + 6, w, height - 12, 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = C.render;
    roundRect(ctx, x0, top, w, height, 3);
    ctx.fill();

    const duration = Math.min(s.end, sim.t) - s.start;
    if (duration > LONG_TASK) {
      // DevTools-style long task: hatch past 50 ms and a red corner flag.
      const hx = clampX(x(s.start + LONG_TASK));
      if (hatch && x1 > hx) {
        ctx.fillStyle = hatch;
        roundRect(ctx, hx, top, x1 - hx, height, 3);
        ctx.fill();
      }
      ctx.strokeStyle = C.long;
      ctx.lineWidth = 2;
      roundRect(ctx, x0 + 1, top + 1, w - 2, height - 2, 3);
      ctx.stroke();
      // The red stripe over the time past the long-task threshold.
      if (x1 > hx) {
        ctx.fillStyle = C.long;
        ctx.fillRect(hx, top - 5, x1 - hx, 3);
      }
      if (x(s.start) >= left) {
        ctx.fillStyle = C.long;
        ctx.beginPath();
        ctx.moveTo(x0, top);
        ctx.lineTo(x0 + 12, top);
        ctx.lineTo(x0, top + 12);
        ctx.closePath();
        ctx.fill();
      }
      // The label sits on a solid backing so the hatch never runs through it.
      // Narrow tracks (phones) get the duration alone.
      ctx.font = `700 11px ${MONO}`;
      const ms = `${Math.round(duration)} ms`;
      const label = [`Long task · ${ms}`, ms].find(
        (text) => x1 - x0 > ctx.measureText(text).width + 24,
      );
      if (label) {
        const lx = x0 + 14;
        const ly = top + height / 2;
        ctx.fillStyle = C.render;
        roundRect(ctx, lx - 4, ly - 9, ctx.measureText(label).width + 8, 18, 4);
        ctx.fill();
        ctx.fillStyle = C.onAccent;
        ctx.fillText(label, lx, ly + 4);
      }
    }
  }

  // Input: a dot when it arrives, a bar while it waits, a link when it runs.
  const mid = input.y + input.h / 2;
  for (const i of sim.inputs) {
    const end = i.handled ?? sim.t;
    if (end < viewStart) continue;
    const delay = end - i.arrival;
    const late = delay > LONG_TASK;
    const color = late ? C.long : C.input;
    const xa = clampX(x(i.arrival));
    const xe = clampX(x(end));
    if (xe - xa > 1) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      roundRect(ctx, xa, mid - 3, xe - xa, 6, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (i.handled !== null) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(Math.round(xe) + 0.5, mid);
      ctx.lineTo(Math.round(xe) + 0.5, top + 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    if (x(i.arrival) >= left) {
      ctx.fillStyle = i.user ? C.text : color;
      ctx.beginPath();
      ctx.arc(xa, mid, i.user ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (i.user) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(xa, mid, 7.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (late && xe - xa > 46) {
      ctx.fillStyle = C.longText;
      ctx.font = `700 11px ${MONO}`;
      const label = `${Math.round(delay)} ms`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, Math.max(xa + 10, xe - tw - 4), mid - 7);
    }
  }

  // Frames: one tick per vsync, red when the frame never made it to screen.
  for (const f of sim.frames) {
    if (f.at < viewStart) continue;
    const x0 = clampX(x(f.at - FRAME));
    const x1 = clampX(x(f.at));
    ctx.fillStyle = f.dropped ? C.long : C.frame;
    roundRect(
      ctx,
      x0 + 1,
      frames.y + 2,
      Math.max(1, x1 - x0 - 2),
      frames.h - 4,
      2,
    );
    ctx.fill();
  }

  // Time axis: every 250 ms, or every 500 ms when the track is narrow.
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = C.label;
  ctx.textAlign = 'center';
  const step = span < 480 ? 500 : 250;
  for (let ago = step; ago < VIEW; ago += step) {
    const ax = right - (ago / VIEW) * span;
    ctx.fillText(`−${ago} ms`, ax, HEIGHT - 6);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = C.now;
  ctx.fillText('now', right, HEIGHT - 6);
  ctx.textAlign = 'left';

  // "Now" line.
  ctx.fillStyle = C.now;
  ctx.fillRect(right - 0.5, input.y - 4, 1, frames.y + frames.h - input.y + 8);

  // Fade the oldest history out.
  ctx.globalCompositeOperation = 'destination-out';
  const fade = ctx.createLinearGradient(left, 0, left + 56, 0);
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, LANES.input.y - 2, left + 56, HEIGHT - 26);
  ctx.globalCompositeOperation = 'source-over';

  // Lane labels go last so the fade never eats them.
  ctx.font = `600 11px ${MONO}`;
  ctx.fillStyle = C.label;
  for (const lane of Object.values(LANES)) {
    ctx.fillText(lane.label, left, lane.y - 7);
  }
}

function snapshot(mode: Mode): Sim {
  const sim = createSim(mode);
  for (let t = 0; t <= SNAPSHOT_AT; t += 8) advance(sim, t);
  return sim;
}

const EMPTY_STATS: Stats = { longestTask: 0, worstDelay: 0, droppedFrames: 0 };

export default function FrameBudget(): React.JSX.Element {
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState<Mode>('blocking');
  const [playing, setPlaying] = useState(true);
  const [auto, setAuto] = useState(true);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [response, setResponse] = useState<{ count: number; last: number }>({
    count: 0,
    last: 0,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spinnerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<Sim>(createSim('blocking'));
  const pendingClicks = useRef<Input[]>([]);
  const redraw = useRef<() => void>(() => undefined);
  const inView = useInView(wrapRef);

  useEffect(() => {
    if (reducedMotion) {
      setPlaying(false);
      setAuto(false);
    }
  }, [reducedMotion]);

  // Paused: show a still frame of the chosen mode instead of a blank track.
  useEffect(() => {
    if (playing) {
      setSimMode(simRef.current, mode);
      setStats(computeStats(simRef.current));
      return;
    }
    // Pausing keeps the current picture; only a new mode needs a new one.
    if (simRef.current.mode === mode && simRef.current.t > 0) return;
    simRef.current = snapshot(mode);
    pendingClicks.current = [];
    setStats(computeStats(simRef.current));
    redraw.current();
  }, [mode, playing]);

  // Until the visitor takes over, alternate between the two modes.
  useEffect(() => {
    if (!auto || !playing || !inView) return;
    const id = window.setTimeout(
      () => setMode((m) => (m === 'blocking' ? 'concurrent' : 'blocking')),
      AUTO_SWITCH_MS,
    );
    return () => window.clearTimeout(id);
  }, [auto, playing, inView, mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let width = 0;
    let dpr = 1;
    let hatch: CanvasPattern | null = null;
    const paint = () => {
      if (width > 0) draw(ctx, simRef.current, width, dpr, hatch);
    };
    const resize = () => {
      width = canvas.clientWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      hatch = makeHatch(ctx, dpr);
      paint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    // Repaint in the new colors when the site switches light/dark.
    const theme = new MutationObserver(() => {
      if (wrapRef.current) loadPalette(wrapRef.current);
      hatch = makeHatch(ctx, dpr);
      paint();
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    if (wrapRef.current) loadPalette(wrapRef.current);
    resize();
    redraw.current = paint;

    if (!playing || !inView) {
      return () => {
        observer.disconnect();
        theme.disconnect();
      };
    }

    let raf = 0;
    let last = performance.now();
    let lastStats = 0;
    let angle = 0;
    const tick = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const sim = simRef.current;
      advance(sim, sim.t + dt * SPEED);

      const frozen = isFrozen(sim);
      if (!frozen) angle = (angle + dt * 0.4) % 360;
      if (spinnerRef.current) {
        spinnerRef.current.style.transform = `rotate(${angle}deg)`;
      }
      if (appRef.current) {
        appRef.current.dataset.frozen = String(frozen);
        appRef.current.dataset.waiting = String(
          pendingClicks.current.length > 0,
        );
      }

      const done = pendingClicks.current.filter((i) => i.handled !== null);
      if (done.length) {
        pendingClicks.current = pendingClicks.current.filter(
          (i) => i.handled === null,
        );
        const latest = done[done.length - 1];
        setResponse((r) => ({
          count: r.count + done.length,
          last: Math.round((latest.handled ?? 0) - latest.arrival + INPUT_COST),
        }));
      }

      paint();
      if (now - lastStats > 140) {
        lastStats = now;
        setStats(computeStats(sim));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      theme.disconnect();
    };
  }, [playing, inView]);

  const chooseMode = useCallback((next: Mode) => {
    setAuto(false);
    setMode(next);
  }, []);

  const onTry = useCallback(() => {
    setAuto(false);
    if (!playing) setPlaying(true);
    const sim = simRef.current;
    pendingClicks.current.push(addInput(sim, sim.t, true));
  }, [playing]);

  const copy = MODE_COPY[mode];
  const bad = {
    longestTask: stats.longestTask > LONG_TASK,
    worstDelay: stats.worstDelay > 100,
    droppedFrames: stats.droppedFrames > 0,
  };

  return (
    <div ref={wrapRef} className={styles.frameDemo} data-mode={mode}>
      <div className={styles.demoBar}>
        <div
          className={styles.segmented}
          role="group"
          aria-label="Rendering mode"
        >
          {(['blocking', 'concurrent'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={styles.segment}
              aria-pressed={mode === m}
              onClick={() => chooseMode(m)}
            >
              {m === 'blocking' ? 'Synchronous' : 'Concurrent'}
            </button>
          ))}
          {auto && playing && inView && (
            <span key={mode} className={styles.autoProgress} aria-hidden />
          )}
        </div>
        <button
          type="button"
          className={styles.playButton}
          onClick={() => {
            setAuto(false);
            setPlaying((p) => !p);
          }}
          aria-label={playing ? 'Pause the animation' : 'Play the animation'}
        >
          {playing ? (
            <svg viewBox="0 0 16 16" aria-hidden>
              <rect x="3.5" y="3" width="3" height="10" rx="1" />
              <rect x="9.5" y="3" width="3" height="10" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" aria-hidden>
              <path d="M4.5 2.8v10.4a.6.6 0 0 0 .9.5l8.3-5.2a.6.6 0 0 0 0-1L5.4 2.3a.6.6 0 0 0-.9.5Z" />
            </svg>
          )}
        </button>
      </div>

      <div className={styles.demoGrid}>
        <div className={styles.trackCard}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            style={{ height: HEIGHT }}
            role="img"
            aria-label={`Simulated main-thread timeline, ${copy.title.toLowerCase()}: ${copy.body}`}
          />
          <ul className={styles.legend} aria-hidden>
            <li>
              <i className={styles.swRender} /> render work
            </li>
            <li>
              <i className={styles.swInput} /> input handler
            </li>
            <li>
              <i className={styles.swLong} /> long task (&gt;50 ms)
            </li>
            <li>
              <i className={styles.swDrop} /> dropped frame
            </li>
          </ul>
        </div>

        <div ref={appRef} className={styles.appCard} data-frozen="false">
          <p className={styles.appLabel}>Your app</p>
          <div className={styles.spinnerWrap}>
            <div ref={spinnerRef} className={styles.spinner} />
            <span className={styles.frozenTag}>Frozen</span>
          </div>
          <button type="button" className={styles.tryButton} onClick={onTry}>
            Click me
          </button>
          <p className={styles.appStatus} aria-live="polite">
            {response.count === 0
              ? 'Click while it renders.'
              : `Responded in ${response.last} ms`}
          </p>
        </div>
      </div>

      <div className={styles.demoFoot}>
        <div className={styles.modeCopy}>
          <p className={styles.modeTitle}>{copy.title}</p>
          <p className={styles.modeBody}>{copy.body}</p>
        </div>
        <dl className={styles.stats}>
          <div data-bad={bad.longestTask}>
            <dt>Longest task</dt>
            <dd>
              {Math.round(stats.longestTask)}
              <small>ms</small>
            </dd>
          </div>
          <div data-bad={bad.worstDelay}>
            <dt>Worst input delay</dt>
            <dd>
              {Math.round(stats.worstDelay)}
              <small>ms</small>
            </dd>
          </div>
          <div data-bad={bad.droppedFrames}>
            <dt>Dropped frames</dt>
            <dd>
              {stats.droppedFrames}
              <small>/ s</small>
            </dd>
          </div>
        </dl>
      </div>
      <p className={styles.fineprint}>
        A simulated main thread, slowed down about 3.5×.
      </p>
    </div>
  );
}
