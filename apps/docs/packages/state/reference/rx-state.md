---
title: 'rxState'
package: state
sidebar_label: 'rxState (functional)'
sidebar_position: 1
tags: [state, api-reference]
---

# `rxState`

The functional way to create and configure an `RxState` instance. `rxState()` is a wrapper around the class-based [`RxState`](./rx-state-class.md) service that binds its lifecycle to the current injection context; the instance is destroyed automatically when the host component/directive/service is destroyed. It is the modern default for local reactive state; the class API is the legacy surface.

`rxState()` speaks signals at both ends. Signals go in through [`connect`](#connect), and state comes out as signals through [`signal`](#signal), [`computed`](#computed) and [`computedFrom`](#computedfrom). Observables are the second surface: connect them the same way, and read state as a stream with `select` when you compose an RxJS pipeline. See [Signal interop](#signal-interop).

> **When to use RxState (and when signals are enough):** for local component state prefer Angular's `signal()` / `computed()`. `rxState()` earns its place for global/shared state, complex derived state, and async-heavy orchestration. See [Reactive state: global vs local, RxState + signals](/docs/concepts/reactive-state-global-vs-local).

**Import**

```ts
import { rxState } from '@rx-angular/state';
```

## Signature

`rxState` has **four overloads**: no-arg, setup function, options, and setup function + options:

```ts
export function rxState<State extends object>(): RxState<State>;
export function rxState<State extends object>(setupFn: RxStateSetupFn<State>): RxState<State>;
export function rxState<State extends object>(options: RxStateOptions): RxState<State>;
export function rxState<State extends object>(setupFn: RxStateSetupFn<State>, options: RxStateOptions): RxState<State>;
```

| Param     | Type                    | Meaning                                                                                                                                                                                  |
| --------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setupFn` | `RxStateSetupFn<State>` | Optional. Runs once on creation with a subset of the state handle (`connect`, `set`, `get`, `select`, `setAccumulator`) so you can seed initial state and wire connections in one place. |
| `options` | `RxStateOptions`        | Optional. Provide an explicit `injector` so `rxState()` can be called outside an injection context.                                                                                      |
| _returns_ | `RxState<State>`        | The functional state handle (see below).                                                                                                                                                 |

Must be called within an injection context, unless an `injector` is supplied via `RxStateOptions`.

## Returned handle: `RxState<State>`

The functional handle is a `Pick` of the class `RxState` service exposing **10 members**:

```ts
// Illustrative shape only — see the note below.
type RxState<T extends object> = Pick<LegacyState<T>, 'get' | 'select' | 'connect' | 'set' | '$' | 'setAccumulator' | 'signal' | 'computed' | 'computedFrom' | 'asReadOnly'>;
```

> This `Pick` type shows the shape of the handle; it is **not** directly importable. `import { RxState } from '@rx-angular/state'` resolves to the class-based `RxState` service, not this type. If you need a named type for the handle, capture it via `ReturnType<typeof rxState>`.

| Member           | Kind                | Meaning                                                                                                                                                                                                                                                                          |
| ---------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `signal`         | method              | Read one key as a `Signal<State[Key]>`. The default way to read state. See [`signal`](#signal).                                                                                                                                                                                  |
| `computed`       | method              | Derive a `Signal` from one or more keys. See [`computed`](#computed).                                                                                                                                                                                                            |
| `computedFrom`   | method              | Derive a `Signal` from state through RxJS operators. See [`computedFrom`](#computedfrom).                                                                                                                                                                                        |
| `connect`        | method              | Merge a `Signal` or `Observable` source into state (8 overloads). See [`connect`](#connect) for signal sources and [`RxState#connect`](./rx-state-class.md#connect) for all overloads.                                                                                           |
| `set`            | method              | Write a `Partial<State>`, a projection function, or a single-key value. See [`RxState#set`](./rx-state-class.md#set).                                                                                                                                                            |
| `get`            | method              | Read a one-shot, **non-reactive** snapshot; creates no dependency and never re-runs on change, so never call it inside `computed()`/`state.computed()` or a template binding. Use `signal`/`computed`/`select` for reactive reads. See [`RxState#get`](./rx-state-class.md#get). |
| `select`         | method              | Read state reactively as a cached, distinct `Observable`, for RxJS pipelines. See [`RxState#select`](./rx-state-class.md#select).                                                                                                                                                |
| `$`              | `Observable<State>` | The raw, unmodified state observable; not shared, distinct, or replayed.                                                                                                                                                                                                         |
| `asReadOnly`     | method              | Return a read-only view exposing only `get`/`select`/`computed`/`signal`. See [Share state as signals](#share-state-as-signals).                                                                                                                                                 |
| `setAccumulator` | method              | **`@deprecated`**: customize the accumulation function. Prefer `provideRxStateConfig(withAccumulatorFn(...))`.                                                                                                                                                                   |

> The functional handle does **not** expose `hold()`. For side effects, use `rxEffects().register(...)` instead. See [`rxEffects`](./rx-effects.md).

### `RxStateSetupFn<State>`

The setup function receives a **5-member** subset of the handle:

```ts
export type RxStateSetupFn<State extends object> = (rxState: Pick<RxState<State>, 'connect' | 'set' | 'get' | 'select' | 'setAccumulator'>) => void;
```

The setup function writes; it has no `signal`, `computed` or `computedFrom`. Create the signals from the returned handle, as the [minimal example](#minimal-example) does.

### `RxStateOptions`

```ts
type RxStateOptions = {
  injector?: Injector;
};
```

> `RxStateOptions` is an internal type: it is **not** re-exported from `@rx-angular/state`, so it cannot be imported by name. The signatures above use it only to describe the options object's shape — pass a matching object literal (`{ injector }`) directly.

| Field      | Type       | Meaning                                                                                                                            |
| ---------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `injector` | `Injector` | Optional. Explicit injector used to bind the instance's lifecycle, allowing `rxState()` to be called outside an injection context. |

## Minimal example

```ts
import { Component, inject, input } from '@angular/core';
import { rxState } from '@rx-angular/state';

@Component({
  selector: 'app-movie-list',
  template: `
    <h2>{{ title() }}</h2>
    @for (movie of movies(); track movie.id) {
      <app-movie [movie]="movie" />
    }
  `,
})
export class MovieListComponent {
  private readonly movieService = inject(MovieService);

  readonly genre = input('all');

  private readonly state = rxState<{ genre: string; movies: Movie[] }>(({ set, connect }) => {
    set({ genre: 'all', movies: [] });
    // a signal in
    connect('genre', this.genre);
    // an observable in
    connect('movies', this.movieService.movies$);
  });

  // signals out
  readonly movies = this.state.signal('movies');
  readonly title = this.state.computed(({ genre, movies }) => `${movies().length} movies in ${genre()}`);
}
```

## Signal interop

Signals are the default way into and out of `rxState()`. The template, `computed()` and `effect()` read state as signals, and any signal can feed the state.

| Direction      | API                                     | Use it to                                                        |
| -------------- | --------------------------------------- | ---------------------------------------------------------------- |
| State → signal | [`signal('key')`](#signal)              | Read one key.                                                    |
| State → signal | [`computed(fn)`](#computed)             | Derive a value from one or more keys, synchronously.             |
| State → signal | [`computedFrom(...ops)`](#computedfrom) | Derive a value through RxJS operators, like `debounceTime`.      |
| Signal → state | [`connect('key', sig)`](#connect)       | Write every new value of a signal into state, like an `input()`. |

The example below takes a signal input, runs it through an RxJS pipeline inside the state, and hands signals back to the template:

```ts
import { Component, inject, input } from '@angular/core';
import { rxState } from '@rx-angular/state';
import { debounceTime, switchMap } from 'rxjs';

@Component({
  selector: 'app-movie-search',
  template: `
    <p>{{ summary() }}</p>
    @for (movie of movies(); track movie.id) {
      <app-movie [movie]="movie" />
    }
  `,
})
export class MovieSearchComponent {
  private readonly movieService = inject(MovieService);

  readonly query = input('');

  private readonly state = rxState<{ query: string; movies: Movie[] }>(({ set, connect, select }) => {
    set({ query: '', movies: [] });

    // signal → state
    connect('query', this.query);

    // RxJS in between: wait for the typing to pause, then search
    connect(
      'movies',
      select('query').pipe(
        debounceTime(300),
        switchMap((query) => this.movieService.search(query)),
      ),
    );
  });

  // state → signal
  readonly movies = this.state.signal('movies');
  readonly summary = this.state.computed(({ query, movies }) => `${movies().length} movies for "${query()}"`);
}
```

### `signal`

```ts
signal<Key extends keyof State>(key: Key): Signal<State[Key]>;
```

Returns a read-only `Signal` of one key. Read it in a template, in a `computed()` or in an `effect()`.

```ts
import { Component } from '@angular/core';
import { rxState } from '@rx-angular/state';

@Component({
  selector: 'app-counter',
  template: `
    <button (click)="increment()">+{{ step() }}</button>
    <output>{{ count() }}</output>
  `,
})
export class CounterComponent {
  private readonly state = rxState<{ count: number; step: number }>(({ set }) => {
    set({ count: 0, step: 1 });
  });

  readonly count = this.state.signal('count');
  readonly step = this.state.signal('step');

  increment() {
    this.state.set('count', ({ count, step }) => count + step);
  }
}
```

- **It starts with the current value of the key.** While the key isn't set, the signal returns `undefined`, although its type is `State[Key]`. Seed the key with `set` in the setup function to rule that out.
- **It changes only when its key changes.** A write to another key, or a write of the same value (`===`), notifies nobody.
- **`undefined` doesn't reach it.** After `set({ count: undefined })`, `get('count')` returns `undefined` but the signal keeps its last value. Use `null` for "no value".
- **There is one signal per key.** The first call creates it, later calls return the same instance, and it lives as long as the state.
- **It is read-only.** It's a `Signal`, not a `WritableSignal`. Write with `set` or `connect`.
- **It needs no injection context.** Call it in a field initializer, a method or outside the class.

### `computed`

```ts
computed<ComputedType>(fn: (slice: SignalStateProxy<State>) => ComputedType): Signal<ComputedType>;

// Illustrative shape only, the type is not exported.
type SignalStateProxy<State extends object> = {
  [K in keyof State]: Signal<State[K]>;
};
```

Derives a `Signal` from the state. `fn` receives the state as an object of signals: every property is the signal that [`signal`](#signal) returns for that key, so call it to read the value.

```ts
private readonly state = rxState<{ items: CartItem[]; taxRate: number }>(({ set }) => {
  set({ items: [], taxRate: 0.2 });
});

readonly total = this.state.computed(({ items, taxRate }) => {
  const net = items().reduce((sum, item) => sum + item.price * item.quantity, 0);
  return net * (1 + taxRate());
});
```

The result is a plain Angular `computed()`. It runs lazily, caches its value, and re-runs only when a signal it read has changed. So it can read signals from outside the state too:

```ts
readonly currency = input('EUR');

readonly label = this.state.computed(({ items }) => `${items().length} items, prices in ${this.currency()}`);
```

`state.computed(fn)` and Angular's `computed()` over [`signal`](#signal) fields are interchangeable. `state.computed` saves you a field for every key that's only needed inside the derivation:

```ts
// the same derivation with Angular's computed()
private readonly items = this.state.signal('items');
readonly count = computed(() => this.items().length);
```

Derive a **view** of the state here, like a filtered list, a sum or a view model. Don't write to the state inside `fn`.

### `computedFrom`

```ts
computedFrom<TypeA = State>(op1: OperatorFunction<State, TypeA>): Signal<TypeA>;
```

Derives a `Signal` by piping the state through RxJS operators. It accepts up to five operators, the same way `select` does; `computedFrom(...ops)` is `toSignal(state.select(...ops), { requireSync: true })`. Reach for it when the derivation needs time or an async step, like `debounceTime`, `throttleTime` or `switchMap`. For a synchronous derivation, [`computed`](#computed) is simpler.

```ts
import { debounceTime, map, startWith } from 'rxjs';

private readonly state = rxState<{ query: string; movies: Movie[] }>(({ set }) => {
  set({ query: '', movies: [] });
});

// a synchronous pipeline: the state already has a value
readonly movieCount = this.state.computedFrom(map(({ movies }) => movies.length));

// an asynchronous pipeline: seed the first value with startWith
readonly debouncedQuery = this.state.computedFrom(
  map(({ query }) => query),
  debounceTime(300),
  startWith(''),
);
```

- **The operators receive the whole state**, not a slice. Start with `map`, or with [`select`](./select.md) / [`selectSlice`](./select-slice.md) from `@rx-angular/state/selections`.
- **The pipeline has to emit synchronously when the signal is created.** Otherwise `computedFrom` throws Angular's `NG0601` error. That happens when the state is still empty, or when an operator delays or filters the first value. Add `startWith(initialValue)` as the **last** operator to provide it.
- **The result is distinct and skips `undefined`**, as with `select`.
- **It subscribes right away**, not on first read like `computed`, and unsubscribes when the state is destroyed.

```ts
const state = rxState<{ query: string }>(); // nothing set yet

state.computedFrom(map(({ query }) => query)); // throws NG0601
state.computedFrom(
  map(({ query }) => query),
  startWith(''),
); // ok
```

### `connect`

`connect` takes a `Signal` wherever it takes an `Observable`. These are the signal overloads; each one has an observable twin, listed under [`RxState#connect`](./rx-state-class.md#connect).

```ts
connect(signal: Signal<Partial<State>>): void;
connect<Value>(signal: Signal<Value>, projectFn: ProjectStateReducer<State, Value>): void;
connect<Key extends keyof State>(key: Key, signal: Signal<State[Key]>): void;
connect<Key extends keyof State, Value>(key: Key, signal: Signal<Value>, projectSliceFn: ProjectValueReducer<State, Key, Value>): void;
```

Any signal works as a source: `input()`, `model()`, `computed()`, `linkedSignal()`, `toSignal()` or a signal from a store. There's no need for `toObservable()`.

```ts
import { Component, computed, input, signal } from '@angular/core';
import { rxState } from '@rx-angular/state';

interface ListState {
  page: number;
  pageSize: number;
  offset: number;
  genre: string;
  year: number;
}

@Component({
  /* … */
})
export class MovieListComponent {
  readonly page = input(1);
  readonly pageSize = input(20);
  readonly filter = signal({ genre: 'all', year: 2000 });

  private readonly state = rxState<ListState>(({ set, connect }) => {
    set({ page: 1, pageSize: 20, offset: 0, genre: 'all', year: 2000 });

    // one key from a signal
    connect('page', this.page);
    connect('pageSize', this.pageSize);

    // one key from a signal, computed with the current state
    connect('offset', this.page, (state, page) => (page - 1) * state.pageSize);

    // several keys from a signal that holds a partial state
    connect(this.filter);
  });
}
```

The fourth overload maps a signal of any value to a partial state:

```ts
// several keys from one signal
connect(this.page, (state, page) => ({ page, offset: (page - 1) * state.pageSize }));
```

To connect an expression over several signals, wrap it in `computed()`:

```ts
connect(
  'offset',
  computed(() => (this.page() - 1) * this.pageSize()),
);
```

A signal source behaves differently from an observable source in two ways:

- **The value arrives when Angular runs effects, not during the `connect` call.** `rxState()` watches the signal with an effect. In a component that effect runs during change detection, before the template renders, so the template never shows a stale value. Code that runs earlier, like the rest of the constructor, still sees the state as it was: `get('page')` returns the seeded value, or `undefined` without one. Seed the key with `set`, as above.
- **Only the latest value arrives.** A signal holds a value, it isn't a stream of events. When a signal changes several times before effects run, the state receives the last value once, and a projection function runs once. To handle every event, like every click, connect an `Observable` or use [`rxActions`](./rx-actions.md).

The connection ends with the state. There's nothing to unsubscribe.

### Share state as signals

A service that owns an `rxState()` exposes signals and keeps the handle private, so that only the service writes:

```ts
import { Injectable } from '@angular/core';
import { rxState } from '@rx-angular/state';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly state = rxState<{ items: CartItem[] }>(({ set }) => set({ items: [] }));

  readonly items = this.state.signal('items');
  readonly count = this.state.computed(({ items }) => items().length);

  add(item: CartItem) {
    this.state.set('items', ({ items }) => [...items, item]);
  }
}
```

To hand out the whole state for reading, expose `asReadOnly()`. Consumers get `signal`, `computed`, `select` and `get`, and no way to write. `computedFrom` isn't part of the read-only view.

```ts
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly cart = rxState<{ items: CartItem[] }>(({ set }) => set({ items: [] }));

  // read access for everyone, write access stays here
  readonly state = this.cart.asReadOnly();
}

// in a consumer
readonly items = inject(CartStore).state.signal('items');
```

### When to read an observable instead

Signals cover templates and synchronous derivations. Read an observable when the consumer is an RxJS pipeline.

| You need                                                                                                      | Use                             |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| A value in a template, a `computed()` or an `effect()`                                                        | [`signal`](#signal)             |
| A value derived from several keys                                                                             | [`computed`](#computed)         |
| A value derived over time, read as a signal                                                                   | [`computedFrom`](#computedfrom) |
| A stream to compose with operators, to `connect`, or to run a side effect with [`rxEffects`](./rx-effects.md) | `select('key')`                 |
| The current value in an event handler, without a dependency                                                   | `get('key')`                    |

`select` returns a cached, distinct `Observable`. Feeding it back into `connect`, as the search example above does, is how a signal input drives an async request.

## Partial updates

`RxState` has partial updates built in. Every change sent to the state over `set` or `connect` is treated as a **partial** update: an instance typed with `T` accepts `Partial<T>` on both methods, and the change is merged into the current state.

A partial update can be supplied two ways:

- directly, as a `Partial<T>` object; or
- via a projection function `(oldState) => Partial<T>` (the `set` overload that takes a `ProjectStateFn`). For a two-argument reducer `(oldState, value) => Partial<T>`, use `connect` with an observable source.

The merge is **shallow**. A partial update replaces top-level keys wholesale; nested objects are not deep-merged. Keys absent from the partial are left untouched. To merge differently, replace the [accumulator](./rx-state-config.md#accumulator).

## Configuration

`rxState()` reads its accumulator and scheduler from DI. Provide them with `provideRxStateConfig`:

```ts
import { provideRxStateConfig, withAccumulatorFn, withScheduler } from '@rx-angular/state';
import { asapScheduler } from 'rxjs';

providers: [
  provideRxStateConfig(
    withAccumulatorFn((state, slice) => ({ ...state, ...slice })),
    withScheduler(asapScheduler),
  ),
];
```

The signals follow the configured scheduler. With the default, a write is visible in `signal` and `computed` right away. With an asynchronous scheduler like `asapScheduler`, a write arrives later, including the `set` in the setup function: a `signal` starts as `undefined` and `computedFrom` needs `startWith`. See [`RxState` configuration](./rx-state-config.md#scheduler).

## Demo

<Demo id="rx-state" />

More demos:

<DemoLinks ids={['state-selections', 'rx-state-class']} />

## See also

- Reference: [`RxState` (class API)](./rx-state-class.md), the full method surface `rxState()` wraps.
- Reference: [`rxEffects`](./rx-effects.md), side effects (the replacement for `hold()`).
- How-to: [Get started with rxState](../how-to/getting-started.md), state from creation to a signals-first template.
- Concept: [Reactive state: global vs local, RxState + signals](/docs/concepts/reactive-state-global-vs-local).
