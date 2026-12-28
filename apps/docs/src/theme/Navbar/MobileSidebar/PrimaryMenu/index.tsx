import React from 'react';
import clsx from 'clsx';
import { useLocation } from '@docusaurus/router';
import { useActivePlugin } from '@docusaurus/plugin-content-docs/client';
import { ThemeClassNames, useThemeConfig } from '@docusaurus/theme-common';
import {
  useNavbarMobileSidebar,
  useNavbarSecondaryMenu,
} from '@docusaurus/theme-common/internal';
import DocSidebarItems from '@theme/DocSidebarItems';
import NavbarItem, { type Props as NavbarItemConfig } from '@theme/NavbarItem';
import { useSiteSidebar } from '@site/src/components/SiteNavigation/useSiteSidebar';

/** The site-wide sidebar, as the docs pages show it. */
function SiteSidebarMenu(): React.ReactNode {
  const mobileSidebar = useNavbarMobileSidebar();
  const { pathname } = useLocation();
  const sidebar = useSiteSidebar();
  return (
    <ul className={clsx(ThemeClassNames.docs.docSidebarMenu, 'menu__list')}>
      <DocSidebarItems
        items={sidebar}
        activePath={pathname}
        onItemClick={(item) => {
          if (item.type === 'link' || (item.type === 'category' && item.href)) {
            mobileSidebar.toggle();
          }
        }}
        level={1}
      />
    </ul>
  );
}

/**
 * The main panel of the phone menu: the site-wide sidebar, then the navbar
 * items on the right (version, GitHub). The items on the left lead into the
 * docs, which the sidebar above them already does.
 *
 * A docs page shows that sidebar in the menu's other panel, the one the menu
 * opens on. "Back to main menu" there leads to the navbar items alone, so the
 * sidebar isn't listed twice.
 */
export default function NavbarMobilePrimaryMenu(): React.ReactNode {
  const mobileSidebar = useNavbarMobileSidebar();
  // The blog fills the other panel too, with its posts: only a docs page
  // fills it with the sidebar.
  const onDocsPage = Boolean(useActivePlugin());
  const otherPanelFilled = Boolean(useNavbarSecondaryMenu().content);
  const sidebarInOtherPanel = onDocsPage && otherPanelFilled;
  const navbarItems = (
    useThemeConfig().navbar.items as NavbarItemConfig[]
  ).filter((item) => item.position !== 'left');
  return (
    <>
      {!sidebarInOtherPanel && <SiteSidebarMenu />}
      <ul
        className={clsx(
          'menu__list',
          !sidebarInOtherPanel && 'site-nav__navbar-items',
        )}
      >
        {navbarItems.map((item, i) => (
          <NavbarItem
            mobile
            {...item}
            onClick={() => mobileSidebar.toggle()}
            key={i}
          />
        ))}
      </ul>
    </>
  );
}
