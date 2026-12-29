import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
  PendingTasks,
  signal,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import {
  INTERNAL_RX_CHUNKED_HYDRATION_TOKEN,
  INTERNAL_RX_NO_HYDRATION,
  PLATFORM,
} from '@rx-angular/cdk/ssr';
import {
  provideExperimentalRxForReconciliation,
  provideLegacyRxForReconciliation,
  RxFor,
} from '@rx-angular/template/for';
import { RxIf } from '@rx-angular/template/if';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, firstValueFrom, Observable, Subject } from 'rxjs';
import { provideChunkedHydration } from '../provide-chunked-hydration';
import { provideServerChunkedHydration } from '../provide-server-chunked-hydration';

@Component({
  selector: 'rx-let-host',
  template: `
    <p class="content" *rxLet="value$; let value; renderCallback: rendered$">
      {{ value }}
    </p>
  `,
  imports: [RxLet],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class LetHost {
  value$: Observable<string> = new BehaviorSubject('content');
  rendered$ = new Subject<unknown>();
}

@Component({
  selector: 'rx-signal-host',
  template: `
    <p class="content" *rxLet="value; let value; renderCallback: rendered$">
      {{ value }}
    </p>
  `,
  imports: [RxLet],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class SignalHost {
  value = signal('content');
  rendered$ = new Subject<unknown>();
}

@Component({
  selector: 'rx-if-host',
  template: `
    <p class="content" *rxIf="show$; renderCallback: rendered$">content</p>
  `,
  imports: [RxIf],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class IfHost {
  show$ = new BehaviorSubject(true);
  rendered$ = new Subject<unknown>();
}

@Component({
  selector: 'rx-for-host',
  template: `
    <p class="content" *rxFor="let item of items$; renderCallback: rendered$">
      {{ item }}
    </p>
  `,
  imports: [RxFor],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ForHost {
  items$ = new BehaviorSubject(['a', 'b', 'c']);
  rendered$ = new Subject<unknown>();
}

@Component({
  selector: 'rx-nested-host',
  template: `
    <section *rxLet="items$; let items; renderCallback: outer$">
      <p class="content" *rxFor="let item of items; renderCallback: inner$">
        {{ item }}
      </p>
    </section>
  `,
  imports: [RxLet, RxFor],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class NestedHost {
  items$ = new BehaviorSubject(['a', 'b', 'c']);
  outer$ = new Subject<unknown>();
  inner$ = new Subject<unknown>();
}

@Component({
  selector: 'rx-branch-host',
  template: `
    @if (true) {
      <p class="content" *rxLet="value$; let value">{{ value }}</p>
    }
  `,
  imports: [RxLet],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BranchHost {
  value$ = new BehaviorSubject('content');
}

const fail = (): never => {
  throw new Error('broken view');
};

@Component({
  selector: 'rx-broken-let-host',
  template: `<p *rxLet="value$; let value">{{ value }}{{ fail() }}</p>`,
  imports: [RxLet],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BrokenLetHost {
  value$ = new BehaviorSubject('content');
  fail = fail;
}

@Component({
  selector: 'rx-broken-if-host',
  template: `<p *rxIf="show$">{{ fail() }}</p>`,
  imports: [RxIf],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BrokenIfHost {
  show$ = new BehaviorSubject(true);
  fail = fail;
}

@Component({
  selector: 'rx-broken-for-host',
  template: `<p *rxFor="let item of items$">{{ item }}{{ fail() }}</p>`,
  imports: [RxFor],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class BrokenForHost {
  items$ = new BehaviorSubject(['a']);
  fail = fail;
}

@Component({
  selector: 'rx-partly-broken-for-host',
  template: `
    <p class="content" *rxFor="let item of items$">{{ show(item) }}</p>
  `,
  imports: [RxFor],
  changeDetection: ChangeDetectionStrategy.Eager,
})
class PartlyBrokenForHost {
  items$ = new BehaviorSubject(['a', 'b', 'c']);
  heldFor: Record<string, number> = {};
  held = () => 0;

  show(item: string): string {
    this.heldFor[item] = this.held();
    return item === 'a' ? fail() : item;
  }
}

/**
 * `serverRendered` decides whether a directive finds server DOM to claim: it
 * is what a page that was rendered on the server looks like to it. `server`
 * is the other side, the application while the server renders that page.
 */
function setup(
  options: {
    provided?: boolean;
    serverRendered?: boolean;
    server?: boolean;
    serverProvided?: boolean;
    experimentalReconciler?: boolean;
    handleError?: (error: unknown) => void;
  } = {},
) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: PLATFORM,
        useValue: options.server
          ? { isServer: true, isBrowser: false, isServerRendered: false }
          : {
              isServer: false,
              isBrowser: true,
              isServerRendered: options.serverRendered ?? true,
            },
      },
      (options.provided ?? true) ? provideChunkedHydration() : [],
      // Merged over the shared config, as in an application.
      options.server && (options.serverProvided ?? options.provided ?? true)
        ? provideServerChunkedHydration()
        : [],
      options.handleError
        ? [
            { provide: ErrorHandler, useValue: options },
            provideRxRenderStrategies({ primaryStrategy: 'normal' }),
          ]
        : [],
      // Named explicitly, as in the specs of rxFor: the default factory of the
      // reconciler token sits in an import cycle, which the bundle the specs
      // share does not always evaluate in order.
      options.experimentalReconciler
        ? provideExperimentalRxForReconciliation()
        : provideLegacyRxForReconciliation(),
    ],
    teardown: { destroyAfterEach: true },
  });
}

const contents = (fixture: ComponentFixture<unknown>): string[] =>
  [...fixture.nativeElement.querySelectorAll('.content')].map(
    (element: HTMLElement) => element.textContent?.trim() ?? '',
  );

/** Long enough for everything the scheduler has queued to have run. */
const flushed = () => new Promise((resolve) => setTimeout(resolve, 50));

/**
 * Counts the pending tasks the directives hold at the moment. The test bed
 * runs with zone.js, which keeps a fixture unstable while the scheduler has
 * work queued, so the stability of a fixture alone does not show a hold.
 */
function trackHolds(): () => number {
  const pendingTasks = TestBed.inject(PendingTasks);
  const add = pendingTasks.add.bind(pendingTasks);
  let held = 0;
  vi.spyOn(pendingTasks, 'add').mockImplementation(() => {
    const release = add();
    held++;
    return () => {
      held--;
      release();
    };
  });
  return () => held;
}

/**
 * Whether the application gets stable. A pending task that is never released
 * keeps it unstable for good, so this is what tells a leak apart.
 */
const getsStable = (fixture: ComponentFixture<unknown>) =>
  Promise.race([
    fixture.whenStable().then(() => true),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 500)),
  ]);

describe('provideChunkedHydration', () => {
  describe('when it is not used', () => {
    beforeEach(() => setup({ provided: false }));

    it('leaves the directives without hydration support', () => {
      expect(TestBed.inject(INTERNAL_RX_CHUNKED_HYDRATION_TOKEN)()).toBe(
        INTERNAL_RX_NO_HYDRATION,
      );
    });

    it('does not hold the application unstable', async () => {
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(LetHost);
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(hold).not.toHaveBeenCalled();
      expect(contents(fixture)).toEqual(['content']);
    });
  });

  describe('without server DOM to claim', () => {
    it('does not hold the application unstable in a client-rendered app', async () => {
      setup({ serverRendered: false });
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(LetHost);
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(hold).not.toHaveBeenCalled();
    });

    it('does not hold it for a view the client created itself', async () => {
      setup();
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      // The branch is built detached and inserted afterwards, which a view
      // that is being hydrated never is.
      const fixture = TestBed.createComponent(BranchHost);
      fixture.detectChanges();
      await flushed();

      expect(hold).not.toHaveBeenCalled();
      expect(contents(fixture)).toEqual(['content']);
    });

    it('does not hold it for a view the client creates after the application was stable', async () => {
      setup();
      const first = TestBed.createComponent(LetHost);
      first.detectChanges();
      await firstValueFrom(first.componentInstance.rendered$);
      await TestBed.inject(ApplicationRef).whenStable();
      await flushed();

      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const second = TestBed.createComponent(BranchHost);
      second.detectChanges();
      await flushed();

      expect(hold).not.toHaveBeenCalled();
      expect(contents(second)).toEqual(['content']);
    });

    it('does not hold it after the application was stable without a hold', async () => {
      setup();
      const fixture = TestBed.createComponent(LetHost);
      const value$ = new Subject<string>();
      fixture.componentInstance.value$ = value$;
      fixture.detectChanges();
      // Nothing arrived, so nothing was held when Angular discarded the
      // server DOM.
      await TestBed.inject(ApplicationRef).whenStable();
      await flushed();

      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      value$.next('late');
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(hold).not.toHaveBeenCalled();
      expect(contents(fixture)).toEqual(['late']);
    });
  });

  // What a `@defer (hydrate …)` block looks like when its trigger fires late:
  // the anchors inside of it are in the document already.
  describe('with server DOM that hydrates after the application was stable', () => {
    async function stableApplication() {
      setup();
      const first = TestBed.createComponent(LetHost);
      first.detectChanges();
      await firstValueFrom(first.componentInstance.rendered$);
      await TestBed.inject(ApplicationRef).whenStable();
      await flushed();
    }

    it.each([
      ['rxLet', LetHost],
      ['rxIf', IfHost],
      ['rxFor', ForHost],
    ] as const)(
      'holds the application until %s has rendered',
      async (_, host) => {
        await stableApplication();
        const held = trackHolds();

        const late = TestBed.createComponent<unknown>(host);
        late.detectChanges();
        expect(held()).toBe(1);
        await flushed();

        expect(held()).toBe(0);
        expect(await getsStable(late)).toBe(true);
      },
    );

    it('does so for every block', async () => {
      await stableApplication();
      const held = trackHolds();

      for (let block = 0; block < 3; block++) {
        const late = TestBed.createComponent(LetHost);
        late.detectChanges();
        expect(held()).toBe(1);
        await flushed();
        await TestBed.inject(ApplicationRef).whenStable();
        await flushed();
        expect(held()).toBe(0);
      }
    });

    it('does not hold it for a value that arrives after the block', async () => {
      await stableApplication();
      const late = TestBed.createComponent(LetHost);
      const value$ = new Subject<string>();
      late.componentInstance.value$ = value$;
      late.detectChanges();
      await TestBed.inject(ApplicationRef).whenStable();
      await flushed();

      const held = trackHolds();
      value$.next('late');
      expect(held()).toBe(0);
      await flushed();

      expect(contents(late)).toEqual(['late']);
    });
  });

  // A pass that never gives its task back keeps the server from responding
  // and the browser from ever being stable.
  describe.each([
    ['on the server', { server: true }],
    ['with server DOM to claim', {}],
  ] as const)('a pass that renders nothing, %s', (_, platform) => {
    describe.each([
      ['the legacy reconciler', false],
      ['the experimental reconciler', true],
    ] as const)('with %s', (_, experimentalReconciler) => {
      it('gives the task back for an empty list', async () => {
        setup({ ...platform, experimentalReconciler });
        const held = trackHolds();
        const fixture = TestBed.createComponent(ForHost);
        fixture.componentInstance.items$ = new BehaviorSubject<string[]>([]);
        const rendered = vi.fn();
        fixture.componentInstance.rendered$.subscribe(rendered);
        fixture.detectChanges();
        await flushed();

        expect(rendered).toHaveBeenCalledTimes(1);
        expect(held()).toBe(0);
        expect(await getsStable(fixture)).toBe(true);
      });

      it('gives the task back for a list that did not change', async () => {
        setup({ ...platform, experimentalReconciler });
        const held = trackHolds();
        const fixture = TestBed.createComponent(ForHost);
        const { items$ } = fixture.componentInstance;
        fixture.detectChanges();
        // Sent again before the application was stable for the first time.
        items$.next(items$.value);
        await flushed();

        expect(contents(fixture)).toEqual(['a', 'b', 'c']);
        expect(held()).toBe(0);
        expect(await getsStable(fixture)).toBe(true);
      });
    });

    it.each([
      ['rxLet', BrokenLetHost, false],
      ['rxIf', BrokenIfHost, false],
      ['rxFor', BrokenForHost, false],
      ['rxFor with the experimental reconciler', BrokenForHost, true],
    ] as const)(
      'gives the task back when a view of %s throws',
      async (_, host, experimentalReconciler) => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const handleError = vi.fn();
        setup({ ...platform, experimentalReconciler, handleError });
        const held = trackHolds();
        const fixture = TestBed.createComponent<unknown>(host);
        fixture.detectChanges();
        expect(held()).toBe(1);

        await flushed();

        expect(handleError).toHaveBeenCalledWith(new Error('broken view'));
        expect(held()).toBe(0);
        expect(await getsStable(fixture)).toBe(true);
      },
    );

    it.each([
      ['the legacy reconciler', false],
      ['the experimental reconciler', true],
    ] as const)(
      'holds the task for the items behind one that throws, with %s',
      async (_, experimentalReconciler) => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        setup({ ...platform, experimentalReconciler, handleError: vi.fn() });
        const held = trackHolds();
        const fixture = TestBed.createComponent(PartlyBrokenForHost);
        const host = fixture.componentInstance;
        host.held = held;
        fixture.detectChanges();
        await flushed();

        expect(contents(fixture)).toEqual(expect.arrayContaining(['b', 'c']));
        expect(host.heldFor).toEqual({ a: 1, b: 1, c: 1 });
        expect(held()).toBe(0);
        expect(await getsStable(fixture)).toBe(true);
      },
    );
  });

  describe('on the server', () => {
    it.each([
      ['rxLet', LetHost, ['content']],
      ['rxIf', IfHost, ['content']],
      ['rxFor', ForHost, ['a', 'b', 'c']],
    ] as const)(
      'keeps the application unstable until %s has rendered',
      async (_, host, expected) => {
        setup({ server: true });
        const held = trackHolds();
        const fixture = TestBed.createComponent<{
          rendered$: Subject<unknown>;
        }>(host);
        fixture.detectChanges();
        expect(contents(fixture)).toEqual([]);
        expect(held()).toBe(1);

        // The page is serialized when the application is stable.
        await fixture.whenStable();

        expect(contents(fixture)).toEqual(expected);
        expect(held()).toBe(0);
      },
    );

    it('keeps it unstable for rxFor with the experimental reconciler', async () => {
      setup({ server: true, experimentalReconciler: true });
      const held = trackHolds();
      const fixture = TestBed.createComponent(ForHost);
      fixture.detectChanges();
      expect(held()).toBe(1);

      await fixture.whenStable();

      expect(contents(fixture)).toEqual(['a', 'b', 'c']);
      expect(held()).toBe(0);
    });

    it('does not hold it with the provider for the browser alone', async () => {
      setup({ server: true, serverProvided: false });
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(LetHost);
      fixture.detectChanges();
      await flushed();

      expect(hold).not.toHaveBeenCalled();
      expect(contents(fixture)).toEqual(['content']);
    });

    it('waits for the directives inside of a view too', async () => {
      setup({ server: true });
      const held = trackHolds();
      const fixture = TestBed.createComponent(NestedHost);
      const { outer$ } = fixture.componentInstance;
      let heldWhenOuterRendered: number | undefined;
      outer$.subscribe(() => (heldWhenOuterRendered = held()));
      fixture.detectChanges();

      await fixture.whenStable();

      // The outer task is given back by then. The list inside holds its own.
      expect(heldWhenOuterRendered).toBe(1);
      expect(contents(fixture)).toEqual(['a', 'b', 'c']);
      expect(held()).toBe(0);
    });

    it('waits for a view that is built detached', async () => {
      setup({ server: true });
      const held = trackHolds();
      const fixture = TestBed.createComponent(BranchHost);
      fixture.detectChanges();
      expect(held()).toBe(1);

      await fixture.whenStable();

      expect(contents(fixture)).toEqual(['content']);
      expect(held()).toBe(0);
    });

    it('does not wait without the provider', async () => {
      setup({ server: true, provided: false });
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(ForHost);
      fixture.detectChanges();
      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(hold).not.toHaveBeenCalled();
    });
  });

  describe('with server DOM to claim', () => {
    it.each([
      ['rxLet', LetHost, ['content']],
      ['rxLet with a signal', SignalHost, ['content']],
      ['rxIf', IfHost, ['content']],
      ['rxFor', ForHost, ['a', 'b', 'c']],
    ] as const)(
      'keeps the application unstable until %s has rendered',
      async (_, host, expected) => {
        setup();
        const held = trackHolds();
        const fixture = TestBed.createComponent<{
          rendered$: Subject<unknown>;
        }>(host);
        fixture.detectChanges();
        expect(contents(fixture)).toEqual([]);
        expect(held()).toBe(1);
        expect(fixture.isStable()).toBe(false);

        await firstValueFrom(fixture.componentInstance.rendered$);

        expect(contents(fixture)).toEqual(expected);
        expect(held()).toBe(0);
        expect(await getsStable(fixture)).toBe(true);
      },
    );

    it('keeps it unstable for rxFor with the experimental reconciler', async () => {
      setup({ experimentalReconciler: true });
      const held = trackHolds();
      const fixture = TestBed.createComponent(ForHost);
      fixture.detectChanges();
      expect(held()).toBe(1);
      expect(fixture.isStable()).toBe(false);

      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(contents(fixture)).toEqual(['a', 'b', 'c']);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('holds stability from a directive to the one inside of it', async () => {
      setup();
      const fixture = TestBed.createComponent(NestedHost);
      const { outer$, inner$ } = fixture.componentInstance;
      let stableWhenOuterRendered: boolean | undefined;
      outer$.subscribe(() => (stableWhenOuterRendered = fixture.isStable()));
      const innerRendered = firstValueFrom(inner$);
      fixture.detectChanges();

      await innerRendered;

      expect(stableWhenOuterRendered).toBe(false);
      expect(contents(fixture)).toEqual(['a', 'b', 'c']);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('does not wait for a value that has not arrived', async () => {
      setup();
      const fixture = TestBed.createComponent(LetHost);
      fixture.componentInstance.value$ = new Subject<string>();
      fixture.detectChanges();

      expect(await getsStable(fixture)).toBe(true);
      expect(contents(fixture)).toEqual([]);
    });

    it('takes over from whatever kept the application unstable until the value arrived', async () => {
      setup();
      const pendingTasks = TestBed.inject(PendingTasks);
      const fixture = TestBed.createComponent(LetHost);
      const value$ = new Subject<string>();
      fixture.componentInstance.value$ = value$;
      // What a request that is still on its way looks like to the application.
      const requestDone = pendingTasks.add();
      fixture.detectChanges();

      value$.next('late');
      requestDone();
      expect(fixture.isStable()).toBe(false);
      expect(contents(fixture)).toEqual([]);

      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(contents(fixture)).toEqual(['late']);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('holds one task for a render pass that was superseded', async () => {
      setup();
      const hold = vi.spyOn(TestBed.inject(PendingTasks), 'add');
      const fixture = TestBed.createComponent(ForHost);
      fixture.detectChanges();
      fixture.componentInstance.items$.next(['d']);

      await firstValueFrom(fixture.componentInstance.rendered$);

      expect(hold).toHaveBeenCalledTimes(1);
      expect(contents(fixture)).toEqual(['d']);
      expect(await getsStable(fixture)).toBe(true);
    });

    it('is stable again when the directive is destroyed before it rendered', async () => {
      setup();
      const fixture = TestBed.createComponent(ForHost);
      fixture.detectChanges();
      const rendered = vi.fn();
      fixture.componentInstance.rendered$.subscribe(rendered);

      fixture.destroy();

      expect(await getsStable(fixture)).toBe(true);
      expect(rendered).not.toHaveBeenCalled();
    });
  });
});
