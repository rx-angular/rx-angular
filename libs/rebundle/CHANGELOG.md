## 1.1.0 (2026-12-18)

### 🚀 Features

- **rebundle:** add an option to turn off the stats table ([#1998](https://github.com/rx-angular/rx-angular/pull/1998), [#2010](https://github.com/rx-angular/rx-angular/issues/2010))

### 🩹 Fixes

- **rebundle:** declare needed dependencies and add an ESM entry ([#1997](https://github.com/rx-angular/rx-angular/pull/1997), [#2009](https://github.com/rx-angular/rx-angular/issues/2009))
- **rebundle:** keep chunks with top-level await out of merge groups ([#1994](https://github.com/rx-angular/rx-angular/pull/1994), [#2008](https://github.com/rx-angular/rx-angular/issues/2008))
- **rebundle:** return output files the way esbuild reports them ([#1993](https://github.com/rx-angular/rx-angular/pull/1993), [#2003](https://github.com/rx-angular/rx-angular/issues/2003))
- **rebundle:** carry over source map, license and chunk name settings ([#1992](https://github.com/rx-angular/rx-angular/pull/1992), [#2004](https://github.com/rx-angular/rx-angular/issues/2004), [#2006](https://github.com/rx-angular/rx-angular/issues/2006))
- **rebundle:** keep outputs and imports outside of the rebundle ([#1991](https://github.com/rx-angular/rx-angular/pull/1991), [#2001](https://github.com/rx-angular/rx-angular/issues/2001), [#2002](https://github.com/rx-angular/rx-angular/issues/2002))

### 🔥 Performance

- **rebundle:** plan reachability merge groups with a dominator tree ([#1995](https://github.com/rx-angular/rx-angular/pull/1995), [#2007](https://github.com/rx-angular/rx-angular/issues/2007))

### ❤️ Thank You

- Julian Jandl @hoebbelsB

## 1.0.2 (2026-11-02)

### 🚀 Features

- ⚠️  **cdk,state,template,isr:** support angular 22 ([#1905](https://github.com/rx-angular/rx-angular/issues/1905))

### Documentation Changes

- **rebundle:** move inline docs into docs app ([#1928](https://github.com/rx-angular/rx-angular/pull/1928), [#1927](https://github.com/rx-angular/rx-angular/issues/1927))

### ⚠️  Breaking Changes

- **cdk,state,template,isr:** support angular 22  ([#1905](https://github.com/rx-angular/rx-angular/issues/1905))
  @rx-angular/cdk now requires @angular/core >=22.0.0.
  * feat(state)!: support angular 22
   BREAKING CHANGE: @rx-angular/state now requires @angular/core >=22.0.0 and @rx-angular/cdk ^22.0.0.
  * feat(template)!: support angular 22
   BREAKING CHANGE: @rx-angular/template now requires @angular/core >=22.0.0 and @rx-angular/cdk ^22.0.0.
  * feat(isr)!: support angular 22
   BREAKING CHANGE: @rx-angular/isr now requires @angular/common, @angular/core and @angular/ssr >=22.0.0.
  * feat(eslint-plugin): support typescript-eslint 8
  * fix(rebundle): allow @nx/devkit 23
  * docs: update start-here package table for v22

### ❤️ Thank You

- ChristopherPHolder
- Julian Jandl @hoebbelsB

## 1.0.1 (2026-07-21)

### 🩹 Fixes

- **rebundle:** improve generator and build output ([4ff36b49](https://github.com/rx-angular/rx-angular/commit/4ff36b49))

### ❤️ Thank You

- ChristopherPHolder

# 1.0.0 (2026-07-03)

### 🚀 Features

- **rebundle:** add rebundle build optimizer ([#1916](https://github.com/rx-angular/rx-angular/pull/1916))

### ❤️ Thank You

- Christopher Holder @ChristopherPHolder
- Julian Jandl @hoebbelsB
- Michael Hladky @rx-angular