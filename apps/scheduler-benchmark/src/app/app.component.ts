import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RxFor } from '@rx-angular/template/for';
import { BehaviorSubject, firstValueFrom, Subject } from 'rxjs';
import { BENCH_CONFIG } from './bench-config.token';
import { busy, strategyName } from './config';

interface Item {
  id: number;
}

/** An item that costs `config.cost` ms of main-thread time to create. */
@Component({
  selector: 'bench-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="tile">{{ item().id }}</div>`,
})
export class TileComponent {
  readonly item = input.required<Item>();

  constructor() {
    busy(inject(BENCH_CONFIG).cost);
  }
}

/** A click on the probe button: when it happened and when it was handled. */
interface Probe {
  /** Input delay: from the click until the handler started. */
  delay: number;
  /** From the click until the next frame after the handler. */
  latency: number;
}

export interface RunResult {
  /** From the start of the render until RxFor reported all items rendered. */
  total: number;
  /** The longest gap between two animation frames during the run. */
  longestFrame: number;
  /** Frames the display could have shown while the main thread was busy. */
  droppedFrames: number;
  /** Long animation frames (over 50 ms) during the run. */
  longFrames: number;
  /** Sum over long animation frames of the time above 50 ms. */
  blockingTime: number;
  probes: Probe[];
  /**
   * Main-thread time the competing work got during the render, in ms. Only in
   * scenarios with competing work.
   */
  competingWork?: number;
}

/** Main-thread time the competing script needs in total, in ms. */
const COMPETING_WORK_TOTAL = 1500;

/**
 * Another script on the page, like a third-party script that starts up: it
 * has 1.5 s of work, done in chunks of `chunk` ms, and yields between them
 * with a `postMessage`, the usual way to split long work into tasks.
 */
function startCompetingWork(chunk: number): () => number {
  let running = chunk > 0;
  let work = 0;
  const channel = new MessageChannel();
  channel.port1.onmessage = () => {
    if (!running || work >= COMPETING_WORK_TOTAL) {
      return;
    }
    const start = performance.now();
    busy(chunk);
    work += performance.now() - start;
    channel.port2.postMessage(null);
  };
  if (running) {
    channel.port2.postMessage(null);
  }
  return () => {
    running = false;
    channel.port1.close();
    return work;
  };
}

const FRAME = 1000 / 60;

@Component({
  selector: 'bench-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxFor, TileComponent],
  template: `
    <button id="probe" #probe (click)="onProbe($event)">probe</button>
    <p class="status">
      {{ config.variant }} · {{ strategy }} · {{ config.items }} ×
      {{ config.cost }} ms
      @if (config.competing) {
        · competing work in {{ config.competing }} ms chunks
      }
    </p>
    <div class="grid">
      <bench-tile
        *rxFor="
          let item of items$;
          strategy: strategy;
          renderCallback: rendered$
        "
        [item]="item"
      />
    </div>
  `,
})
export class AppComponent {
  readonly config = inject(BENCH_CONFIG);
  readonly strategy = strategyName(this.config);
  readonly items$ = new BehaviorSubject<Item[]>([]);
  readonly rendered$ = new Subject<Item[]>();
  private readonly probeButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('probe');
  private probes: Probe[] | null = null;

  constructor() {
    (window as unknown as { __bench: unknown }).__bench = {
      run: () => this.run(),
      probeCenter: () => {
        const rect = this.probeButton().nativeElement.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      },
    };
  }

  onProbe(event: MouseEvent): void {
    const start = performance.now();
    // A small handler, like one that updates some state.
    busy(1);
    this.probeButton().nativeElement.textContent = `probe ${Math.round(start)}`;
    const probes = this.probes;
    if (!probes) {
      return;
    }
    requestAnimationFrame(() => {
      probes.push({
        delay: start - event.timeStamp,
        latency: performance.now() - event.timeStamp,
      });
    });
  }

  private async run(): Promise<RunResult> {
    const probes: Probe[] = [];
    this.probes = probes;

    const longFrames: PerformanceEntry[] = [];
    const observer = new PerformanceObserver((list) =>
      longFrames.push(...list.getEntries()),
    );
    observer.observe({ type: 'long-animation-frame', buffered: false });

    let running = true;
    let last = performance.now();
    let longestFrame = 0;
    let droppedFrames = 0;
    const onFrame = (now: number) => {
      const gap = now - last;
      last = now;
      longestFrame = Math.max(longestFrame, gap);
      droppedFrames += Math.max(0, Math.round(gap / FRAME) - 1);
      if (running) {
        requestAnimationFrame(onFrame);
      }
    };
    requestAnimationFrame((now) => {
      last = now;
      requestAnimationFrame(onFrame);
    });

    const items = Array.from({ length: this.config.items }, (_, id) => ({
      id,
    }));
    const done = firstValueFrom(this.rendered$);
    const stopCompetingWork = startCompetingWork(this.config.competing);
    const start = performance.now();
    this.items$.next(items);
    await done;
    const total = performance.now() - start;
    const competingWork = stopCompetingWork();

    // Let the last frame and pending probes land.
    await new Promise((resolve) => setTimeout(resolve, 100));
    running = false;
    observer.disconnect();
    this.probes = null;

    const duringRun = longFrames.filter((f) => f.startTime >= start - 1);
    return {
      total,
      longestFrame,
      droppedFrames,
      longFrames: duringRun.length,
      blockingTime: duringRun.reduce(
        (sum, f) => sum + Math.max(0, f.duration - 50),
        0,
      ),
      probes,
      competingWork: this.config.competing ? competingWork : undefined,
    };
  }
}
