import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import HomepageShowcase from '@site/src/components/HomepageShowcase';
import Layout from '@theme/Layout';
import clsx from 'clsx';
import React from 'react';
import styles from './index.module.css';

function HomepageHeader(): React.JSX.Element {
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
          <span className={styles.grad}>Without the zone.</span>
        </h1>
        <p className={styles.heroSubtitle}>
          A reactive toolset for Angular that starts where signals stop: state
          that turns global, complex, or async, and rendering that stays fast in
          a zoneless app.
        </p>
        <div className={styles.heroCtas}>
          <Link className={styles.btnPrimary} to="/docs">
            Start here
          </Link>
          <Link className={styles.btnGhost} to="/docs/concepts">
            Read the concepts
          </Link>
        </div>
        <a className={styles.heroPackages} href="#building-blocks">
          state <b>·</b> template <b>·</b> cdk <b>·</b> isr <b>·</b>{' '}
          eslint-plugin <b>·</b> rebundle
        </a>
      </div>
    </header>
  );
}

export default function Home(): React.JSX.Element {
  const { siteConfig } = useDocusaurusContext();
  return (
    <Layout title={siteConfig.title} description={siteConfig.tagline}>
      <HomepageHeader />
      <main>
        <HomepageShowcase />
      </main>
    </Layout>
  );
}
