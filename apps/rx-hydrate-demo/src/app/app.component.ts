import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="shell">
      <nav class="shell__nav">
        <a
          routerLink="/"
          routerLinkActive="active"
          [routerLinkActiveOptions]="{ exact: true }"
          >rxHydrate demo</a
        >
        <a routerLink="/baseline" routerLinkActive="active">Baseline</a>
        <a routerLink="/sliced" routerLinkActive="active">Sliced</a>
        <a routerLink="/nested" routerLinkActive="active">Nested</a>
        <a routerLink="/defer" routerLinkActive="active">Defer</a>
        <a routerLink="/unheld" routerLinkActive="active">Unheld</a>
        <a routerLink="/rx-for" routerLinkActive="active">rxFor</a>
        <a routerLink="/rx-let" routerLinkActive="active">rxLet</a>
        <a routerLink="/rx-if" routerLinkActive="active">rxIf</a>
        <a routerLink="/signals" routerLinkActive="active">Signals</a>
        <a routerLink="/virtual-view" routerLinkActive="active">Virtual view</a>
        <a routerLink="/unprovided" routerLinkActive="active">Unprovided</a>
      </nav>
      <!-- Lives outside of every boundary, to try event replay with. -->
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
export class AppComponent {
  protected readonly clicks = signal(0);
}
