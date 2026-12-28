import Link from '@docusaurus/Link';
import clsx from 'clsx';
import React, { useEffect, useRef } from 'react';
import { useInView } from './hooks';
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

/** The same diagram stacked top to bottom, so its labels stay legible on phones. */
function StateVizTall(): React.JSX.Element {
  const sources = [
    { label: 'http$', x: 50 },
    { label: 'route$', x: 160 },
    { label: 'socket$', x: 270 },
  ];
  return (
    <svg className={styles.stateVizTall} viewBox="0 0 320 250" aria-hidden>
      <defs>
        <linearGradient id="rxa-wire-tall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className={styles.wireFrom} />
          <stop offset="1" className={styles.wireTo} />
        </linearGradient>
      </defs>
      {sources.map((s, i) => {
        const d = `M${s.x} 30 C ${s.x} 70, 160 60, 160 96`;
        return (
          <g key={s.label}>
            <text
              x={s.x}
              y="16"
              textAnchor="middle"
              className={styles.svgLabel}
            >
              {s.label}
            </text>
            <path d={d} className={styles.wire} stroke="url(#rxa-wire-tall)" />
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
      <circle cx="160" cy="126" r="34" className={styles.coreHalo} />
      <circle cx="160" cy="126" r="27" className={styles.core} />
      <text x="160" y="130" textAnchor="middle" className={styles.coreLabel}>
        rxState
      </text>
      <path d="M160 160 V 192" className={clsx(styles.wire, styles.wireOut)} />
      <circle r="4" className={styles.pulse} data-tone="out">
        <animateMotion
          dur="0.8s"
          repeatCount="indefinite"
          path="M160 160 V 192"
        />
      </circle>
      <rect
        x="84"
        y="196"
        width="152"
        height="40"
        rx="10"
        className={styles.signalBox}
      />
      <text x="160" y="221" textAnchor="middle" className={styles.signalLabel}>
        .signal('movies')
      </text>
    </svg>
  );
}

function StateVizBoth(): React.JSX.Element {
  return (
    <>
      <StateViz />
      <StateVizTall />
    </>
  );
}

/** Small stroke icons, one set for every visual. */
const ICONS = {
  request: 'M4 12h12M12 6l6 6-6 6',
  cache:
    'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  regenerate:
    'M20 11a8 8 0 0 0-14.3-4.9L4 8m0-4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16m0 4v-4h-4',
  warning: 'M12 3 2 20h20L12 3Zm0 6v5m0 3v.5',
  check: 'M4 12.5 9 17.5 20 6.5',
} as const;

function Icon({
  name,
  className,
}: {
  name: keyof typeof ICONS;
  className?: string;
}): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      className={clsx(styles.icon, className)}
      aria-hidden
    >
      <path d={ICONS[name]} />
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
          <small>2024 · 166 min</small>
        </div>
        <div className={styles.ctxError}>
          <Icon name="warning" /> Could not load movie
        </div>
        <div className={styles.ctxComplete}>
          <Icon name="check" /> Stream complete
        </div>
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
        {'\n'}actions ={'\n'}
        {'  '}
        <span className={styles.tkFn}>rxActions</span>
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
        <Icon name="request" className={styles.isrIcon} />
        request
      </div>
      <div className={styles.isrWire}>
        <i />
      </div>
      <div className={clsx(styles.isrNode, styles.isrCache)}>
        <Icon name="cache" className={styles.isrIcon} />
        cache
        <em className={styles.isrHit}>HIT</em>
      </div>
      <div className={clsx(styles.isrWire, styles.isrWireSlow)}>
        <i />
      </div>
      <div className={styles.isrNode}>
        <Icon
          name="regenerate"
          className={clsx(styles.isrIcon, styles.isrSpin)}
        />
        regenerate
      </div>
    </div>
  );
}

/** Sixteen small chunks merge into four 2×2 ones. */
function RebundleViz(): React.JSX.Element {
  return (
    <div className={styles.rebundle} aria-hidden>
      {Array.from({ length: 16 }, (_, i) => {
        const col = i % 8;
        const row = Math.floor(i / 8);
        const group = i % 4;
        // Each group's four members take one quadrant of a 2×2 tile.
        const member = Math.floor(i / 4);
        const tx = group * 64 + (member % 2 ? 28 : 4) - col * 31;
        const ty = (member >= 2 ? 28 : 4) - row * 31;
        return (
          <span
            key={i}
            style={
              {
                top: row * 31 + 20,
                left: col * 31 + 3,
                '--g': group,
                '--tx': `${tx}px`,
                '--ty': `${ty}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

/** A viewport moves down a list of links; each link it reaches loads its route. */
function SpeculativeLinkViz(): React.JSX.Element {
  return (
    <div className={styles.specLink} aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <span key={i} data-late={i > 1 ? 'true' : undefined}>
          <i />
          <b />
        </span>
      ))}
      <em />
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
  /** The API name inside a package group, or the package name in "More packages". */
  pkg: string;
  title: string;
  body: string;
  to: string;
  span: 'wide' | 'third' | 'half';
  Viz: () => React.JSX.Element;
};

type Group = {
  /** Package folder name; also the anchor the hero links to. Null for the mixed group. */
  id: 'state' | 'template' | null;
  name: string;
  blurb: string;
  blocks: Block[];
};

const GROUPS: Group[] = [
  {
    id: 'state',
    name: '@rx-angular/state',
    blurb: 'Reactive state, actions and effects, read as signals.',
    blocks: [
      {
        pkg: 'rxState',
        title: 'Many sources. One state. Read as signals.',
        body: 'Connect HTTP, router and socket streams into one typed container, then read any slice as a signal. Subscriptions clean up with the host.',
        to: '/docs/packages/state/reference/rx-state',
        span: 'wide',
        Viz: StateVizBoth,
      },
      {
        pkg: 'rxActions · rxEffects',
        title: 'Events in, effects out',
        body: 'Typed UI actions and side effects whose subscriptions are managed for you.',
        to: '/docs/packages/state/how-to/manage-effects',
        span: 'third',
        Viz: ActionsViz,
      },
    ],
  },
  {
    id: 'template',
    name: '@rx-angular/template',
    blurb: 'Directives that render on a frame budget.',
    blocks: [
      {
        pkg: 'rxFor',
        title: 'Lists that never block',
        body: 'Rows render in scheduled chunks, and only the rows that changed re-render.',
        to: '/docs/packages/template/reference/rx-for',
        span: 'third',
        Viz: ChunkedListViz,
      },
      {
        pkg: 'rxVirtualFor',
        title: 'Ten thousand rows, a handful of nodes',
        body: 'Virtual scrolling that recycles views and takes layout off the critical path.',
        to: '/docs/concepts/how-virtual-scrolling-works',
        span: 'third',
        Viz: VirtualViz,
      },
      {
        pkg: 'rxLet · rxIf',
        title: 'A reactive context, built in',
        body: 'Suspense, error and complete templates for any source, with no boilerplate.',
        to: '/docs/concepts/reactive-context',
        span: 'third',
        Viz: ContextViz,
      },
    ],
  },
  {
    id: null,
    name: 'More packages',
    blurb: 'Each solves one job and installs on its own.',
    blocks: [
      {
        pkg: '@rx-angular/cdk',
        title: 'The primitives underneath',
        body: 'The scheduler, input coercion, immutable updates, notifications and hydration tracking.',
        to: '/docs/packages/cdk/',
        span: 'half',
        Viz: CdkViz,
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
        pkg: '@rx-angular/eslint-plugin',
        title: 'Guardrails in your editor',
        body: 'Lint rules that keep an app reactive, zoneless and free of manual change detection.',
        to: '/docs/packages/eslint-plugin/',
        span: 'third',
        Viz: LintViz,
      },
      {
        pkg: '@rx-angular/rebundle',
        title: 'Fewer, smarter chunks',
        body: 'Merges the many small chunks esbuild emits into a few, cutting initial requests.',
        to: '/docs/packages/rebundle/',
        span: 'third',
        Viz: RebundleViz,
      },
      {
        pkg: '@rx-angular/speculative-link',
        title: 'Routes that load before the click',
        body: 'A link in the viewport preloads its lazy route and prefetches its data, so the navigation is instant.',
        to: '/docs/packages/speculative-link/',
        span: 'third',
        Viz: SpeculativeLinkViz,
      },
    ],
  },
];

/** "22.x" → "v22". */
const major = (version: string | undefined) =>
  version ? `v${version.replace(/\.x$/, '')}` : null;

/** Version label for a package name: "@rx-angular/isr" → "v22". */
const versionOf = (pkg: string) =>
  pkg.startsWith('@rx-angular/')
    ? major(versions[pkg.replace('@rx-angular/', '')])
    : null;

function BlockCard({
  block,
  fill,
}: {
  block: Block;
  /** Fills the row when it would sit alone in a two-column grid. */
  fill: boolean;
}): React.JSX.Element {
  const { Viz } = block;
  const version = versionOf(block.pkg);
  return (
    <li
      id={version ? `pkg-${block.pkg.replace('@rx-angular/', '')}` : undefined}
      className={styles.block}
      data-span={block.span}
      data-fill={fill ? 'true' : undefined}
    >
      <Link className={styles.blockLink} to={block.to}>
        <div className={styles.blockViz}>
          <Viz />
        </div>
        <div className={styles.blockText}>
          <span className={styles.blockMeta}>
            <span className={styles.blockPkg}>{block.pkg}</span>
            {version && <span className={styles.blockVersion}>{version}</span>}
          </span>
          <span className={styles.blockTitle}>
            {block.title}
            <span className={styles.blockArrow} aria-hidden>
              {' →'}
            </span>
          </span>
          <span className={styles.blockBody}>{block.body}</span>
        </div>
      </Link>
    </li>
  );
}

/** Columns a card takes in the two-column grid. */
const twoColSpan = (block: Block) => (block.span === 'wide' ? 2 : 1);

function BlockGroup({ group }: { group: Group }): React.JSX.Element {
  const headId = `pkg-${group.id ?? 'more'}`;
  const version = group.id ? versionOf(group.name) : null;
  const used = group.blocks.reduce((sum, b) => sum + twoColSpan(b), 0);
  return (
    <section className={styles.group} aria-labelledby={headId}>
      <header className={styles.groupHead}>
        <h4
          id={headId}
          className={styles.groupName}
          data-package={group.id ? 'true' : undefined}
        >
          {group.name}
        </h4>
        {version && <span className={styles.blockVersion}>{version}</span>}
        <p className={styles.groupBlurb}>{group.blurb}</p>
      </header>
      <ul className={styles.bento}>
        {group.blocks.map((block, i) => (
          <BlockCard
            key={block.pkg}
            block={block}
            fill={used % 2 === 1 && i === group.blocks.length - 1}
          />
        ))}
      </ul>
    </section>
  );
}

export default function BuildingBlocks(): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const running = useInView(ref);

  // CSS pauses the card animations off screen; SVG motion needs a call.
  useEffect(() => {
    ref.current?.querySelectorAll('svg').forEach((svg) => {
      if (running) svg.unpauseAnimations();
      else svg.pauseAnimations();
    });
  }, [running]);

  return (
    <div
      ref={ref}
      className={styles.groups}
      data-running={running ? 'true' : 'false'}
    >
      {GROUPS.map((group) => (
        <BlockGroup key={group.name} group={group} />
      ))}
    </div>
  );
}
