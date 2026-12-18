import Link from '@docusaurus/Link';
import contributors from '@site/src/data/contributors.json';
import React from 'react';
import styles from './styles.module.css';

/** How many avatars the strip shows; phones show fewer (see the CSS). */
const SHOWN = 16;
const AVATAR_PX = 40;

/**
 * The people behind RxAngular: the top contributors as an overlapping avatar
 * row, linking to the full grid on the Contributing page. Reads the same
 * src/data/contributors.json as that grid.
 */
export default function ContributorsStrip(): React.JSX.Element {
  const top = contributors.slice(0, SHOWN);
  return (
    <section className={styles.people} aria-labelledby="people-title">
      <ul className={styles.peopleStack} aria-hidden>
        {top.map((c) => (
          <li key={c.login}>
            <img
              src={`${c.avatarUrl}${c.avatarUrl.includes('?') ? '&' : '?'}s=${AVATAR_PX * 2}`}
              width={AVATAR_PX}
              height={AVATAR_PX}
              alt=""
              loading="lazy"
            />
          </li>
        ))}
      </ul>
      <h3 id="people-title" className={styles.peopleTitle}>
        Built by {contributors.length} contributors.
      </h3>
      <Link
        className={`${styles.inlineLink} ${styles.peopleLink}`}
        to="/contributing#contributors"
      >
        See everyone who helped
      </Link>
    </section>
  );
}
