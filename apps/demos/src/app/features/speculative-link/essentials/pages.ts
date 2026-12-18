import { inject, Injectable, signal } from '@angular/core';
import { Routes } from '@angular/router';
import { PreResolveFn } from '@rx-angular/speculative-link';

/** How long a chunk and a data request take here: a slow network. */
export const CHUNK_MS = 800;
export const DATA_MS = 600;

export interface Page {
  id: string;
  title: string;
  /** Set to `false`, the route opts out of preloading. */
  preload?: false;
}

export const PAGES: Page[] = [
  { id: 'dashboard', title: 'Dashboard' },
  { id: 'orders', title: 'Orders' },
  { id: 'reports', title: 'Reports', preload: false },
  { id: 'customers', title: 'Customers' },
  { id: 'invoices', title: 'Invoices' },
  { id: 'analytics', title: 'Analytics' },
  { id: 'messages', title: 'Messages' },
  { id: 'team', title: 'Team' },
  { id: 'settings', title: 'Settings' },
  { id: 'admin', title: 'Admin', preload: false },
];

type Progress = 'loading' | 'ready';

export interface LogEntry {
  at: number;
  page: string;
  text: string;
}

export interface Opened {
  page: string;
  ms: number;
  /** Whether the chunk and the data were there when the link was clicked. */
  warm: boolean;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** What the demo knows about every page: its chunk, its data, and a log. */
@Injectable({ providedIn: 'root' })
export class PageStore {
  readonly chunk = signal<Record<string, Progress>>({});
  readonly data = signal<Record<string, Progress>>({});
  readonly log = signal<LogEntry[]>([]);
  readonly opened = signal<Opened | null>(null);

  private readonly requests = new Map<string, Promise<string>>();
  private click: { page: string; at: number; warm: boolean } | null = null;
  private readonly start = performance.now();

  /** The request a page needs. Cached, so a prefetch is not repeated. */
  load(page: string): Promise<string> {
    let request = this.requests.get(page);
    if (!request) {
      this.data.update((data) => ({ ...data, [page]: 'loading' }));
      request = wait(DATA_MS).then(() => {
        this.data.update((data) => ({ ...data, [page]: 'ready' }));
        this.note(page, 'data ready');
        return new Date().toLocaleTimeString();
      });
      this.requests.set(page, request);
    }
    return request;
  }

  note(page: string, text: string): void {
    const at = performance.now() - this.start;
    this.log.update((log) => [{ at, page, text }, ...log].slice(0, 40));
  }

  /** A link was clicked: time how long its page takes to show. */
  clicked(page: string): void {
    const warm =
      this.chunk()[page] === 'ready' && this.data()[page] === 'ready';
    this.click = { page, at: performance.now(), warm };
    this.opened.set(null);
    this.note(page, 'link clicked');
  }

  /** The page of the clicked link shows its data. */
  shown(page: string): void {
    if (this.click?.page === page) {
      const ms = Math.round(performance.now() - this.click.at);
      this.opened.set({ page, ms, warm: this.click.warm });
      this.note(page, `page shown after ${ms} ms`);
      this.click = null;
    }
  }
}

/** One lazy route per page. */
export const PAGE_ROUTES: Routes = PAGES.map((page) => ({
  path: page.id,
  loadComponent: () => {
    const store = inject(PageStore);
    store.chunk.update((chunk) => ({ ...chunk, [page.id]: 'loading' }));
    store.note(page.id, 'chunk requested');
    // The delay stands in for the download of a real chunk.
    return wait(CHUNK_MS)
      .then(() => import('./page.component'))
      .then((mod) => {
        store.chunk.update((chunk) => ({ ...chunk, [page.id]: 'ready' }));
        store.note(page.id, 'chunk loaded');
        return mod.PageComponent;
      });
  },
  data: {
    page,
    ...(page.preload === false ? { preload: false } : {}),
    // Runs when a link to this route enters the viewport.
    preResolve: (({ data }) => {
      const store = inject(PageStore);
      store.note(data['page'].id, 'preResolve ran');
      store.load(data['page'].id);
    }) satisfies PreResolveFn,
  },
}));
