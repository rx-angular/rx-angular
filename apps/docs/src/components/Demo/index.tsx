import { useColorMode } from '@docusaurus/theme-common';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import { type DemoEntry, type DemoId, demos } from '@site/src/data/demos';
import React, { useEffect, useRef, useState } from 'react';
import styles from './styles.module.css';

const SOURCE_BASE = 'https://github.com/rx-angular/rx-angular/tree/main/';
const DEFAULT_HEIGHT = 560;

function entry(id: DemoId): DemoEntry {
  const demo: DemoEntry | undefined = demos[id];
  if (!demo) {
    // Fails the build, so a page can't ship with a demo that doesn't exist.
    throw new Error(`Unknown demo "${id}". Add it to src/data/demos.ts.`);
  }
  return demo;
}

/** Where the demos app is served: `/demos/` on the site, or a dev server. */
function useDemosUrl(): string {
  const { siteConfig } = useDocusaurusContext();
  return String(siteConfig.customFields?.demosUrl ?? '/demos/');
}

/**
 * The demos app opened on a demo. It always loads the app shell and passes
 * the route as `?demo=`: a deep link would go through the 404 page on GitHub
 * Pages (see apps/demos/src/index.html).
 */
function demoUrl(
  demosUrl: string,
  route: string,
  params: Record<string, string> = {},
): string {
  const query = Object.entries(params)
    .map(([key, value]) =>
      value ? `${key}=${encodeURIComponent(value)}` : key,
    )
    .join('&');
  return `${demosUrl}?demo=${route}${query ? `&${query}` : ''}`;
}

const sourceUrl = (demo: DemoEntry) => SOURCE_BASE + demo.source;

type DemoProps = {
  /** The demo to show, from src/data/demos.ts. */
  id: DemoId;
  /**
   * Height in pixels before the demo loads; defaults to the demo's own
   * estimate. Once loaded, the frame fits the demo's content.
   */
  height?: number;
};

/**
 * A demo shown inline: the demos app runs it in an iframe that follows the
 * page's color mode. A demo that can't run in the browser shows a link to its
 * source instead. Pages use it without an import, as in `<Demo id="rx-if" />`.
 */
export default function Demo({ id, height }: DemoProps): React.JSX.Element {
  const demo = entry(id);
  const demosUrl = useDemosUrl();

  if (!demo.route) {
    return (
      <div className={styles.demo}>
        <DemoHeader title={demo.title} label="Example">
          <a href={sourceUrl(demo)} target="_blank" rel="noopener noreferrer">
            View source
          </a>
        </DemoHeader>
        {demo.description && (
          <div className={styles.body}>
            <Description text={demo.description} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.demo}>
      <DemoHeader title={demo.title} label="Live demo">
        <a
          href={demoUrl(demosUrl, demo.route, demo.params)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open in demos app
        </a>
        <a href={sourceUrl(demo)} target="_blank" rel="noopener noreferrer">
          View source
        </a>
      </DemoHeader>
      <DemoFrame
        title={demo.title}
        src={(theme) =>
          demoUrl(demosUrl, demo.route!, { ...demo.params, embed: '', theme })
        }
        height={height ?? demo.height ?? DEFAULT_HEIGHT}
      />
    </div>
  );
}

/** A description, with `code` spans as in markdown. */
function Description({ text }: { text: string }): React.JSX.Element {
  return (
    <p>
      {text
        .split('`')
        .map((part, i) =>
          i % 2 ? (
            <code key={i}>{part}</code>
          ) : (
            <React.Fragment key={i}>{part}</React.Fragment>
          ),
        )}
    </p>
  );
}

function DemoHeader({
  title,
  label,
  children,
}: {
  title: string;
  label: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className={styles.header}>
      <span className={styles.label}>{label}</span>
      <span className={styles.title}>{title}</span>
      <span className={styles.links}>{children}</span>
    </div>
  );
}

/**
 * The tallest a demo frame grows; a taller demo scrolls inside it. The
 * tallest embedded demo today, Selections, needs about 1,650px at phone width.
 */
const MAX_HEIGHT = 2000;

/** The message a demo sends when its content changes height. */
function reportedHeight(data: unknown): number | null {
  const message = data as { type?: unknown; height?: unknown } | null;
  return message?.type === 'rxa-demo:height' &&
    typeof message.height === 'number' &&
    message.height > 0
    ? Math.min(Math.ceil(message.height), MAX_HEIGHT)
    : null;
}

/**
 * The iframe. It only renders in the browser, where the color mode is known,
 * and keeps its first URL: a color mode change reaches the demo as a message,
 * so the demo keeps its state instead of reloading. It starts at the demo's
 * estimated height and then takes the height the demo reports.
 */
function DemoFrame({
  title,
  src,
  height,
}: {
  title: string;
  src: (theme: string) => string;
  height: number;
}): React.JSX.Element {
  const isBrowser = useIsBrowser();
  const { colorMode } = useColorMode();
  const frame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);

  useEffect(() => {
    if (isBrowser && url === null) {
      setUrl(src(colorMode));
    }
  }, [isBrowser, url, src, colorMode]);

  useEffect(() => {
    const target = frame.current?.contentWindow;
    if (target && url) {
      target.postMessage(
        { type: 'rxa-demo:theme', mode: colorMode },
        new URL(url, window.location.href).origin,
      );
    }
  }, [colorMode, url]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const reported = reportedHeight(event.data);
      if (reported && event.source === frame.current?.contentWindow) {
        setFitHeight(reported);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return url ? (
    <iframe
      ref={frame}
      className={styles.frame}
      title={`Demo: ${title}`}
      src={url}
      loading="lazy"
      style={{ height: fitHeight ?? height }}
    />
  ) : (
    <div className={styles.placeholder} style={{ height }} />
  );
}

type DemoLinksProps = {
  /** The demos to list, from src/data/demos.ts. */
  ids: DemoId[];
};

/**
 * A list of demos, each linking the demos app and its source. Pages use it
 * without an import, as in `<DemoLinks ids={['rx-for-nested-lists']} />`.
 */
export function DemoLinks({ ids }: DemoLinksProps): React.JSX.Element {
  const demosUrl = useDemosUrl();
  return (
    <ul className={styles.list}>
      {ids.map((id) => {
        const demo = entry(id);
        return (
          <li key={id}>
            {demo.route ? (
              <a
                href={demoUrl(demosUrl, demo.route, demo.params)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {demo.title}
              </a>
            ) : (
              demo.title
            )}{' '}
            <span className={styles.secondary}>
              (
              <a
                href={sourceUrl(demo)}
                target="_blank"
                rel="noopener noreferrer"
              >
                source
              </a>
              )
            </span>
          </li>
        );
      })}
    </ul>
  );
}
