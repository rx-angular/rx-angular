---
title: 'provideScheduledHydration'
package: cdk
sidebar_label: 'provideScheduledHydration'
sidebar_position: 8
tags: [cdk, api-reference]
---

# provideScheduledHydration

<Since version="22.2" />

:::info Developer preview

This feature is under developer preview. It won't follow semver.

:::

`provideScheduledHydration()` lets the directives of
[`@rx-angular/template`](/docs/packages/template) hydrate what the server
rendered. Each view they create claims its server-rendered DOM as a task
of its own on the render strategy of the directive.

Without it, the directives render a server-rendered page again. They create
their views on the scheduler, after the first change detection pass, and
Angular has deleted the server-rendered DOM that nobody claimed by then.

On the server it makes the application wait for the views that are still
queued, so the page is sent with all of them.

> **Why this matters:** see [How scheduled hydration works](/docs/concepts/how-scheduled-hydration-works).
>
> **Task:** see [How to slice hydration into tasks](/docs/packages/template/how-to/slice-hydration-into-tasks).

## Import

```typescript
import { provideScheduledHydration } from '@rx-angular/cdk/ssr';
```

## Signature

```typescript
function provideScheduledHydration(): EnvironmentProviders;
```

## Minimal example

Add it to the config the server and the browser share, next to Angular's own
hydration. Both sides need it: the server to render every view, the browser to
claim them.

```typescript
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideScheduledHydration } from '@rx-angular/cdk/ssr';

export const appConfig: ApplicationConfig = {
  providers: [provideClientHydration(withEventReplay()), provideScheduledHydration()],
};
```

It can also be set for a part of the application, in the `providers` of a
route.

## What it changes

| Directive         | With the provider                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `*rxLet`, `*rxIf` | The template claims its server-rendered DOM as one task.                                                                      |
| `*rxFor`          | Every item claims its server-rendered DOM as a task of its own. Both reconcilers do.                                          |
| `rxVirtualView`   | The content is claimed first, on the content strategy and without the placeholder before it. The view virtualizes afterwards. |
| `*rxVirtualFor`   | Nothing. It renders the items its viewport has room for, which the server cannot measure.                                     |
| `RxPush`          | Nothing. The pipe has no view of its own to hydrate.                                                                          |

The directives look the provider up through dependency injection. An
application that does not call `provideScheduledHydration()` ships none of the
code behind it, and the directives render as they always have.

## When a directive holds the application unstable

A directive takes part when it is created in a view that is being hydrated.
From a value entering the directive until the render pass it causes has
finished, the application is not stable. That is what keeps Angular from
deleting the server-rendered DOM in the meantime.

| Situation                                                                 | What the directive does                                            |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| On the server                                                             | Keeps the application unstable while a render pass is queued.      |
| In the browser, in a view that is being hydrated                          | Keeps the application unstable while a render pass is queued.      |
| A value that is there when the directive is created                       | Its views claim the server-rendered DOM.                           |
| A value that arrives while something else keeps the application unstable  | Its views claim the server-rendered DOM.                           |
| A value that arrives once the application is stable again                 | Renders anew. Angular has deleted the server-rendered DOM by then. |
| No value                                                                  | Does not hold the application unstable.                            |
| In a view the client created: a route reached by navigation, a new branch | Renders as without the provider.                                   |
| In a `@defer (hydrate …)` block, whenever its trigger fires               | Keeps the application unstable while a render pass is queued.      |
| In an application that was not server-rendered                            | Renders as without the provider.                                   |

A directive that is destroyed before its render pass ran lets the application
become stable again. So does a render pass that has nothing to render, as for
an empty list, and one in which a view throws. The error is reported to the
`ErrorHandler`, and the views that are queued behind it in the same list still
render before the application is stable.

### Inside of a `@defer` block

Angular keeps the server-rendered DOM of a `@defer (hydrate …)` block until its
trigger fires, also after the application was stable for the first time. Once
the block has hydrated, Angular waits for the application to be stable again
and deletes what was not claimed. A directive in the block takes part then, so
the application is unstable for a moment each time such a block hydrates.

The click that triggers `hydrate on interaction` is replayed as soon as the
block itself has hydrated, which is before the views the directives have
queued. Use the `native` strategy there, so the views hydrate with the block:

```html
@defer (hydrate on interaction) {
<app-rail *rxFor="let rail of rails(); trackBy: 'id'; strategy: 'native'" [rail]="rail" />
}
```

For `rxVirtualView` it is `[contentStrategy]="'native'"`.

### On the server

Angular serializes the page the first time the application is stable. A
zoneless application is stable while the scheduler still has views queued,
because nothing tells Angular about them. The page is then sent with a part of
a list, and the browser renders the rest. With the provider every directive
holds the application unstable until its render pass has finished, in every
view and not only in the first one.

With zone.js the zone waits for the scheduler by itself, so the server sends
the whole page with or without the provider.

## What has to match

A view claims server-rendered DOM only when it is the template the server
rendered into that place. The first view a directive creates in the browser
decides. A `suspense` template shown while the value is pending is a different
template than the one the server rendered with the value, so Angular treats it
as a hydration mismatch and the directive renders again.

## Demo

<DemoLinks ids={['scheduled-hydration']} />

## See also

- How-to: [How to slice hydration into tasks](/docs/packages/template/how-to/slice-hydration-into-tasks)
- How-to: [How to use RxVirtualView with hydration (SSR)](/docs/packages/template/how-to/virtual-view-with-hydration)
- Reference: [Concurrent strategies](./concurrent-strategies.md)
- Concept: [How scheduled hydration works](/docs/concepts/how-scheduled-hydration-works)
- Concept: [Concurrent scheduling & the frame budget](/docs/concepts/concurrent-scheduling)
