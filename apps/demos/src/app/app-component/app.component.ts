import { CdkScrollable } from '@angular/cdk/scrolling';
import { AsyncPipe } from '@angular/common';
import {
  afterNextRender,
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, take, tap } from 'rxjs/operators';
import { AppShellModule } from '../app-shell/index';
import {
  EMBEDDED,
  EmbedHeightMessage,
  isEmbedThemeMessage,
} from '../shared/embed';
import { ThemeService } from '../shared/theme.service';
import { MENU_ITEMS } from './app.menu';
import { AppPresenter } from './app-presenter.service';

@Component({
  selector: 'rxa-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  providers: [AppPresenter],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AppShellModule,
    RouterOutlet,
    RouterLink,
    MatIconButton,
    MatIcon,
    MatTooltip,
    AsyncPipe,
    CdkScrollable,
  ],
})
export class AppComponent implements AfterViewInit {
  menuItems = MENU_ITEMS;
  protected readonly embedded = inject(EMBEDDED);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    public vm: AppPresenter,
    public theme: ThemeService,
    router: Router,
  ) {
    performance.mark('startRouting');
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        tap(() => console.log('endRouting')),
        tap(() => performance.mark('endRouting')),
        take(1),
      )
      .subscribe();

    if (this.embedded) {
      this.followEmbeddingPageTheme();
      afterNextRender(() => this.reportHeightToEmbeddingPage());
    }
  }

  /**
   * Tells the docs page the demo's height whenever it changes, so the iframe
   * fits the demo: no scrollbar inside the frame, no empty space below it.
   */
  private reportHeightToEmbeddingPage(): void {
    const main = document.querySelector<HTMLElement>('main.rxa-embed');
    if (!main || window.parent === window) {
      return;
    }
    let reported = 0;
    const observer = new ResizeObserver(() => {
      // Wait for the routed demo: the outlet alone is just the padding.
      if (main.childElementCount < 2) {
        return;
      }
      const height = Math.ceil(main.getBoundingClientRect().height);
      if (height !== reported) {
        reported = height;
        const message: EmbedHeightMessage = { type: 'rxa-demo:height', height };
        window.parent.postMessage(message, '*');
      }
    });
    observer.observe(main);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  /** Follows the color mode of the docs page this demo is embedded in. */
  private followEmbeddingPageTheme(): void {
    const onMessage = (event: MessageEvent) => {
      if (event.source === window.parent && isEmbedThemeMessage(event.data)) {
        this.theme.setMode(event.data.mode);
      }
    };
    window.addEventListener('message', onMessage);
    this.destroyRef.onDestroy(() =>
      window.removeEventListener('message', onMessage),
    );
  }

  ngAfterViewInit() {
    if (window.performance) {
      const performance = window.performance.toJSON();
      console.log(performance);
      const result = {};
      Object.entries(performance.timing).map(([name, startTime]) => {
        result[name] = startTime;
      });

      for (const [key, val] of Object.entries(result)) {
        console.log(`${key}: ${Math.round(val as number)}ms`);
      }

      console.log(
        'domContentLoadedEventEnd :' +
          `${
            Math.round(performance.timing.domContentLoadedEventEnd) -
            Math.round(performance.timeOrigin)
          }ms`,
      );
      console.log(
        'domComplete :' +
          `${
            Math.round(performance.timing.domComplete) -
            Math.round(performance.timeOrigin)
          }ms`,
      );
      console.log(
        'loadEventEnd :' +
          `${
            Math.round(performance.timing.loadEventEnd) -
            Math.round(performance.timeOrigin)
          }ms`,
      );
    } else {
      console.log("Performance timing isn't supported.");
    }
  }
}
