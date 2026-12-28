---
title: 'RxState'
package: state
sidebar_label: 'RxState (class)'
sidebar_position: 2
tags: [state, api-reference, migration]
---

import LegacyGuard from '@site/src/components/LegacyGuard';

# `RxState`

`RxState` is a light-weight reactive state management service for managing local state in Angular. This page documents the **class-based** API, the legacy surface. For new code, prefer the functional [`rxState()`](./rx-state.md) creator, which wraps this class and binds its lifecycle to the injection context automatically.

<LegacyGuard audience="code that uses the class-based RxState API" native="The functional rxState() creator wraps this class and manages its lifecycle for you" concept="reactive-state-global-vs-local" conceptLabel="Reactive state: global vs local, RxState + signals">

The class-based `RxState<T>` (via `extends RxState` or constructor DI + `providers: [RxState]`) is the **legacy** way to use RxState. Class-based `RxState<T>` is not formally deprecated, but the functional [`rxState()`](./rx-state.md) is the modern default. Reach for the class API only if you have existing DI-style consumers. For the mental model of when RxState fits at all, see [Reactive state: global vs local, RxState + signals](/docs/concepts/reactive-state-global-vs-local).

</LegacyGuard>

**Import**

```ts
import { RxState } from '@rx-angular/state';
```

## Signature

`RxState` **`implements Subscribable<State>`** (not `OnDestroy`):

```ts
class RxState<State extends object> implements Subscribable<State> {
  readonly $: Observable<State>;

  // connect — 8 overloads (Observable + Signal sources)
  connect(inputOrSlice$: Observable<Partial<State>>): void;
  connect(signal: Signal<Partial<State>>): void;
  connect<Value>(inputOrSlice$: Observable<Value>, projectFn: ProjectStateReducer<State, Value>): void;
  connect<Value>(signal: Signal<Value>, projectFn: ProjectStateReducer<State, Value>): void;
  connect<Key extends keyof State>(key: Key, slice$: Observable<State[Key]>): void;
  connect<Key extends keyof State>(key: Key, signal: Signal<State[Key]>): void;
  connect<Key extends keyof State, Value>(key: Key, input$: Observable<Value>, projectSliceFn: ProjectValueReducer<State, Key, Value>): void;
  connect<Key extends keyof State, Value>(key: Key, signal: Signal<Value>, projectSliceFn: ProjectValueReducer<State, Key, Value>): void;

  set(stateOrProjectState: Partial<State> | ProjectStateFn<State>): void;
  set<Key extends keyof State, Object>(key: Key, projectSlice: ProjectValueFn<State, Key>): void;

  select(): Observable<State>;
  select<A>(op: OperatorFunction<State, A>): Observable<A>;
  select<KeyA extends keyof State>(keyA: KeyA): Observable<State[KeyA]>;
  select<Key extends keyof State, Value>(key: Key, fn: (val: State[Key]) => Value): Observable<Value>;
  select<Key extends keyof State, Value>(keys: Key[], fn?: (slice: PickSlice<State, Key>) => Value, keyCompareMap?: KeyCompareMap<Pick<State, Key>>): Observable<Value>;

  get(): State;
  get<KeyA extends keyof State>(keyA: KeyA): State[KeyA];

  signal<Key extends keyof State>(key: Key): Signal<State[Key]>;
  computed<ComputedType>(fn: (slice: SignalStateProxy<State>) => ComputedType): Signal<ComputedType>;
  computedFrom<TypeA = State>(op1: OperatorFunction<State, TypeA>): Signal<TypeA>;

  asReadOnly(): Pick<RxState<State>, 'get' | 'select' | 'computed' | 'signal'>;

  hold<SideEffect>(obsOrObsWithSideEffect: Observable<SideEffect>, sideEffectFn?: (arg: SideEffect) => void): void;

  /** @deprecated use provideRxStateConfig(withAccumulatorFn(...)) */
  setAccumulator(accumulatorFn: AccumulationFn): void;
}
```

> Both `select`, `connect`, `computedFrom`, and `get` carry additional deep-key / multi-operator overloads marked `@internal` in source; the public overloads are shown above.

## Members

### `$` (state observable)

_typeof:_ `Observable<State>`

The unmodified state exposed as `Observable<State>`. It is **not** shared, distinct, or replayed. Use `$` to read the state without having `stateful` applied to it.

### `connect`

Connect a `Signal` or an `Observable` source to the state; every new value is merged in. Subscription handling is automatic. **8 overloads** cover a whole-slice source, a source with a state projection, a single-key source, and a single-key source with a projection, each in a `Signal` and an `Observable` variant.

```ts
// one key from a signal, like an input()
state.connect('currentTime', currentTimeSignal);
// one key from an observable
state.connect('timer', interval(250));
// one key with a projection
state.connect('timer', interval(250), (s, tick) => s.timer + tick);
// several keys from a signal or an observable of a partial state
state.connect(sliceToAdd$);
// several keys with a projection
state.connect(count$, (s, count) => ({ count, total: s.total + count }));
```

A signal source is read by an effect: its value arrives when Angular runs effects, not during the `connect` call, and only its latest value arrives. See [`rxState` → `connect`](./rx-state.md#connect).

### `set`

Write state by `Partial<State>`, a projection function, or a single key + value projection.

```ts
state.set({ foo: 'bar', bar: 5 });
state.set((oldState) => ({ bar: oldState.bar + 5 }));
state.set('bar', (oldState) => oldState.bar + 5);
```

### `select`

Read state reactively as a cached, distinct `Observable`. Overloads: whole state, an arbitrary RxJS operator, a single key, a key + map function, and a keys-slice + map function (with optional `KeyCompareMap`).

```ts
const state$ = state.select();
const bar$ = state.select('bar');
const label$ = state.select('bar', (bar) => `bar equals ${bar}`);
```

See [`CompareFn`](./compare-fn.md) and [`KeyCompareMap`](./key-compare-map.md) for custom key comparison.

### `get`

Read state imperatively. `get()` is a one-shot, **non-reactive** snapshot: it creates no reactive dependency and never re-runs when state changes. Use it only in imperative code (event handlers, `set()`/`connect()` updater callbacks, tests). For template bindings or derived values, read reactively with [`signal`](#signal), [`select`](#select), or [`computed`](#computed) instead.

```ts
get(): State;
get<KeyA extends keyof State>(keyA: KeyA): State[KeyA];
```

`get('bar')` returns `State['bar']` (the exact key type, not `Partial<State>`).

```ts
const { disabled } = state.get();
const bar = state.get('bar');
```

### `signal`

_typeof:_ `signal<Key extends keyof State>(key: Key): Signal<State[Key]>`

Returns a read-only `Signal` of the given key, the default way to read state. It starts with the current value of the key and changes whenever the key changes. There is one signal per key: repeated calls return the same instance.

```ts
readonly foo = this.state.signal('foo');
```

Until the key is set, the signal returns `undefined`. A write of `undefined` doesn't reach it. See [`rxState` → `signal`](./rx-state.md#signal) for the details.

### `computed`

_typeof:_ `computed<ComputedType>(fn: (slice: SignalStateProxy<State>) => ComputedType): Signal<ComputedType>`

Create a computed `Signal` from one or more keys. `fn` receives the state as an object of signals: each key of the proxy is the `Signal` of that key. The result is a plain Angular `computed()`, so it can read signals from outside the state too.

```ts
readonly total = this.state.computed((s) => s.foo() + s.bar());

// or destructured
readonly label = this.state.computed(({ foo, bar }) => `${foo()} of ${bar()}`);
```

See [`rxState` → `computed`](./rx-state.md#computed).

### `computedFrom`

_typeof:_ `computedFrom<TypeA = State>(op1: OperatorFunction<State, TypeA>): Signal<TypeA>`

Create a `Signal` derived from the state through RxJS operators, for derivations that need time or an async step. The operators receive the whole state. It throws Angular's `NG0601` error if the pipeline has no synchronous first value; add `startWith()` as the last operator to seed one.

```ts
readonly bigFoo = this.state.computedFrom(
  map((s) => s.foo),
  filter((foo) => foo > 5),
  startWith(0),
);
```

See [`rxState` → `computedFrom`](./rx-state.md#computedfrom).

### `asReadOnly`

_typeof:_ `Pick<RxState<State>, 'get' | 'select' | 'computed' | 'signal'>`

Return `RxState` in read-only mode, exposing only `get()`, `select()`, `computed()`, and `signal()`. Useful when you do not want consumers to write into your state. Calling a non-exposed method (e.g. `set`) throws.

```ts
const readOnlyState = state.asReadOnly();
const num = readOnlyState.get('num');
```

### `hold`

Manage a side-effect. Provide an `Observable` side-effect and an optional `sideEffectFn`. Subscription handling is automatic. `hold` is **not** deprecated on the class.

```ts
state.hold(changes$, (changes) => storeChanges(changes));
```

> `hold()` exists only on the class. On the functional [`rxState()`](./rx-state.md) handle, use `rxEffects().register(...)` instead.

### `setAccumulator`

**`@deprecated`**: use `provideRxStateConfig(withAccumulatorFn(...))` instead; will be removed in a future version.

```ts
setAccumulator(accumulatorFn: AccumulationFn): void
```

Customize the accumulation function (e.g. to implement deep updates).

## Reading state in the signal era

Signals are the default way to read state: `signal('key')` for one key, `computed(...)` for a derived value and `computedFrom(...)` for a value derived through RxJS operators. Reserve `$` / `select()` for RxJS pipelines. [Signal interop](./rx-state.md#signal-interop) on the `rxState` page explains each of them with examples; they behave the same on the class.

## Minimal example

```ts
import { Component } from '@angular/core';
import { rxState } from '@rx-angular/state';

@Component({
  selector: 'app-stateful',
  template: `{{ foo() }}`,
})
export class StatefulComponent {
  // Modern default — the class API is documented here for legacy consumers.
  private readonly state = rxState<{ foo: string }>(({ set }) => set({ foo: 'bar' }));
  readonly foo = this.state.signal('foo');
}
```

## Demo

<Demo id="rx-state-class" />

More demos:

<DemoLinks ids={['rx-state']} />

## See also

- Reference: [`rxState` (functional creator)](./rx-state.md), the modern default.
- Reference: [`CompareFn`](./compare-fn.md) · [`KeyCompareMap`](./key-compare-map.md).
- Concept: [Reactive state: global vs local, RxState + signals](/docs/concepts/reactive-state-global-vs-local).
