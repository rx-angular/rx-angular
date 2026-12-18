import contributors from '@site/src/data/contributors.json';
import React from 'react';
import styles from './styles.module.css';

type Contributor = {
  login: string;
  avatarUrl: string;
  profileUrl: string;
  commits: number;
};

const AVATAR_PX = 44;

/**
 * Everyone in GitHub's contributor list, as a compact avatar grid. The list
 * comes from src/data/contributors.json; refresh it with
 * `node apps/docs/scripts/update-contributors.js`.
 */
export default function Contributors(): React.JSX.Element {
  const list = contributors as Contributor[];
  return (
    <>
      <p>
        RxAngular exists thanks to the {list.length} people who have contributed
        code since the start.
      </p>
      <ul className={styles.grid}>
        {list.map((c) => {
          const label = `@${c.login}, ${c.commits} ${c.commits === 1 ? 'commit' : 'commits'}`;
          return (
            <li key={c.login}>
              <a
                className={styles.link}
                href={c.profileUrl}
                target="_blank"
                rel="noopener"
                aria-label={label}
                title={label}
              >
                <img
                  className={styles.avatar}
                  src={`${c.avatarUrl}${c.avatarUrl.includes('?') ? '&' : '?'}s=${AVATAR_PX * 2}`}
                  width={AVATAR_PX}
                  height={AVATAR_PX}
                  alt=""
                  loading="lazy"
                />
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
