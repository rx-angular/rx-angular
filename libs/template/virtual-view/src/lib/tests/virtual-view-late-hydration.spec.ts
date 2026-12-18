import {
  AfterViewInit,
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  EnvironmentProviders,
  inject,
  InjectionToken,
  PLATFORM_ID,
  Provider,
  provideZoneChangeDetection,
  Type,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import {
  bootstrapApplication,
  provideClientHydration,
} from '@angular/platform-browser';
import {
  provideServerRendering,
  renderApplication,
} from '@angular/platform-server';
import { PLATFORM } from '@rx-angular/cdk/ssr';
import { provideVirtualViewConfig } from '../virtual-view.config';
import { RxVirtualView } from '../virtual-view.directive';
import { RxVirtualViewContent } from '../virtual-view-content.directive';
import { RxVirtualViewObserver } from '../virtual-view-observer.directive';
import { RxVirtualViewPlaceholder } from '../virtual-view-placeholder.directive';
import {
  emitIntersection,
  installObserverMocks,
} from './test-utils/observer-mocks';
import { provideSyncRenderStrategies } from './test-utils/render-strategy';

/**
 * Hydration of hosts that are server-rendered but created on the client only
 * after virtual views were enabled, e.g. a widget slot that waits for lazy
 * widgets while a hydration tracker already gave up waiting.
 *
 * Unlike the TestBed specs, these render the app on the server with
 * `renderApplication` and hydrate that HTML with `bootstrapApplication`, so
 * Angular's real dehydrated-view matching is exercised.
 */

let clicks = 0;

@Component({ selector: 'rx-vv-leaf', template: 'leaf' })
class Leaf {}

/** Content that holds a component, so the server DOM carries `ngh`. */
@Component({
  selector: 'rx-vv-component-row',
  imports: [
    RxVirtualView,
    RxVirtualViewContent,
    RxVirtualViewPlaceholder,
    Leaf,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="host" rxVirtualView>
      <a
        class="link"
        href="/event"
        *rxVirtualViewContent
        (click)="click($event)"
        ><rx-vv-leaf
      /></a>
      <div class="placeholder" *rxVirtualViewPlaceholder></div>
    </div>
  `,
})
class ComponentRow {
  click(event: Event) {
    event.preventDefault();
    clicks++;
  }
}

/** Content made of plain elements only, so no `ngh` inside the host. */
@Component({
  selector: 'rx-vv-plain-row',
  imports: [RxVirtualView, RxVirtualViewContent, RxVirtualViewPlaceholder],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="host" rxVirtualView>
      <a
        class="link"
        href="/event"
        *rxVirtualViewContent
        (click)="click($event)"
        >plain</a
      >
      <div class="placeholder" *rxVirtualViewPlaceholder></div>
    </div>
  `,
})
class PlainRow {
  click(event: Event) {
    event.preventDefault();
    clicks++;
  }
}

let rowType: Type<unknown> = ComponentRow;

/** `false` on the client: the spec creates the row itself, late. */
const CREATE_ON_INIT = new InjectionToken<boolean>('CREATE_ON_INIT');

/** Creates the row through a view container, the way widget slots do. */
@Component({
  selector: 'rx-vv-root',
  imports: [RxVirtualViewObserver],
  template: `<div rxVirtualViewObserver [root]="null">
    <ng-container #slot />
  </div>`,
})
class Root implements AfterViewInit {
  readonly slot = viewChild.required('slot', { read: ViewContainerRef });
  readonly createOnInit = inject(CREATE_ON_INIT);

  ngAfterViewInit() {
    if (this.createOnInit) {
      this.create();
    }
  }

  create() {
    this.slot().createComponent(rowType).changeDetectorRef.detectChanges();
  }
}

interface AppOptions {
  server: boolean;
  enabled: boolean;
  createOnInit: boolean;
  startWithPlaceholderAsap?: boolean;
}

function providers(opts: AppOptions): (Provider | EnvironmentProviders)[] {
  return [
    provideZoneChangeDetection(),
    provideClientHydration(),
    ...provideSyncRenderStrategies(),
    { provide: CREATE_ON_INIT, useValue: opts.createOnInit },
    {
      provide: PLATFORM,
      useValue: {
        isServer: opts.server,
        isBrowser: !opts.server,
        isServerRendered: !opts.server,
      },
    },
    ...(opts.server ? [{ provide: PLATFORM_ID, useValue: 'server' }] : []),
    provideVirtualViewConfig({
      placeholderStrategy: 'sync',
      contentStrategy: 'sync',
      enabled: opts.enabled,
      startWithPlaceholderAsap: opts.startWithPlaceholderAsap ?? false,
    }),
  ];
}

function renderOnServer(enabled = false): Promise<string> {
  return renderApplication(
    (context) =>
      bootstrapApplication(
        Root,
        {
          providers: [
            ...providers({ server: true, enabled, createOnInit: true }),
            provideServerRendering(),
          ],
        },
        context,
      ),
    {
      document:
        '<html><head></head><body><rx-vv-root></rx-vv-root></body></html>',
      url: '/',
    },
  );
}

function loadServerHtml(html: string): void {
  document.body.innerHTML = new DOMParser().parseFromString(
    html,
    'text/html',
  ).body.innerHTML;
}

/**
 * Hydrates the loaded server HTML with virtual views already enabled, then
 * creates the row late.
 */
async function hydrateLate(
  startWithPlaceholderAsap = false,
): Promise<ApplicationRef> {
  const app = await bootstrapApplication(Root, {
    providers: providers({
      server: false,
      enabled: true,
      createOnInit: false,
      startWithPlaceholderAsap,
    }),
  });
  (app.components[0].instance as Root).create();
  app.tick();
  return app;
}

function inspect() {
  const links = Array.from(document.querySelectorAll<HTMLElement>('a.link'));
  clicks = 0;
  links.forEach((link) => link.click());
  return {
    links: links.length,
    workingLinks: clicks,
    placeholders: document.querySelectorAll('.placeholder').length,
  };
}

describe('RxVirtualView hydration of hosts created after virtual views were enabled', () => {
  let restoreObservers: () => void;
  let app: ApplicationRef | undefined;

  beforeEach(() => {
    restoreObservers = installObserverMocks();
  });

  afterEach(() => {
    app?.destroy();
    app = undefined;
    restoreObservers();
    document.body.innerHTML = '';
  });

  it('marks the host when the server renders the content', async () => {
    rowType = ComponentRow;

    expect(await renderOnServer()).toMatch(/class="host"[^>]*data-rx-vv-ssr/);
  });

  it('marks the host when the server renders the content through the visibility path', async () => {
    rowType = ComponentRow;

    expect(await renderOnServer(true)).toMatch(
      /class="host"[^>]*data-rx-vv-ssr/,
    );
  });

  for (const row of [ComponentRow, PlainRow]) {
    it(`claims the server content instead of orphaning it (${row.name})`, async () => {
      rowType = row;
      loadServerHtml(await renderOnServer());
      const serverLink = document.querySelector('a.link');

      app = await hydrateLate();

      expect(inspect()).toEqual({ links: 1, workingLinks: 1, placeholders: 0 });
      expect(document.querySelector('a.link')).toBe(serverLink);
      expect(
        document.querySelector('.host')!.hasAttribute('data-rx-vv-ssr'),
      ).toBe(false);
    });
  }

  it('claims the server content even when startWithPlaceholderAsap is set', async () => {
    rowType = PlainRow;
    loadServerHtml(await renderOnServer());
    const serverLink = document.querySelector('a.link');

    app = await hydrateLate(true);

    expect(inspect()).toEqual({ links: 1, workingLinks: 1, placeholders: 0 });
    expect(document.querySelector('a.link')).toBe(serverLink);
  });

  it('starts with the placeholder for a host the client recreates after hydration', async () => {
    rowType = ComponentRow;
    loadServerHtml(await renderOnServer());
    app = await hydrateLate(true);

    const root = app.components[0].instance as Root;
    root.slot().clear();
    root.create();
    app.tick();

    expect(inspect()).toEqual({ links: 0, workingLinks: 0, placeholders: 1 });
    expect(
      document.querySelector('.host')!.hasAttribute('data-rx-vv-ssr'),
    ).toBe(false);
  });

  it('swaps claimed content for the placeholder once it leaves the viewport', async () => {
    rowType = PlainRow;
    loadServerHtml(await renderOnServer());
    app = await hydrateLate();

    emitIntersection(document.querySelector('.host')!, false);
    app.tick();

    expect(inspect()).toEqual({ links: 0, workingLinks: 0, placeholders: 1 });
  });

  describe('server HTML without the marker', () => {
    async function hydrateUnmarked() {
      rowType = PlainRow;
      loadServerHtml(await renderOnServer());
      document.querySelector('.host')!.removeAttribute('data-rx-vv-ssr');
      const serverLink = document.querySelector('a.link');
      app = await hydrateLate();
      return serverLink;
    }

    it('claims the server content when the row becomes visible', async () => {
      const serverLink = await hydrateUnmarked();

      emitIntersection(document.querySelector('.host')!, true);
      app!.tick();

      expect(inspect()).toEqual({ links: 1, workingLinks: 1, placeholders: 0 });
      expect(document.querySelector('a.link')).toBe(serverLink);
    });

    it('removes the server content when the row is hidden', async () => {
      await hydrateUnmarked();

      emitIntersection(document.querySelector('.host')!, false);
      app!.tick();

      expect(inspect()).toEqual({ links: 0, workingLinks: 0, placeholders: 1 });
    });
  });
});
