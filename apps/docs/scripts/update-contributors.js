#!/usr/bin/env node
/**
 * Writes src/data/contributors.json: GitHub's contributor list for the
 * repository, bots left out, most commits first.
 *
 *   node apps/docs/scripts/update-contributors.js
 *
 * Set GITHUB_TOKEN to avoid the anonymous API rate limit (60 requests/hour).
 */
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'rx-angular/rx-angular';
const OUT = path.join(__dirname, '..', 'src', 'data', 'contributors.json');

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'rx-angular-docs',
  ...(process.env.GITHUB_TOKEN && {
    Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
  }),
};

async function api(url) {
  const res = await fetch(`https://api.github.com/${url}`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} for ${url}: ${await res.text()}`);
  }
  return res.json();
}

const isBot = (login) => /\[bot\]$|-bot$/i.test(login);

async function main() {
  const contributors = [];
  for (let page = 1; ; page++) {
    const batch = await api(
      `repos/${REPO}/contributors?per_page=100&page=${page}`,
    );
    for (const user of batch) {
      if (user.type !== 'User' || isBot(user.login)) continue;
      contributors.push({
        login: user.login,
        avatarUrl: user.avatar_url,
        profileUrl: user.html_url,
        commits: user.contributions,
      });
    }
    if (batch.length < 100) break;
  }
  contributors.sort(
    (a, b) => b.commits - a.commits || a.login.localeCompare(b.login),
  );

  fs.writeFileSync(OUT, JSON.stringify(contributors, null, 2) + '\n');
  console.log(
    `${contributors.length} contributors → ${path.relative(process.cwd(), OUT)}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
