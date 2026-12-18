import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import HomepageShowcase from '@site/src/components/HomepageShowcase';
import Layout from '@theme/Layout';
import clsx from 'clsx';
import React from 'react';
import styles from './index.module.css';

const PACKAGES = [
  'state',
  'template',
  'cdk',
  'isr',
  'eslint-plugin',
  'rebundle',
  'speculative-link',
];

const DESCRIPTION =
  'A reactive toolset for Angular that starts where signals stop: state that turns global, complex, or async, and rendering that stays fast in a zoneless app.';

function HomepageHeader(): React.JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  const demosUrl = String(siteConfig.customFields?.demosUrl ?? '/demos/');
  return (
    <header className={styles.hero}>
      <div className={clsx('container', styles.heroInner)}>
        <img
          className={styles.heroLogo}
          src="img/logo.svg"
          width="88"
          height="88"
          alt="RxAngular"
        />
        <p className={styles.eyebrow}>Smooth rendering, simpler state</p>
        <h1 className={styles.heroTitle}>
          Reactive Angular.{' '}
          <span className={styles.accent}>Without the zone.</span>
        </h1>
        <p className={styles.heroSubtitle}>{DESCRIPTION}</p>
        <div className={styles.heroCtas}>
          <Link className={styles.btnPrimary} to="/docs">
            Start here
          </Link>
          <Link className={styles.btnGhost} to="/docs/concepts">
            Read the concepts
          </Link>
          {/* The demos app is a separate SPA: a full page load, not a route. */}
          <a className={styles.btnGhost} href={demosUrl}>
            Try the demos
          </a>
        </div>
        <nav className={styles.heroPackages} aria-label="Packages">
          {PACKAGES.map((name, i) => (
            <React.Fragment key={name}>
              {i > 0 && <b aria-hidden>{' · '}</b>}
              <a href={`#pkg-${name}`}>{name}</a>
            </React.Fragment>
          ))}
        </nav>
      </div>
    </header>
  );
}

export default function Home(): React.JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout title={siteConfig.title} description={DESCRIPTION}>
      <HomepageHeader />
      <main>
        <HomepageShowcase />
      </main>
    </Layout>
  );
}
