import Link from '@docusaurus/Link';
import clsx from 'clsx';
import React, { useRef } from 'react';
import { useReveal } from './hooks';
import styles from './styles.module.css';

// The current major of each package, the same source the version menu reads.
const { packages: versions } = require('@site/docs-versions') as {
  packages: Record<string, string>;
};

/** Many async sources merge into one state, read back as signals. */
function StateViz(): React.JSX.Element {
  const sources = [
    { label: 'http$', y: 34 },
    { label: 'route$', y: 90 },
    { label: 'socket$', y: 146 },
  ];
  return (
    <svg className={styles.stateViz} viewBox="0 0 520 180" aria-hidden>
      <defs>
        <linearGradient id="rxa-wire" x1="0" x2="1">
          <stop offset="0" className={styles.wireFrom} />
          <stop offset="1" className={styles.wireTo} />
        </linearGradient>
      </defs>
      {sources.map((s, i) => {
        const d = `M92 ${s.y} C 170 ${s.y}, 180 90, 248 90`;
        return (
          <g key={s.label}>
            <text x="8" y={s.y + 4} className={styles.svgLabel}>
              {s.label}
            </text>
            <path d={d} className={styles.wire} stroke="url(#rxa-wire)" />
            <circle r="4" className={styles.pulse} data-tone="in">
              <animateMotion
                dur="2.4s"
                begin={`${i * 0.8}s`}
                repeatCount="indefinite"
                path={d}
                keyPoints="0;1"
                keyTimes="0;1"
                calcMode="spline"
                keySplines="0.4 0 0.2 1"
              />
            </circle>
          </g>
        );
      })}
      <circle cx="278" cy="90" r="34" className={styles.coreHalo} />
      <circle cx="278" cy="90" r="26" className={styles.core} />
      <text x="278" y="94" textAnchor="middle" className={styles.coreLabel}>
        rxState
      </text>
      <path d="M312 90 H 380" className={clsx(styles.wire, styles.wireOut)} />
      <circle r="4" className={styles.pulse} data-tone="out">
        <animateMotion
          dur="0.8s"
          repeatCount="indefinite"
          path="M312 90 H 380"
        />
      </circle>
      <rect
        x="384"
        y="70"
        width="128"
        height="40"
        rx="10"
        className={styles.signalBox}
      />
      <text x="448" y="95" textAnchor="middle" className={styles.signalLabel}>
        .signal('movies')
      </text>
    </svg>
  );
}

/** Rows appear in chunks instead of all at once. */
function ChunkedListViz(): React.JSX.Element {
  return (
    <div className={styles.chunkList} aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <span
          key={i}
          style={{ '--i': Math.floor(i / 2) } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

/** A small, fixed pool of rows recycled across a long list. */
function VirtualViz(): React.JSX.Element {
  return (
    <div className={styles.virtual} aria-hidden>
      <div className={styles.virtualRunway}>
        <div className={styles.virtualRows}>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i}>
              <b>#{(i % 7) * 1427 + 3}</b>
            </span>
          ))}
        </div>
      </div>
      <div className={styles.virtualMeta}>
        <span>
          items <b>10,000</b>
        </span>
        <span>
          in the DOM <b>7</b>
        </span>
      </div>
    </div>
  );
}

/** One directive, four template states. */
function ContextViz(): React.JSX.Element {
  return (
    <div className={styles.context} aria-hidden>
      <div className={styles.contextStage}>
        <div className={styles.ctxSuspense}>
          <i />
          <i />
          <i />
        </div>
        <div className={styles.ctxNext}>
          <b>Dune: Part Two</b>
          <small>★ 8.6 · 166 min</small>
        </div>
        <div className={styles.ctxError}>⚠ Could not load movie</div>
        <div className={styles.ctxComplete}>✓ Stream complete</div>
      </div>
      <div className={styles.contextTabs}>
        <span>suspense</span>
        <span>next</span>
        <span>error</span>
        <span>complete</span>
      </div>
    </div>
  );
}

/** Typed actions in, managed side effects out. */
function ActionsViz(): React.JSX.Element {
  return (
    <pre className={clsx(styles.code, styles.codeSmall)} aria-hidden>
      <code>
        <span className={styles.tkMuted}>// typed UI events</span>
        {'\n'}actions = <span className={styles.tkFn}>rxActions</span>
        {'<{ search: string }>()'};{'\n\n'}
        <span className={styles.tkMuted}>// subscriptions, managed</span>
        {'\n'}
        <span className={styles.tkFn}>rxEffects</span>(({'{'} register {'}'})
        =&gt;
        {'\n'}
        {'  '}
        <span className={styles.tkFn}>register</span>(actions.search$, save));
      </code>
    </pre>
  );
}

/** Cached HTML served instantly, regenerated in the background. */
function IsrViz(): React.JSX.Element {
  return (
    <div className={styles.isr} aria-hidden>
      <div className={styles.isrNode}>
        <span className={styles.isrIcon}>◐</span>
        request
      </div>
      <div className={styles.isrWire}>
        <i />
      </div>
      <div className={clsx(styles.isrNode, styles.isrCache)}>
        <span className={styles.isrIcon}>▤</span>
        cache
        <em className={styles.isrHit}>HIT</em>
      </div>
      <div className={clsx(styles.isrWire, styles.isrWireSlow)}>
        <i />
      </div>
      <div className={styles.isrNode}>
        <span className={clsx(styles.isrIcon, styles.isrSpin)}>↻</span>
        regenerate
      </div>
    </div>
  );
}

/** Many small chunks merge into a few. */
function RebundleViz(): React.JSX.Element {
  return (
    <div className={styles.rebundle} aria-hidden>
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          data-group={i % 4}
          style={
            {
              '--col': i % 8,
              '--row': Math.floor(i / 8),
              '--g': i % 4,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** A lint rule catching a manual change-detection call. */
function LintViz(): React.JSX.Element {
  return (
    <div className={styles.lint} aria-hidden>
      <pre className={clsx(styles.code, styles.codeSmall)}>
        <code>
          <span className={styles.tkMuted}>save() {'{'}</span>
          {'\n'}
          {'  '}this.store.update(form);{'\n'}
          {'  '}
          <span className={styles.squiggle}>this.cdr.detectChanges()</span>;
          {'\n'}
          <span className={styles.tkMuted}>{'}'}</span>
        </code>
      </pre>
      <p className={styles.lintPopover}>
        <b>@rx-angular/no-explicit-change-detection-apis</b>
        Let the framework schedule change detection.
      </p>
    </div>
  );
}

const CDK_CHIPS = [
  'RxStrategyProvider',
  'coerceObservable',
  'coerceAllFactory',
  'insert',
  'update',
  'remove',
  'upsert',
  'toDictionary',
  'patch',
  'rxMaterialize',
  'HydrationTracker',
];

function CdkViz(): React.JSX.Element {
  return (
    <ul className={styles.chips} aria-hidden>
      {CDK_CHIPS.map((chip, i) => (
        <li key={chip} style={{ '--i': i } as React.CSSProperties}>
          {chip}
        </li>
      ))}
    </ul>
  );
}

type Block = {
  pkg: string;
  /** The package the API ships in, when the label names an API. */
  from?: string;
  title: string;
  body: string;
  to: string;
  span: 'wide' | 'third' | 'half';
  Viz: () => React.JSX.Element;
};

const BLOCKS: Block[] = [
  {
    pkg: '@rx-angular/state',
    title: 'Many sources. One state. Read as signals.',
    body: 'Connect HTTP, router and socket streams into one typed container, then read any slice as a signal. Subscriptions clean up with the host.',
    to: '/docs/packages/state/reference/rx-state',
    span: 'wide',
    Viz: StateViz,
  },
  {
    pkg: 'rxFor',
    from: 'template',
    title: 'Lists that never block',
    body: 'Rows render in scheduled chunks, and only the rows that changed re-render.',
    to: '/docs/packages/template/reference/rx-for',
    span: 'third',
    Viz: ChunkedListViz,
  },
  {
    pkg: 'rxVirtualFor',
    from: 'template',
    title: 'Ten thousand rows, a handful of nodes',
    body: 'Virtual scrolling that recycles views and takes layout off the critical path.',
    to: '/docs/concepts/how-virtual-scrolling-works',
    span: 'third',
    Viz: VirtualViz,
  },
  {
    pkg: 'rxLet · rxIf',
    from: 'template',
    title: 'A reactive context, built in',
    body: 'Suspense, error and complete templates for any source, with no boilerplate.',
    to: '/docs/concepts/reactive-context',
    span: 'third',
    Viz: ContextViz,
  },
  {
    pkg: 'rxActions · rxEffects',
    from: 'state',
    title: 'Events in, effects out',
    body: 'Typed UI actions and side effects whose subscriptions are managed for you.',
    to: '/docs/packages/state/how-to/manage-effects',
    span: 'third',
    Viz: ActionsViz,
  },
  {
    pkg: '@rx-angular/isr',
    title: 'Incremental Static Regeneration',
    body: 'Serve cached SSR pages instantly and regenerate them on a schedule or on demand.',
    to: '/docs/packages/isr/',
    span: 'half',
    Viz: IsrViz,
  },
  {
    pkg: '@rx-angular/rebundle',
    title: 'Fewer, smarter chunks',
    body: 'Merges the many small chunks esbuild emits into a few, cutting initial requests.',
    to: '/docs/packages/rebundle/',
    span: 'half',
    Viz: RebundleViz,
  },
  {
    pkg: '@rx-angular/eslint-plugin',
    title: 'Guardrails in your editor',
    body: 'Lint rules that keep an app reactive, zoneless and free of manual change detection.',
    to: '/docs/packages/eslint-plugin/',
    span: 'half',
    Viz: LintViz,
  },
  {
    pkg: '@rx-angular/cdk',
    title: 'The primitives underneath',
    body: 'The scheduler, input coercion, immutable updates, notifications and hydration tracking.',
    to: '/docs/packages/cdk/',
    span: 'half',
    Viz: CdkViz,
  },
];

/** "22.x" → "v22". */
const major = (version: string | undefined) =>
  version ? `v${version.replace(/\.x$/, '')}` : null;

function BlockCard({ block }: { block: Block }): React.JSX.Element {
  const ref = useRef<HTMLLIElement>(null);
  useReveal(ref);
  const { Viz } = block;
  const version = major(
    versions[block.from ?? block.pkg.replace('@rx-angular/', '')],
  );
  return (
    <li ref={ref} className={styles.block} data-span={block.span}>
      <Link className={styles.blockLink} to={block.to}>
        <div className={styles.blockViz}>
          <Viz />
        </div>
        <div className={styles.blockText}>
          <span className={styles.blockMeta}>
            <span className={styles.blockPkg}>{block.pkg}</span>
            {version && (
              <span className={styles.blockVersion}>
                {block.from && `${block.from} `}
                {version}
              </span>
            )}
          </span>
          <span className={styles.blockTitle}>{block.title}</span>
          <span className={styles.blockBody}>{block.body}</span>
        </div>
      </Link>
    </li>
  );
}

export default function BuildingBlocks(): React.JSX.Element {
  return (
    <ul className={styles.bento}>
      {BLOCKS.map((block) => (
        <BlockCard key={block.pkg} block={block} />
      ))}
    </ul>
  );
}
