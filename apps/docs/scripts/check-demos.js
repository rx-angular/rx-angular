// @ts-check
/**
 * Every how-to and reference page of a package shows or links a demo, with
 * `<Demo id="…" />` or `<DemoLinks ids={[…]} />` (see src/data/demos.ts). A
 * page with nothing to run says so in its frontmatter, with the reason:
 *
 *   demo: none # a testing guide, its examples are tests
 *
 * Run with `nx run docs:check-demos`. Checks the current version only: frozen
 * versions keep the pages they shipped with.
 */
const fs = require('fs');
const path = require('path');

const packagesDir = path.join(__dirname, '..', 'packages');
const sections = ['how-to', 'reference'];

/** @param {string} dir @returns {string[]} */
const markdownFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(file);
    return /\.mdx?$/.test(entry.name) ? [file] : [];
  });

const pages = fs
  .readdirSync(packagesDir)
  .flatMap((pkg) =>
    sections
      .map((section) => path.join(packagesDir, pkg, section))
      .filter((dir) => fs.existsSync(dir))
      .flatMap(markdownFiles),
  )
  .sort();

/** @param {string} text */
const frontmatter = (text) => text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';

const missing = pages.filter((file) => {
  const text = fs.readFileSync(file, 'utf8');
  const optedOut = /^demo:\s*none\b/m.test(frontmatter(text));
  const hasDemo = /<Demo\s|<DemoLinks\s/.test(text);
  return !optedOut && !hasDemo;
});

if (missing.length) {
  console.error(
    `These pages neither show nor link a demo. Add <Demo id="…" /> or ` +
      `<DemoLinks ids={[…]} /> (demos are listed in src/data/demos.ts), or ` +
      `set \`demo: none # <reason>\` in the frontmatter:\n`,
  );
  for (const file of missing) {
    console.error(`  ${path.relative(process.cwd(), file)}`);
  }
  process.exit(1);
}

console.log(`All ${pages.length} how-to and reference pages have a demo.`);
