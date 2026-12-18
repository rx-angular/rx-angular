import React from 'react';
import DocSidebar from '@theme-original/DocSidebar';
import type DocSidebarType from '@theme/DocSidebar';
import type { WrapperProps } from '@docusaurus/types';
import { useActivePlugin } from '@docusaurus/plugin-content-docs/client';
import { useSiteSidebar } from '@site/src/components/SiteNavigation/useSiteSidebar';

type Props = WrapperProps<typeof DocSidebarType>;

/**
 * Shows the whole site in the sidebar (every package, Learn, Concepts, Blog,
 * Demos) instead of only the sidebar of the section being read. The package
 * being read keeps the sidebar of the version being read.
 */
export default function DocSidebarWrapper(props: Props): React.ReactNode {
  const pluginId = useActivePlugin()?.pluginId;
  const packageId = pluginId && pluginId !== 'default' ? pluginId : undefined;
  const sidebar = useSiteSidebar(packageId, props.sidebar);
  return <DocSidebar {...props} sidebar={sidebar} />;
}
