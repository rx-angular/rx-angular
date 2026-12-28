// @ts-check

const {
  toSidebarsProp,
} = require('@docusaurus/plugin-content-docs/lib/props.js');
const docsVersions = require('../docs-versions');

const DOCS_PLUGIN = 'docusaurus-plugin-content-docs';

/** Names of the packages in the sidebar, by package id. */
const packageLabels = {
  state: 'State',
  template: 'Template',
  cdk: 'CDK',
  isr: 'ISR',
  'eslint-plugin': 'ESLint plugin',
  rebundle: 'Rebundle',
  'speculative-link': 'Speculative Link',
};

/**
 * @param {string} label
 * @returns {import('@docusaurus/plugin-content-docs').PropSidebarItem}
 */
const sectionTitle = (label) => ({
  type: 'html',
  value: label,
  className: 'site-nav__section-title',
  defaultStyle: true,
});

/**
 * The sidebar of the version readers land on (the current one) of a docs
 * instance, with hrefs and labels resolved.
 * @param {any} content Loaded content of the docs instance.
 * @param {string} sidebarId
 */
const currentSidebar = (content, sidebarId) => {
  const version = content.loadedVersions.find(
    (/** @type {any} */ v) => v.versionName === 'current',
  );
  return toSidebarsProp(version)[sidebarId] ?? [];
};

/**
 * One sidebar for the whole site: Start here, every package with its full
 * tree, then Learn, Concepts and Demos. The blog is linked from the footer
 * only.
 * Each package's own sidebar is a
 * separate docs instance, so this plugin joins them after all content is
 * loaded and hands the tree to the theme as global data. The theme swaps in the
 * sidebar of the version being read for the package being read (see
 * `src/theme/DocSidebar`).
 * @returns {import('@docusaurus/types').Plugin}
 */
module.exports = function siteNavigationPlugin() {
  return {
    name: 'site-navigation',
    async allContentLoaded({ allContent, actions }) {
      const docs = /** @type {Record<string, any>} */ (allContent[DOCS_PLUGIN]);
      const general = docs.default;

      /** @type {import('@docusaurus/plugin-content-docs').PropSidebarItem[]} */
      const packages = Object.keys(docsVersions.packages).map((id) => {
        const [sidebarId] = Object.keys(
          docs[id].loadedVersions.find(
            (/** @type {any} */ v) => v.versionName === 'current',
          ).sidebars,
        );
        return {
          type: 'category',
          label: packageLabels[id] ?? id,
          collapsed: true,
          collapsible: true,
          customProps: { packageId: id },
          items: currentSidebar(docs[id], sidebarId),
        };
      });

      actions.setGlobalData({
        items: [
          ...currentSidebar(general, 'startHere'),
          sectionTitle('Packages'),
          ...packages,
          sectionTitle('Guides'),
          ...currentSidebar(general, 'learn'),
          ...currentSidebar(general, 'concepts'),
          {
            // `pathname://` links to the Angular demos app (served from the
            // same Pages deployment at /demos/) as a full-page navigation.
            type: 'link',
            label: 'Demos',
            href: 'pathname:///demos/',
          },
        ],
      });
    },
  };
};
