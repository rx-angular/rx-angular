import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface DemoSection {
  title: string;
  link: string;
  description: string;
  highlights: string[];
  docs?: string;
}

/**
 * Landing page for the RxAngular demos app. Surfaces every section and the
 * flagship demos so the playground is easy to explore and showcase.
 */
@Component({
  selector: 'rxa-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <header class="hero">
      <h1>RxAngular demos</h1>
      <p class="lead">
        A living playground for <code>&#64;rx-angular</code>. Every demo is a
        standalone, zoneless, signal-first Angular component and links straight
        to its documentation on
        <a
          href="https://rx-angular.io"
          target="_blank"
          rel="noopener noreferrer"
          >rx-angular.io</a
        >.
      </p>
    </header>

    <section class="grid">
      @for (section of sections; track section.link) {
        <article class="card">
          <a class="card__title" [routerLink]="[section.link]">
            {{ section.title }}
          </a>
          <p class="card__desc">{{ section.description }}</p>
          <ul class="card__highlights">
            @for (highlight of section.highlights; track highlight) {
              <li>{{ highlight }}</li>
            }
          </ul>
          <div class="card__actions">
            <a class="btn btn--primary" [routerLink]="[section.link]"
              >Open demos</a
            >
            @if (section.docs) {
              <a
                class="btn btn--ghost"
                [href]="section.docs"
                target="_blank"
                rel="noopener noreferrer"
                >Docs</a
              >
            }
          </div>
        </article>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        padding: 1.5rem;
        max-width: 1100px;
      }
      .hero h1 {
        margin: 0 0 0.5rem;
      }
      .lead {
        max-width: 70ch;
        color: var(--rxa-text-muted);
        font-size: 1.05rem;
      }
      code {
        background: var(--rxa-surface-3);
        color: var(--rxa-code-text);
        padding: 0.1rem 0.35rem;
        border-radius: 4px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 1rem;
        margin-top: 1.5rem;
      }
      .card {
        border: 1px solid var(--rxa-border);
        border-radius: 10px;
        padding: 1.1rem;
        background: var(--rxa-surface);
        display: flex;
        flex-direction: column;
        transition: box-shadow 0.15s ease;
      }
      .card:hover {
        box-shadow: var(--rxa-shadow);
      }
      .card__title {
        font-size: 1.15rem;
        font-weight: 700;
        text-decoration: none;
        color: var(--rxa-text);
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }
      .card__title:hover {
        color: var(--rxa-brand-text);
      }
      .card__desc {
        color: var(--rxa-text-muted);
        font-size: 0.9rem;
        margin: 0.5rem 0;
      }
      .card__highlights {
        margin: 0 0 0.85rem;
        padding-left: 1.1rem;
        color: var(--rxa-text-muted);
        font-size: 0.85rem;
      }
      .card__highlights li {
        margin-bottom: 0.15rem;
      }
      .card__actions {
        margin-top: auto;
        display: flex;
        gap: 0.5rem;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.35rem 0.8rem;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 600;
        text-decoration: none;
      }
      .btn--primary {
        background: var(--rxa-brand-strong);
        color: #fff;
      }
      .btn--primary:hover {
        background: var(--rxa-brand-strong-hover);
      }
      .btn--ghost {
        border: 1px solid var(--rxa-border-strong);
        color: var(--rxa-text);
      }
      .btn--ghost:hover {
        background: var(--rxa-surface-3);
      }
    `,
  ],
})
export class HomeComponent {
  protected readonly sections: DemoSection[] = [
    {
      title: 'Template',
      link: 'template',
      description:
        'Reactive rendering primitives from @rx-angular/template: directives that render straight from Observables and signals.',
      highlights: [
        'rxLet, rxIf and rxFor with a reactive context',
        'The push pipe and render callbacks',
        'Virtual scrolling and rxVirtualView',
      ],
      docs: 'https://rx-angular.io/docs/packages/template',
    },
    {
      title: 'State',
      link: 'state',
      description:
        'Local and global reactive state with @rx-angular/state: signals, actions and effects without boilerplate.',
      highlights: [
        'rxState() with signals',
        'rxActions: typed action streams',
        'rxEffects: side effects that clean up after themselves',
      ],
      docs: 'https://rx-angular.io/docs/packages/state',
    },
    {
      title: 'CDK',
      link: 'cdk',
      description:
        'Low-level building blocks from @rx-angular/cdk used under the hood by template and state.',
      highlights: [
        'Transformations: immutable array and object helpers',
        'Coercing: one stream from a value or an Observable',
        'RxStrategyProvider and notifications',
      ],
      docs: 'https://rx-angular.io/docs/packages/cdk',
    },
    {
      title: 'Speculative Link',
      link: 'speculative-link',
      description:
        'Route preloading from @rx-angular/speculative-link: a link loads its route when it enters the viewport.',
      highlights: [
        'speculativeLink on the links of lazy routes',
        'preResolve to fetch the data of a route ahead',
        'preload: false to keep a route out',
      ],
      docs: 'https://rx-angular.io/docs/packages/speculative-link',
    },
    {
      title: 'Concepts',
      link: 'concepts',
      description:
        'Fundamental Angular rendering and change-detection behaviors that are good to understand before going reactive.',
      highlights: [
        'Coalescing and scheduling',
        'Views vs embedded views',
        'Zone-patched APIs',
      ],
    },
    {
      title: 'Tutorials',
      link: 'tutorials',
      description:
        'Step-by-step lessons that build up the core RxAngular patterns from scratch.',
      highlights: [
        'Input and output bindings',
        'Global state and side effects',
        'The presenter pattern',
      ],
    },
    {
      title: 'Integrations',
      link: 'integrations',
      description:
        '@rx-angular/state composed with real-world patterns: forms, pagination and drag and drop.',
      highlights: [
        'Dynamic counter (5 state patterns)',
        'Pokémon pagination',
        'Drag and drop',
      ],
    },
  ];
}
