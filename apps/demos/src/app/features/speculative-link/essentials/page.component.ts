import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Page, PageStore } from './pages';

/** The page behind every link of the demo. It needs one request to show. */
@Component({
  selector: 'rxa-speculative-link-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h4>{{ page.title }}</h4>
    @if (fetchedAt(); as time) {
      <p class="mb-0">Data fetched at {{ time }}.</p>
    } @else {
      <p class="text-muted mb-0">Loading data…</p>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    h4 {
      margin: 0 0 0.35rem;
      font-size: 1rem;
    }
  `,
})
export class PageComponent {
  private readonly store = inject(PageStore);
  protected readonly page: Page = inject(ActivatedRoute).snapshot.data['page'];
  protected readonly fetchedAt = signal<string | null>(null);

  constructor() {
    // Instant when preResolve already asked for it: the store caches it.
    this.store.load(this.page.id).then((time) => {
      this.fetchedAt.set(time);
      this.store.shown(this.page.id);
    });
  }
}
