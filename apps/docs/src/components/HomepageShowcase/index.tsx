import Link from '@docusaurus/Link';
import React, { useRef } from 'react';
import BuildingBlocks from './BuildingBlocks';
import FrameBudget from './FrameBudget';
import { useReveal } from './hooks';
import PriorityLanes from './PriorityLanes';
import styles from './styles.module.css';

const APIS = [
  'rxState',
  'rxActions',
  'rxEffects',
  'rxFor',
  'rxVirtualFor',
  'rxVirtualView',
  'rxLet',
  'rxIf',
  'RxPush',
  'RxStrategyProvider',
  'provideISR',
  'selectSlice',
  'HydrationTracker',
  'coerceObservable',
];

function Chapter({
  id,
  index,
  kicker,
  title,
  lede,
  children,
}: {
  id?: string;
  index: string;
  kicker: string;
  title: React.ReactNode;
  lede: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref);
  return (
    <div ref={ref} id={id} className={styles.chapter}>
      <header className={styles.chapterHead}>
        <p className={styles.kicker}>
          <span className={styles.kickerIndex}>{index}</span>
          {kicker}
        </p>
        <h3 className={styles.chapterTitle}>{title}</h3>
        <p className={styles.chapterLede}>{lede}</p>
      </header>
      {children}
    </div>
  );
}

function Marquee(): React.JSX.Element {
  // Rendered twice so the loop is seamless; the copy is hidden from readers.
  const row = (hidden: boolean) => (
    <ul className={styles.marqueeRow} aria-hidden={hidden || undefined}>
      {APIS.map((api) => (
        <li key={api}>{api}</li>
      ))}
    </ul>
  );
  return (
    <div className={styles.marquee}>
      <div className={styles.marqueeTrack}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

export default function HomepageShowcase(): React.JSX.Element {
  return (
    <section className={styles.showcase} aria-labelledby="showcase-title">
      <div className={styles.backdrop} aria-hidden />
      <div className={styles.inner}>
        <header className={styles.head}>
          <p className={styles.eyebrow}>Under the hood</p>
          <h2 id="showcase-title" className={styles.title}>
            Angular knows <em>what</em> to render.
            <br />
            <span className={styles.titleAccent}>RxAngular knows when.</span>
          </h2>
          <p className={styles.lede}>
            A scheduler that respects the frame budget, priorities that put the
            user first, and reactive building blocks for state, templates, SSR
            and builds.
          </p>
        </header>

        <Chapter
          index="01"
          kicker="Concurrent scheduling"
          title="Render without blocking the main thread."
          lede={
            <>
              The browser has one thread for rendering, input and paint. Watch
              what a large re-render does to it, then switch to concurrent
              rendering. Or click the button while it renders.
            </>
          }
        >
          <FrameBudget />
        </Chapter>

        <Chapter
          index="02"
          kicker="Render strategies"
          title="Five priorities. Urgent work goes first."
          lede={
            <>
              Every strategy carries a render deadline. Past it, the remaining
              work flushes in one go, so low-priority work still finishes.{' '}
              <Link to="/docs/concepts/concurrent-scheduling">
                How the frame budget works
              </Link>
            </>
          }
        >
          <PriorityLanes />
        </Chapter>

        <Chapter
          id="building-blocks"
          index="03"
          kicker="Building blocks"
          title="Pick the piece you need."
          lede="Six packages, each installed on its own. All of them are strongly typed and tree-shakable, so you ship only what you import."
        >
          <BuildingBlocks />
        </Chapter>
      </div>
      <Marquee />
    </section>
  );
}
