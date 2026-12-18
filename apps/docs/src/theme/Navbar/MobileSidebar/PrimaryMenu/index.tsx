import React from 'react';
import clsx from 'clsx';
import { useLocation } from '@docusaurus/router';
import { ThemeClassNames, useThemeConfig } from '@docusaurus/theme-common';
import { useNavbarMobileSidebar } from '@docusaurus/theme-common/internal';
import DocSidebarItems from '@theme/DocSidebarItems';
import NavbarItem, { type Props as NavbarItemConfig } from '@theme/NavbarItem';
import { useSiteSidebar } from '@site/src/components/SiteNavigation/useSiteSidebar';

/**
 * The phone menu on pages without a docs sidebar (home, blog): the same
 * site-wide sidebar as the docs pages, then the navbar items on the right
 * (version, GitHub). The items on the left lead into the docs, which the
 * sidebar above them already does.
 */
export default function NavbarMobilePrimaryMenu(): React.ReactNode {
  const mobileSidebar = useNavbarMobileSidebar();
  const { pathname } = useLocation();
  const sidebar = useSiteSidebar();
  const navbarItems = (
    useThemeConfig().navbar.items as NavbarItemConfig[]
  ).filter((item) => item.position !== 'left');
  return (
    <>
      <ul className={clsx(ThemeClassNames.docs.docSidebarMenu, 'menu__list')}>
        <DocSidebarItems
          items={sidebar}
          activePath={pathname}
          onItemClick={(item) => {
            if (
              item.type === 'link' ||
              (item.type === 'category' && item.href)
            ) {
              mobileSidebar.toggle();
            }
          }}
          level={1}
        />
      </ul>
      <ul className="menu__list site-nav__navbar-items">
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
