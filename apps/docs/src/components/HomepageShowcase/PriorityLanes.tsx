import Link from '@docusaurus/Link';
import React, { useRef, useState } from 'react';
import { useInView } from './hooks';
import styles from './styles.module.css';

type Strategy = {
  name: string;
  priority: number;
  deadline: string;
  /** Where the render deadline sits on the lane, in percent. */
  deadlineAt: number | null;
  example: string;
  detail: string;
  /** Seconds for one chunk to cross the lane. */
  pace: number;
  chunks: number;
};

const STRATEGIES: Strategy[] = [
  {
    name: 'immediate',
    priority: 1,
    deadline: '−1 ms',
    deadlineAt: 2,
    example: 'A tooltip on hover',
    detail:
      'Already past its deadline when scheduled, so it flushes at once instead of chunking. Keep the work tiny.',
    pace: 1.4,
    chunks: 0,
  },
  {
    name: 'userBlocking',
    priority: 2,
    deadline: '250 ms',
    deadlineAt: 22,
    example: 'A dropdown that opens on click',
    detail:
      'Critical, lightweight DOM work that the user is waiting for. Lands quickly, still yields when it can.',
    pace: 2.2,
    chunks: 3,
  },
  {
    name: 'normal',
    priority: 3,
    deadline: '5 s',
    deadlineAt: 58,
    example: 'Rendering a data list',
    detail:
      'The default. Heavy work the user can see, chunked across frames so lists render without blocking.',
    pace: 3.4,
    chunks: 5,
  },
  {
    name: 'low',
    priority: 4,
    deadline: '10 s',
    deadlineAt: 80,
    example: 'Lazy-loading a popup',
    detail:
      'Work that is not the focus of the interaction. It steps aside for anything more urgent.',
    pace: 5,
    chunks: 4,
  },
  {
    name: 'idle',
    priority: 5,
    deadline: 'none',
    deadlineAt: null,
    example: 'A background sync',
    detail:
      'Runs only when the thread would otherwise sit idle, with no deadline that could force a flush.',
    pace: 7.5,
    chunks: 3,
  },
];

export default function PriorityLanes(): React.JSX.Element {
  const [active, setActive] = useState(2);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const current = STRATEGIES[active];

  return (
    <div
      ref={ref}
      className={styles.lanes}
      data-running={inView ? 'true' : 'false'}
    >
      <div
        className={styles.laneList}
        role="group"
        aria-label="Render strategies"
      >
        {STRATEGIES.map((s, index) => (
          <button
            key={s.name}
            type="button"
            aria-pressed={index === active}
            className={styles.lane}
            onClick={() => setActive(index)}
            style={
              {
                '--pace': `${s.pace}s`,
                // Higher priority, stronger accent.
                '--strength': `${1 - index * 0.17}`,
                // Chunks travel up to the deadline; idle runs the whole lane.
                '--end': `${(s.deadlineAt ?? 100) - 12}%`,
              } as React.CSSProperties
            }
          >
            <span className={styles.lanePriority}>P{s.priority}</span>
            <span className={styles.laneName}>{s.name}</span>
            <span className={styles.laneTrack} aria-hidden>
              {Array.from({ length: s.chunks }, (_, i) => (
                <span
                  key={i}
                  className={styles.laneChunk}
                  style={
                    {
                      '--delay': `${(-s.pace * i) / s.chunks}s`,
                      // Where the chunk rests when motion is reduced.
                      '--rest': `${(((s.deadlineAt ?? 100) - 12) * (i + 0.5)) / s.chunks}%`,
                    } as React.CSSProperties
                  }
                />
              ))}
              {s.deadlineAt !== null && (
                <>
                  <span
                    className={styles.laneFlush}
                    style={{ left: `calc(${s.deadlineAt}% + 3px)` }}
                  />
                  <span
                    className={styles.laneDeadline}
                    style={{ left: `${s.deadlineAt}%` }}
                  />
                </>
              )}
            </span>
            <span className={styles.laneDeadlineLabel}>{s.deadline}</span>
          </button>
        ))}
        <p className={styles.laneCaption}>
          <i aria-hidden />
          chunks yield between frames
          <i aria-hidden data-kind="deadline" /> deadline: the rest flushes at
          once
        </p>
      </div>

      <div className={styles.laneDetail}>
        <p className={styles.laneDetailKicker}>
          Priority {current.priority} · deadline {current.deadline}
        </p>
        <p className={styles.laneDetailTitle} aria-live="polite">
          {current.example}
        </p>
        <p className={styles.laneDetailBody}>{current.detail}</p>
        <pre className={styles.code}>
          <code>
            <span className={styles.tkTag}>&lt;li</span>{' '}
            <span className={styles.tkAttr}>*rxFor</span>=
            <span className={styles.tkStr}>
              "let row of rows;{'\n'}
              {'      '}strategy: '
              <b className={styles.tkHot}>{current.name}</b>'"
            </span>
            <span className={styles.tkTag}>&gt;</span>
            {'\n'}
            {'  '}
            {'{{ row.name }}'}
            {'\n'}
            <span className={styles.tkTag}>&lt;/li&gt;</span>
            {'\n\n'}
            <span className={styles.tkMuted}>// or schedule any work</span>
            {'\n'}
            strategies.<span className={styles.tkFn}>schedule</span>(work, {'{'}
            {'\n'}
            {'  '}strategy:{' '}
            <span className={styles.tkStr}>
              '<b className={styles.tkHot}>{current.name}</b>'
            </span>
            ,{'\n'}
            {'}'});
          </code>
        </pre>
        <Link
          className={styles.inlineLink}
          to="/docs/packages/cdk/reference/concurrent-strategies"
        >
          All five strategies →
        </Link>
      </div>
    </div>
  );
}
