import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HydrationProbe } from './hydration-probe';

@Component({
  selector: 'app-chunked',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './chunked.scss',
  template: `
    <header class="shell">
      <nav class="shell__nav">
        <a
          routerLink="/chunked"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
          >Chunked hydration demo</a
        >
        <a routerLink="/chunked/baseline" routerLinkActive="active">Baseline</a>
        <a routerLink="/chunked/defer" routerLinkActive="active">Defer</a>
        <a routerLink="/chunked/in-defer" routerLinkActive="active">In defer</a>
        <a routerLink="/chunked/unheld" routerLinkActive="active">Unheld</a>
        <a routerLink="/chunked/rx-for" routerLinkActive="active">rxFor</a>
        <a routerLink="/chunked/rx-let" routerLinkActive="active">rxLet</a>
        <a routerLink="/chunked/rx-if" routerLinkActive="active">rxIf</a>
        <a routerLink="/chunked/signals" routerLinkActive="active">Signals</a>
        <a routerLink="/chunked/virtual-view" routerLinkActive="active"
          >Virtual view</a
        >
        <a routerLink="/chunked/unprovided" routerLinkActive="active"
          >Unprovided</a
        >
      </nav>
      <button
        type="button"
        class="shell__counter"
        (click)="clicks.set(clicks() + 1)"
      >
        Shell clicks: {{ clicks() }}
      </button>
    </header>
    <main class="page">
      <router-outlet />
    </main>
  `,
})
export class ChunkedComponent {
  protected readonly clicks = signal(0);

  constructor() {
    inject(HydrationProbe).start();
  }
}
