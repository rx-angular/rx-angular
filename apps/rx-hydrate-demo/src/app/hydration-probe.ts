import { isPlatformBrowser } from '@angular/common';
import { ApplicationRef, inject, Injectable, PLATFORM_ID } from '@angular/core';
import { NextObserver } from 'rxjs';

export interface ProbeReading {
  /** Every task over 50 ms the browser reported since navigation. */
  longTasks: { start: number; duration: number }[];
  /** When each `*rxHydrate` boundary reported that it had hydrated. */
  boundaries: number[];
  /** When the application was stable for the first time. */
  stableAt: number | null;
}

declare global {
  interface Window {
    __rxHydrateProbe?: ProbeReading;
  }
}

/**
 * Measures what the demo is about: how long the main thread was blocked while
 * the page hydrated, and when hydration was over.
 *
 * It draws its panel with plain DOM calls outside of the application root, and
 * not before the application is stable, so showing the numbers adds no work to
 * the thing being measured.
 */
@Injectable({ providedIn: 'root' })
export class HydrationProbe {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly appRef = inject(ApplicationRef);
  private readonly reading: ProbeReading = {
    longTasks: [],
    boundaries: [],
    stableAt: null,
  };
  private panel: HTMLElement | null = null;

  /** Pass it as `renderCallback` of a boundary. */
  readonly boundary: NextObserver<void> = {
    next: () => {
      if (this.isBrowser) {
        this.reading.boundaries.push(performance.now());
      }
    },
  };

  start(): void {
    if (!this.isBrowser) {
      return;
    }
    window.__rxHydrateProbe = this.reading;

    // `?marker=off` hides the green edge of hydrated rails. Painting it frame
    // by frame is work the page would not have without the demo.
    if (new URLSearchParams(location.search).get('marker') !== 'off') {
      document.body.classList.add('show-live');
    }

    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        this.reading.longTasks.push({
          start: entry.startTime,
          duration: entry.duration,
        });
      }
      this.draw();
    }).observe({ type: 'longtask', buffered: true });

    this.appRef.whenStable().then(() => {
      this.reading.stableAt = performance.now();
      performance.mark('rx-hydrate-demo:stable');
      this.draw();
    });

    this.panel = document.createElement('aside');
    this.panel.className = 'probe';
    this.panel.textContent = 'Hydrating…';
    document.body.appendChild(this.panel);
  }

  private draw(): void {
    if (!this.panel) {
      return;
    }
    const { longTasks, boundaries, stableAt } = this.reading;
    if (stableAt === null) {
      return;
    }
    const longest = Math.max(0, ...longTasks.map((task) => task.duration));
    const blocked = longTasks.reduce(
      (sum, task) => sum + Math.max(0, task.duration - 50),
      0,
    );
    const rows: [string, string][] = [
      ['Long tasks', String(longTasks.length)],
      ['Longest task', `${Math.round(longest)} ms`],
      ['Blocking time', `${Math.round(blocked)} ms`],
      ['Boundaries hydrated', String(boundaries.length)],
      ['Stable after', `${Math.round(stableAt)} ms`],
    ];
    this.panel.replaceChildren(
      ...rows.map(([label, value]) => {
        const row = document.createElement('div');
        const name = document.createElement('span');
        const number = document.createElement('strong');
        name.textContent = label;
        number.textContent = value;
        row.append(name, number);
        return row;
      }),
    );
  }
}
