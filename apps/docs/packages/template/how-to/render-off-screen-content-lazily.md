---
title: 'How to render off-screen content lazily with RxVirtualView'
package: template
sidebar_label: 'Lazy content with RxVirtualView'
sidebar_position: 4
tags: [template, guides]
---

# How to render off-screen content lazily with RxVirtualView

:::info Developer preview

`RxVirtualView` is under developer preview. It won't follow semver.

:::

**Goal.** Keep a long page of heavy items fast, such as a dashboard of charts, a
product or movie grid, or a feed of widgets. Without help, the browser builds
and updates every item, even the ones far below the view. `RxVirtualView`
renders an item's content only while the item is in view, and a light
placeholder of the same size while it is not.

Use it when the items differ in size or layout. For a long list of rows, use
[`rxVirtualFor`](./virtual-scroll-recipes.md) instead: it removes off-screen
rows completely.

## How it helps

- **Less DOM and fewer components.** An item out of view keeps only its
  placeholder. In the demo below, 300 movie cards make about 2,100 elements
  when all of them render. With `RxVirtualView` they make about 1,200, and only
  the few cards in view have a poster and text.
- **Smooth scrolling.** Content and placeholders render through the
  [concurrent strategies](/docs/concepts/concurrent-scheduling), so the
  browser spreads the work over frames instead of blocking one.
- **Quick return.** A card that leaves the view is cached, not destroyed. When
  it comes back, its view is inserted again, with its state. The cache keeps
  the 20 most recent contents by default (`cache.contentCacheSize`).

## Step 1: Add the observer to the scrolling element

Import the four directives and put `rxVirtualViewObserver` on the element that
scrolls. Its visible area decides which items render. Every `rxVirtualView`
needs an observer as an ancestor, or it throws.

```typescript
import { RxVirtualView, RxVirtualViewContent, RxVirtualViewObserver, RxVirtualViewPlaceholder } from '@rx-angular/template/virtual-view';

@Component({
  selector: 'app-movie-grid',
  imports: [RxVirtualViewObserver, RxVirtualView, RxVirtualViewContent, RxVirtualViewPlaceholder, MovieCardComponent],
  templateUrl: './movie-grid.component.html',
})
export class MovieGridComponent {
  readonly movies = input.required<Movie[]>();
}
```

If the page itself scrolls, not a box inside it, observe the browser viewport
with `[root]="null"`:

```html
<main rxVirtualViewObserver [root]="null">
  <!-- the items -->
</main>
```

## Step 2: Split each item into content and placeholder

Put `rxVirtualView` on each item's host element. Inside it, mark the heavy part
with `*rxVirtualViewContent` and the light stand-in with
`*rxVirtualViewPlaceholder`:

<!-- prettier-ignore -->
```html
<div class="grid" rxVirtualViewObserver>
  @for (movie of movies(); track movie.id) {
    <div class="slot" rxVirtualView>
      <!-- the full card, only while it is in view -->
      <app-movie-card *rxVirtualViewContent [movie]="movie" />
      <!-- a light box of the same size while it is not -->
      <div *rxVirtualViewPlaceholder class="card-placeholder"></div>
    </div>
  }
</div>
```

Keep the placeholder cheap: a box, maybe a title. If it costs as much as the
content, nothing is saved.

## Step 3: Keep the size while the placeholder shows

When an item swaps its content for a smaller placeholder, everything below it
moves, and the scroll position jumps. Give the placeholder the size of the
content. Choose one of these:

- **Fixed sizes.** If the items have a known size, give the content and the
  placeholder the same size in CSS. The movie grid in the demo does this.
- **The measured size.** After the content renders once, the host has the CSS
  variables `--rx-vw-h` and `--rx-vw-w` with its measured height and width.
  Use them with a fallback for items that have not rendered yet:

  ```css
  .card-placeholder {
    min-height: var(--rx-vw-h, 200px);
  }
  ```

- **`keepLastKnownSize`.** Let the directive set the measured `min-height` and
  `min-width` on the host while the placeholder shows:

  ```html
  <div class="slot" rxVirtualView [keepLastKnownSize]="true">
    <app-chart-card *rxVirtualViewContent [card]="card" />
    <div *rxVirtualViewPlaceholder class="card-placeholder"></div>
  </div>
  ```

## Step 4: Tune when content renders (optional)

- **Render a little early.** `rootMargin` on the observer widens the area that
  counts as "in view", so items render before they scroll in:
  `<div rxVirtualViewObserver rootMargin="200px">`.
- **Lower the priority of some items.** `contentStrategy` on `rxVirtualView`
  picks the [render strategy](./tune-rendering-with-strategies.md) for the
  content. The default is `normal`; use `low` or `idle` for items that can wait.
  Placeholders use `low` by default (`placeholderStrategy`).
- **Set defaults for the whole app.** `provideVirtualViewConfig` sets the
  defaults of every input, in `appConfig`, a route or a component. See the
  [reference](../reference/rx-virtual-view.md#customize-the-config).

## Result

Only the items in view hold their full content. The others hold a light
placeholder of the same size, so the page has less DOM, scrolls smoothly, and
does not jump when items swap.

## Demo

Turn `RxVirtualView` off and on, and add cards, to compare the elements in the
grid. Each card costs 2 ms to create, like a card with a chart. Watch the
ball: with `RxVirtualView` off and 1,200 cards, the page freezes for at least 2.4 seconds while every card renders. With it on, only the cards in view
render, and the ball keeps moving.

<Demo id="rx-virtual-view-movies" />

More demos:

<DemoLinks ids={['rx-virtual-view', 'rx-virtual-view-harness']} />

## See also

- Reference: [`RxVirtualView`](../reference/rx-virtual-view.md)
- How-to: [Use RxVirtualView with hydration (SSR)](./virtual-view-with-hydration.md)
- How-to: [Virtual scroll recipes with `rxVirtualFor`](./virtual-scroll-recipes.md)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
