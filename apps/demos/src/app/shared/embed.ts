import { InjectionToken } from '@angular/core';
import type { ThemeMode } from './theme.service';

/**
 * Embed mode: the docs site shows a single demo inline in an iframe, loaded
 * from `<base>?demo=<route>&embed&theme=<light|dark>` (index.html rewrites the
 * `demo` param into the route before Angular boots). Embedded, the app renders
 * only the routed demo, without the side nav, header or docs links.
 *
 * The flags are read once, when this module loads, because navigation inside
 * the iframe drops the query string.
 */
const params =
  typeof location === 'undefined'
    ? new URLSearchParams()
    : new URLSearchParams(location.search);

const embedded = params.has('embed');
const theme = params.get('theme');

/** Whether the app runs embedded in a docs page. */
export const EMBEDDED = new InjectionToken<boolean>('EMBEDDED', {
  providedIn: 'root',
  factory: () => embedded,
});

/** The theme the embedding page asked for, if any. */
export const EMBED_THEME: ThemeMode | null =
  embedded && (theme === 'dark' || theme === 'light') ? theme : null;

/** Whether the app runs embedded in a docs page. */
export const IS_EMBEDDED = embedded;

/** The message the docs page sends when its color mode changes. */
export interface EmbedThemeMessage {
  type: 'rxa-demo:theme';
  mode: ThemeMode;
}

export function isEmbedThemeMessage(data: unknown): data is EmbedThemeMessage {
  const message = data as Partial<EmbedThemeMessage> | null;
  return (
    !!message &&
    message.type === 'rxa-demo:theme' &&
    (message.mode === 'dark' || message.mode === 'light')
  );
}

/**
 * The message the demo sends to the docs page whenever its content changes
 * height, so the iframe can fit the demo instead of scrolling inside it.
 */
export interface EmbedHeightMessage {
  type: 'rxa-demo:height';
  height: number;
}
