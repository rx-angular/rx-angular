import Link from '@docusaurus/Link';
import React, { useEffect, useRef, useState } from 'react';
import BuildingBlocks from './BuildingBlocks';
import ContributorsStrip from './ContributorsStrip';
import FrameBudget from './FrameBudget';
import PriorityLanes from './PriorityLanes';
import styles from './styles.module.css';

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
  return (
    <div id={id} className={styles.chapter}>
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

const INSTALL = 'npm install @rx-angular/template';

/** Copies with the Clipboard API, or selects the text and uses the older copy command where that API is blocked. */
async function copyText(
  text: string,
  node: HTMLElement | null,
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!node) return false;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return document.execCommand('copy');
  }
}

function InstallCommand(): React.JSX.Element {
  const commandRef = useRef<HTMLSpanElement>(null);
  const [label, setLabel] = useState<'Copy' | 'Copied' | 'Press ⌘C'>('Copy');
  useEffect(() => {
    if (label === 'Copy') return;
    const id = window.setTimeout(() => setLabel('Copy'), 2500);
    return () => window.clearTimeout(id);
  }, [label]);
  return (
    <div className={styles.install}>
      <code>
        <span aria-hidden>$ </span>
        <b ref={commandRef}>{INSTALL}</b>
      </code>
      <button
        type="button"
        className={styles.copyButton}
        onClick={() => {
          void copyText(INSTALL, commandRef.current).then((ok) =>
            setLabel(ok ? 'Copied' : 'Press ⌘C'),
          );
        }}
      >
        <span aria-live="polite">{label}</span>
      </button>
    </div>
  );
}

export default function HomepageShowcase(): React.JSX.Element {
  return (
    <section className={styles.showcase} aria-labelledby="showcase-title">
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
              Every strategy except idle carries a render deadline. Past it, the
              remaining work flushes in one go, so low-priority work still
              finishes.{' '}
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
          lede="Eight building blocks from six packages. Each package installs on its own, is strongly typed and tree-shakable, so you ship only what you import."
        >
          <BuildingBlocks />
        </Chapter>

        <section className={styles.end} aria-labelledby="start-title">
          <h3 id="start-title" className={styles.chapterTitle}>
            Start with one package.
          </h3>
          <p className={styles.chapterLede}>
            The scheduled directives on this page come from{' '}
            <code>@rx-angular/template</code>. Every other package installs the
            same way.
          </p>
          <InstallCommand />
          <div className={styles.endActions}>
            <Link className={styles.endButton} data-primary="true" to="/docs">
              Start here
            </Link>
            <Link className={styles.endButton} to="/docs/concepts">
              Read the concepts
            </Link>
          </div>
        </section>

        <ContributorsStrip />
      </div>
    </section>
  );
}
