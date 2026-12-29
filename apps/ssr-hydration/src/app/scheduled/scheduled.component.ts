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
  selector: 'app-scheduled',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './scheduled.scss',
  template: `
    <header class="shell">
      <nav class="shell__nav">
        <a
          routerLink="/scheduled"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
          >Scheduled hydration demo</a
        >
        <a routerLink="/scheduled/baseline" routerLinkActive="active"
          >Baseline</a
        >
        <a routerLink="/scheduled/defer" routerLinkActive="active">Defer</a>
        <a routerLink="/scheduled/in-defer" routerLinkActive="active"
          >In defer</a
        >
        <a routerLink="/scheduled/rx-for" routerLinkActive="active">rxFor</a>
        <a routerLink="/scheduled/rx-let" routerLinkActive="active">rxLet</a>
        <a routerLink="/scheduled/rx-if" routerLinkActive="active">rxIf</a>
        <a routerLink="/scheduled/signals" routerLinkActive="active">Signals</a>
        <a routerLink="/scheduled/virtual-view" routerLinkActive="active"
          >Virtual view</a
        >
        <a routerLink="/scheduled/unprovided" routerLinkActive="active"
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
export class ScheduledComponent {
  protected readonly clicks = signal(0);

  constructor() {
    inject(HydrationProbe).start();
  }
}
