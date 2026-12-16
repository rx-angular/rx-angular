import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RxLet } from '@rx-angular/template/let';
import { BehaviorSubject, map, Subject, switchMap, timer } from 'rxjs';
import { CodeHighlightComponent } from '../../../../shared/code-highlight';
import { DocsLinkComponent } from '../../../../shared/docs-link';
import { RX_LET_DEMO_STYLES } from '../shared/rx-let-demo-kit';

const CITIES = [
  'Amsterdam',
  'Athens',
  'Berlin',
  'Bern',
  'Lisbon',
  'Ljubljana',
  'Madrid',
  'Paris',
  'Prague',
  'Rome',
  'Tirana',
  'Vienna',
];

/** A fake search request: answers after 700 ms. */
function searchCities(term: string) {
  const query = term.trim().toLowerCase();
  return timer(700).pipe(
    map(() => CITIES.filter((city) => city.toLowerCase().includes(query))),
  );
}

// Shown verbatim on the page via <rxa-code>. Flush-left so it renders cleanly.
const TRIGGERS_CODE = `@Component({
  imports: [RxLet],
  template: \`
    <input (input)="search($any($event.target).value)" />
    <ul
      *rxLet="
        cities$;
        let cities;
        suspense: searching;
        error: failed;
        complete: done;
        suspenseTrigger: suspenseTrigger$;
        errorTrigger: errorTrigger$;
        completeTrigger: completeTrigger$;
        nextTrigger: nextTrigger$
      "
    >
      @for (city of cities; track city) {
        <li>{{ city }}</li>
      }
    </ul>
    <ng-template #searching>Searching…</ng-template>
    <ng-template #failed>Search failed.</ng-template>
    <ng-template #done let-cities
      >Done: {{ cities.length }} cities.</ng-template
    >
  \`,
})
export class CitySearchComponent {
  private term$ = new BehaviorSubject('');
  cities$ = this.term$.pipe(switchMap((term) => searchCities(term)));

  suspenseTrigger$ = new Subject<void>();
  errorTrigger$ = new Subject<void>();
  completeTrigger$ = new Subject<void>();
  nextTrigger$ = new Subject<void>();

  search(term: string) {
    this.term$.next(term);
    this.suspenseTrigger$.next(); // show the suspense template right away
  }
}`;

@Component({
  selector: 'rxa-template-triggers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RxLet, DocsLinkComponent, CodeHighlightComponent],
  template: `
    <rxa-docs-link
      docs="packages/template/reference/rx-let"
      source="apps/demos/src/app/features/template/rx-let/template-triggers"
    />

    <h2>rxLet: switch templates with triggers</h2>
    <p class="text-muted">
      Triggers show a context template on demand, without touching the source.
      Typing fires <code>suspenseTrigger</code>, so the suspense template shows
      while the search runs; the next result switches back to the value. The
      buttons fire the other triggers. The source itself never errors or
      completes here.
    </p>

    <div class="card p-3 mb-3">
      <div class="controls">
        <label class="field">
          <span class="field-label">Search cities</span>
          <input
            class="rxa-demo-input"
            type="search"
            placeholder="Try “ber” or “a”"
            (input)="search($any($event.target).value)"
          />
        </label>
        <div class="trigger-group">
          <span class="field-label" id="tt-fire">Fire a trigger</span>
          <div class="actions" role="group" aria-labelledby="tt-fire">
            <button
              class="btn btn-sm btn-outline-secondary"
              (click)="suspenseTrigger$.next()"
            >
              <code>suspenseTrigger</code>
            </button>
            <button
              class="btn btn-sm btn-outline-danger"
              (click)="errorTrigger$.next()"
            >
              <code>errorTrigger</code>
            </button>
            <button
              class="btn btn-sm btn-outline-success"
              (click)="completeTrigger$.next()"
            >
              <code>completeTrigger</code>
            </button>
            <button
              class="btn btn-sm btn-outline-primary"
              (click)="nextTrigger$.next()"
            >
              <code>nextTrigger</code>
            </button>
          </div>
        </div>
      </div>

      <div class="stage">
        <div
          class="view"
          data-kind="next"
          *rxLet="
            cities$;
            let cities;
            suspense: searching;
            error: failed;
            complete: done;
            suspenseTrigger: suspenseTrigger$;
            errorTrigger: errorTrigger$;
            completeTrigger: completeTrigger$;
            nextTrigger: nextTrigger$
          "
        >
          <span class="tag"><span>next template</span></span>
          @if (cities.length) {
            <ul class="cities">
              @for (city of cities; track city) {
                <li>{{ city }}</li>
              }
            </ul>
          } @else {
            <p class="text-muted mb-0">No city matches.</p>
          }
        </div>
      </div>
      <p class="hint">
        A new search result is a new <code>next</code> value: it always brings
        the value back, whichever template a trigger showed.
      </p>
    </div>

    <ng-template #searching let-cities>
      <div class="view" data-kind="suspense" aria-busy="true">
        <span class="tag">
          <span>suspense template</span>
          <span class="ctx">suspenseTrigger or a search in flight</span>
        </span>
        <ul class="cities" aria-label="Searching">
          @for (row of skeleton; track row) {
            <li class="shimmer chip-skeleton"></li>
          }
        </ul>
      </div>
    </ng-template>

    <ng-template #failed let-cities>
      <div class="view" data-kind="error" role="alert">
        <span class="tag"><span>error template</span></span>
        <p class="message">
          <strong>errorTrigger fired.</strong>
          <span class="text-muted">
            The source is still fine and still has
            {{ cities?.length ?? 0 }} results. Fire <code>nextTrigger</code> or
            search again to show them.
          </span>
        </p>
      </div>
    </ng-template>

    <ng-template #done let-cities>
      <div class="view" data-kind="complete">
        <span class="tag"><span>complete template</span></span>
        <p class="message">
          <strong>completeTrigger fired.</strong>
          <span class="text-muted">
            Last value: {{ cities?.length ?? 0 }} cities. The source did not
            complete: the next search shows its results again.
          </span>
        </p>
      </div>
    </ng-template>

    <section class="code-section">
      <h3 class="rxa-demo-section-title">Example code</h3>
      <rxa-code title="city-search.component.ts" [code]="exampleCode" />
    </section>
  `,
  styles: [
    RX_LET_DEMO_STYLES,
    `
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 0.75rem 1.5rem;
      }
      .field,
      .trigger-group {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
      }
      .field {
        flex: 1 1 14rem;
      }
      .field-label {
        font-size: 0.875rem;
        font-weight: 600;
      }
      .stage {
        margin-top: 0.75rem;
      }
      .view {
        min-height: 7rem;
      }
      .cities {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
      }
      .cities li {
        padding: 0.2rem 0.6rem;
        border: 1px solid var(--rxa-border);
        border-radius: var(--rxa-radius-pill);
        background: var(--rxa-surface);
        font-size: 0.9rem;
      }
      .cities li.chip-skeleton {
        width: 5.5rem;
        height: 1.7rem;
        border: 0;
        padding: 0;
      }
    `,
  ],
})
export class TemplateTriggersComponent {
  protected readonly exampleCode = TRIGGERS_CODE;
  protected readonly skeleton = [1, 2, 3, 4];

  private readonly term$ = new BehaviorSubject('');
  protected readonly cities$ = this.term$.pipe(
    switchMap((term) => searchCities(term)),
  );

  protected readonly suspenseTrigger$ = new Subject<void>();
  protected readonly errorTrigger$ = new Subject<void>();
  protected readonly completeTrigger$ = new Subject<void>();
  protected readonly nextTrigger$ = new Subject<void>();

  search(term: string): void {
    this.term$.next(term);
    this.suspenseTrigger$.next();
  }
}
