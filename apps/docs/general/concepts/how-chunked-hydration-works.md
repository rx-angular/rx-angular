---
sidebar_position: 13
title: 'How chunked hydration works'
package: _site
sidebar_label: 'Chunked hydration'
tags: [template]
---

# How chunked hydration works

A server-rendered page is visible before it works. The HTML is there, but no
listener is attached and no component exists until Angular has _hydrated_ it:
walked the page, created the components and adopted the DOM the server sent
instead of building it again.

Angular does that walk in one go. On a small page nobody notices. On a page
with a few thousand nodes it is a task of several hundred milliseconds on a
phone, and for that long the page looks ready and responds to nothing.

Chunked hydration cuts the walk into tasks. The page hydrates section by
section on the [concurrent scheduler](./concurrent-scheduling.md), and the
browser gets the main thread back in between.

```text
one task   |████████████████ hydrate the page ████████████████| stable
chunked    |███ first pass ███|·|█ task █|·|█ task █|·|█ task █| stable
                               ↑ the browser handles input and paints here
```

## What Angular does with a server-rendered page

Two rules of Angular's hydration explain everything that follows.

**A view claims its DOM when it is created.** The server annotates the HTML
with what it rendered where. When the browser creates a view in a place the
server rendered the same template into, Angular adopts those nodes. This is
not tied to the first change detection pass. A view created a second later
still finds its nodes and adopts them.

**Unclaimed DOM is deleted the first time the application is stable.** Angular
cannot know whether a server-rendered section will ever be claimed. So it
waits until nothing is pending anymore, then removes every server-rendered
view that no one has asked for.

The first rule makes late hydration possible. The second sets the deadline.

## Why scheduled views used to lose their DOM

`*rxLet`, `*rxIf` and `*rxFor` don't create their views in the change detection
pass that creates the directive. They queue the work with a render strategy,
and the scheduler runs it in a later task. That is what makes them non-blocking.

On a server-rendered page it is also what made them miss the deadline. The
first pass ends, nothing is pending as far as Angular can tell, the application
is stable, and the server-rendered DOM of every queued view is deleted. A
moment later the scheduler runs the queue and the directives build the same
DOM again from scratch. The page was rendered twice, and the visitor saw the
content disappear in between.

## The idea: stay unstable until the queue is empty

The fix follows from the two rules. If the application is not stable while
views are still queued, Angular keeps the server-rendered DOM. And when a
queued view is finally created, it claims that DOM like any other.

So every template that still has server-rendered DOM to claim holds a _pending
task_, which is Angular's way to say "not stable yet", and gives it back when
its view exists. The scheduler works through the queue with its usual frame
budget. After the last view, nothing is pending, the application is stable, and
Angular's cleanup finds nothing left to delete.

Nothing about the scheduling is new. The strategies decide the order, the frame
budget decides where the scheduler yields, and a view is the unit of work, as
with every other render. What is new is only that the application waits.

### The server waits the same way

The directives queue their views on the server as well, and Angular serializes
the page the first time the application is stable. With zone.js the zone sees
the scheduler's tasks and waits for them. A zoneless application has nothing
that does: it is stable while views are still queued, and the page is sent
with a part of a list.

So the pending task does the same job on both sides. On the server it keeps
the page from being serialized before the queue is empty. In the browser it
keeps the server-rendered DOM from being deleted before the queue is empty.

### Nested templates

A section can contain further sections. When the outer view is created, the
directives inside of it are created with it, see that there is server-rendered
DOM for them too, and take a pending task of their own. The outer one gives its
task back only after that. Stability is handed down level by level and never
dropped in between.

### Which views take part

A directive has to tell a view that is being hydrated from one the browser
builds on its own, like a route reached by navigation. Only the first has DOM
to claim, and only for the first is it worth holding stability.

The difference shows when the directive is created. A view that is being
hydrated is already in the document, because the server put it there. A view
the browser builds is assembled off-document and inserted afterwards. The
directive looks at its own anchor once, at creation, and knows.

Once the application has been stable for the first time, the server-rendered
DOM is gone and every later view renders the normal way.

## Two ways in

There are two tools, for two kinds of template.

**`provideChunkedHydration()`** is for the templates that already render on the
scheduler: `*rxLet`, `*rxIf`, `*rxFor` and `rxVirtualView`. They queue their
views anyway. The provider adds the missing half, the pending task, so the
server sends every view and the views created in the browser claim the
server-rendered DOM. A `*rxFor` list hydrates one item per task without a
change to the template.

**`*rxHydrate`** is for everything else. A component that Angular would hydrate
in the first pass has to be taken out of that pass first. The directive turns
its template into a boundary: the first pass skips it, its server-rendered DOM
stays in place, and it is queued like the views above.

They combine freely. A boundary can contain a list, and a list item can contain
a boundary.

### Why the provider is opt-in

The directives are used in many applications that are never server-rendered.
The hydration logic is of no use there, so the directives don't contain it.
They ask Angular's dependency injection for it, and get nothing unless the
application has called `provideChunkedHydration()`. An application that does
not hydrate does not ship the code.

## Compared with incremental hydration

Angular has its own answer to long hydration tasks: a `@defer` block with a
`hydrate` trigger stays as server-rendered HTML until the trigger fires, and
the code of the block can be loaded at that point too.

The two solve different halves of the problem.

|                         | Incremental hydration                     | Chunked hydration                           |
| ----------------------- | ----------------------------------------- | ------------------------------------------- |
| When a section hydrates | When its trigger fires, possibly never    | Right away, in its turn in the queue        |
| What decides the order  | The triggers: viewport, interaction, idle | The render strategies                       |
| Code loading            | Can be deferred with the block            | Loaded up front                             |
| The page is stable      | After the eager part                      | After every queued section has hydrated     |
| Fits                    | Parts a visitor may never reach           | Parts that have to work soon, but not first |

They work on the same page. A `@defer` block can sit inside of a boundary, and
its trigger fires independently of the queue.

## Trade-offs

- **The page is stable later.** Stability now waits for the last queued view.
  Everything that waits for stability waits with it: Angular's event replay
  hands over the clicks a visitor made before hydration only then.
- **Hydration takes a little longer in total.** The time between the tasks
  belongs to the browser. That is the point, and it is also wall-clock time.
- **A view is not split.** The scheduler yields between views, never inside of
  one. One very large section is still one long task until it is divided.
- **The first view has to be the server's.** A directive claims server-rendered
  DOM with the template the server rendered. A loading template shown first, or
  a value that only arrives after the application is stable, means the content
  is rendered again.

How much it buys depends on the page. In the repository's demo, a catalog of
2400 product cards under 6x CPU throttling hydrates in one task of about 300 ms.
As a `*rxFor` list with the provider, the longest task of the page load is
about 120 ms. What is left in it is the application's bootstrap and the first
pass over the page, and no longer the hydration of the cards. The page is
stable about 5% later.

## Referenced by

- [How to slice hydration into tasks](/docs/packages/template/how-to/slice-hydration-into-tasks): the task-oriented guide.
- [`provideChunkedHydration`](/docs/packages/template/reference/provide-chunked-hydration): what the provider changes for each directive.
- [`RxHydrate`](/docs/packages/template/reference/rx-hydrate): the boundary directive.
- [How to use RxVirtualView with hydration (SSR)](/docs/packages/template/how-to/virtual-view-with-hydration): virtual views on a server-rendered page.

## See also

- [Concurrent scheduling & the frame budget](./concurrent-scheduling.md):
  the scheduler that runs the queue, and what the strategies mean.
- [Understanding change detection in Angular](./change-detection.md): why a
  large pass over the page blocks the thread in the first place.
