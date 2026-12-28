---
id: overview
title: 'Start here'
package: _site
sidebar_label: 'Start here'
sidebar_position: 0
---

import PackageVersion from '@site/src/components/PackageVersion';
import SignalsFirst from '@site/src/components/SignalsFirst';

# Start here

## What RxAngular is

RxAngular is a reactive toolkit for Angular, made of seven focused packages:
state, template, cdk, isr, eslint-plugin, rebundle and speculative-link. It is a
**complement to modern Angular**. Signals, zoneless change detection and native
control flow do the everyday work. RxAngular fits the narrower spots where they
are an awkward fit, namely shared and async-heavy state, high-performance
rendering of large live lists, concurrent scheduling, incremental static
regeneration, build output tuning and route preloading. This page orients you before you pick a package. Each section
below links out to the package that owns the detail.

## The seven packages

State and Template are the two journeys most readers travel. CDK is
the helper layer underneath them. It holds the render strategies, coercing
and transformations that most consumers never import directly. isr,
eslint-plugin, rebundle and speculative-link are standalone tools you add when
you have the specific need.

| Package                                                           | Reach for it when…                                                                                                  | Version                                    | Peers                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------- |
| [`@rx-angular/state`](/docs/packages/state)                       | you need global or shared, complex derived, or async-heavy state (signals already cover local state)                | <PackageVersion name="state" />            | `@angular/core >=22.0.0`   |
| [`@rx-angular/template`](/docs/packages/template)                 | you need high-performance rendering of large live lists, concurrent scheduling, or reactive suspense/error/complete | <PackageVersion name="template" />         | `@angular/core >=22.0.0`   |
| [`@rx-angular/cdk`](/docs/packages/cdk)                           | you are building on the primitives, like render strategies, coercing and transformations                            | <PackageVersion name="cdk" />              | `@angular/core >=22.0.0`   |
| [`@rx-angular/isr`](/docs/packages/isr)                           | you run Angular SSR and want Incremental Static Regeneration                                                        | <PackageVersion name="isr" />              | `@angular/ssr >=22.0.0`    |
| [`@rx-angular/eslint-plugin`](/docs/packages/eslint-plugin)       | you want to enforce reactive discipline or keep a codebase zoneless-ready                                           | <PackageVersion name="eslint-plugin" />    | `eslint >=8.0.0`           |
| [`@rx-angular/rebundle`](/docs/packages/rebundle)                 | you build with esbuild and want fewer, better grouped chunks                                                        | <PackageVersion name="rebundle" />         | none                       |
| [`@rx-angular/speculative-link`](/docs/packages/speculative-link) | navigations wait for lazy routes or their data, and you want both loaded before the click                           | <PackageVersion name="speculative-link" /> | `@angular/router >=22.0.0` |

If you are unsure where to begin, reach for **State** first if your question is
about _data_, and **Template** first if your question is about _rendering_. The
other five are additive.

## See it running

The [demos app](pathname:///demos/) runs every feature live: rendering
directives, render strategies, virtual scrolling, state, actions, effects and
the CDK helpers. Package pages embed the demo of the feature they describe, so
you can try it next to the docs and open its source.

<Demo id="rx-let-essentials" />

## Signals-first positioning

<SignalsFirst />

Angular is **zoneless by default**, and **signals are the default for local
state**. RxAngular is positioned around that reality. It
does not replace `signal()`, `computed()`, or native `@if`/`@for`, and it
does not ask you to bring back Zone.js. It adds value where native Angular is a
poor fit (shared and async state, scheduled rendering, and the reactive template
context) and bridges into signals at the edges. For the split of
when a signal is enough and when RxState complements it, see
[Reactive state: global vs local, RxState + signals](./concepts/reactive-state-global-vs-local.md).

## Install

Install only the package you need. Each is independent:

```bash
npm install @rx-angular/state
npm install @rx-angular/template
npm install @rx-angular/cdk
npm install @rx-angular/isr        # also needs @angular/ssr
npm install @rx-angular/eslint-plugin --save-dev
npm install @rx-angular/rebundle --save-dev
npm install @rx-angular/speculative-link
```

state, template, cdk, isr and speculative-link release in step with Angular.
Install the major version that matches your Angular major. On Angular 21, stay
on the v21 releases. eslint-plugin and rebundle have release lines of their
own. The
Version and Peers columns in the table above list the current lines.

For anything deeper than this orientation, follow the package links above. The
detail lives there.
