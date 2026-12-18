import type { PropSidebar } from '@docusaurus/plugin-content-docs';
import { usePluginData } from '@docusaurus/useGlobalData';
import { useMemo } from 'react';

interface SiteNavigationData {
  items: PropSidebar;
}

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
    if (!packageId || !packageSidebar) {
      return items;
    }
    return items.map((item) =>
      item.type === 'category' && item.customProps?.packageId === packageId
        ? { ...item, items: packageSidebar }
        : item,
    );
  }, [items, packageId, packageSidebar]);
}
