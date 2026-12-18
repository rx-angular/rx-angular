import type {
  PropSidebar,
  PropSidebarItem,
} from '@docusaurus/plugin-content-docs';
import { usePluginData } from '@docusaurus/useGlobalData';
import { useMemo } from 'react';

interface SiteNavigationData {
  items: PropSidebar;
}

/**
 * A menu that opens onto a single page is one click too many: show that page
 * as a plain link in its place.
 */
const flattenSinglePageCategories = (items: PropSidebar): PropSidebar =>
  items.map((item): PropSidebarItem => {
    if (item.type !== 'category') {
      return item;
    }
    const children = flattenSinglePageCategories(item.items);
    return children.length === 1 && children[0].type === 'link'
      ? children[0]
      : { ...item, items: children };
  });

/**
 * The site-wide sidebar built by the `site-navigation` plugin. Pass the id of
 * the package being read and its sidebar to show the version being read for
 * that package, since the plugin only knows the current versions.
 */
export function useSiteSidebar(
  packageId?: string,
  packageSidebar?: PropSidebar,
): PropSidebar {
  const { items } = usePluginData('site-navigation') as SiteNavigationData;
  return useMemo(() => {
    const sidebar =
      packageId && packageSidebar
        ? items.map((item) =>
            item.type === 'category' &&
            item.customProps?.packageId === packageId
              ? { ...item, items: packageSidebar }
              : item,
          )
        : items;
    return flattenSinglePageCategories(sidebar);
  }, [items, packageId, packageSidebar]);
}
