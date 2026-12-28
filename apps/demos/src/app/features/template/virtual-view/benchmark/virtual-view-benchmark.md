# rxVirtualView benchmark

Route: `/template/virtual-view/benchmark` (menu: _Virtual Views → Benchmark_).

What does virtualizing a grid of DOM-heavy cards cost and save, and does view
caching pay off? The data is seeded, so every run renders the same DOM.

Set the parameters on the start page, then click _Open list_. They are kept in
the URL of the list page, so a run can be shared as a link.

## Configuration (query params)

| param       | default    | values                                                                                                |
| ----------- | ---------- | ----------------------------------------------------------------------------------------------------- |
| `mode`      | `vv-cache` | `plain` (`@for` only), `vv` (`rxVirtualView` without view caching), `vv-cache` (with view caching)    |
| `items`     | `1000`     | number of cards                                                                                       |
| `cacheSize` | `20`       | `contentCacheSize` and `placeholderCacheSize`, only used by `vv-cache`. `20` is the library's default |
| `nodes`     | `200`      | extra empty `div`s per card                                                                           |

## Scenarios

- **navigation**: from the click on _Open list_ until the last card is painted.
  Opening the list page by its URL reports a `page load`, measured from the time
  origin. Browser back/forward has no known start, so it reports no times.
- **scroll**: scrolls 3 viewports down and back up, 3 times, 40px per frame.
  Scrolling over the same range again is where the cache should help.
- **show visible**: _Hide all_ swaps every visible card for its placeholder,
  _Show visible_ swaps them back in and is measured.

_Snapshot_ adds a row with only the DOM node count and the heap size.

## Measurements

- **timeMs**: until the frame that shows the last card is painted, for `scroll`
  the duration of the test (it depends on the number of frames, not on the mode).
- **firstPaintMs**: the first frame of the list page. For `vv` and `vv-cache` it
  can be an empty grid, the cards are rendered after it.
- **swapInMs / swapOutMs**: script time of the placeholder → content and content
  → placeholder swaps, summed and per swap. Measured by wrapping the `normal`
  and `low` render strategies. Style, layout and paint are not included.
- **avgFrameMs, p95FrameMs, maxFrameMs, droppedFrames**: intervals between the
  animation frames of the scroll test. A frame counts as dropped above 1.5× the
  median interval.
- **domNodes, heapMb**: run Chrome with `--js-flags=--expose-gc` to get
  comparable heap numbers.

## Comparing runs

- Use a production build and the same window size: the scroll distance and the
  number of visible cards depend on it.
- Keep the tab in the foreground: Chrome pauses `IntersectionObserver` and
  `requestAnimationFrame` in hidden tabs.
- On a fast machine no mode drops frames with the defaults. Use CPU throttling
  and more `nodes` (e.g. 6x and `2000`), and compare the swap times.
- Repeat each mode and alternate their order.
