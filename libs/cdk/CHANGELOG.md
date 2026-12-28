## 22.1.0 (2026-12-18)

### 🚀 Features

- **cdk:** add rxScheduleTask function ([#1633](https://github.com/rx-angular/rx-angular/pull/1633))
- **cdk/transformations:** support key selector function in toDictionary ([#1056](https://github.com/rx-angular/rx-angular/issues/1056))

### 🩹 Fixes

- **cdk:** emit the rendered items when the list has no changes ([#2034](https://github.com/rx-angular/rx-angular/pull/2034))
- **cdk:** do not lose the error of a render that ended itself ([3727bf19](https://github.com/rx-angular/rx-angular/commit/3727bf19))
- **cdk:** hand over the render error on rxjs 6 too ([48f1e62b](https://github.com/rx-angular/rx-angular/commit/48f1e62b))
- **cdk:** keep a failed list render unfinished when the parent fails too ([416c4708](https://github.com/rx-angular/rx-angular/commit/416c4708))
- **cdk:** release the coalescing scope once per render ([6af0c686](https://github.com/rx-angular/rx-angular/commit/6af0c686))
- **cdk:** let scheduleCD run without options ([3055dc9d](https://github.com/rx-angular/rx-angular/commit/3055dc9d))
- **cdk:** report scheduleCD errors to the ErrorHandler ([2f84361f](https://github.com/rx-angular/rx-angular/commit/2f84361f))
- **template:** keep rxFor rendering after a render error ([42d59140](https://github.com/rx-angular/rx-angular/commit/42d59140))
- **cdk:** forward errors thrown during concurrent strategy work ([102142a5](https://github.com/rx-angular/rx-angular/commit/102142a5))

### 🔥 Performance

- **template:** faster rxFor reconciliation with minimal moves and targeted rendering ([#1976](https://github.com/rx-angular/rx-angular/pull/1976))

### ❤️ Thank You

- Enea Jahollari @eneajaho
- Julian Jandl @hoebbelsB
- Kirill

# 22.0.0 (2026-11-02)

### 🚀 Features

- ⚠️  **cdk,state,template,isr:** support angular 22 ([#1905](https://github.com/rx-angular/rx-angular/issues/1905))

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

- Julian Jandl @hoebbelsB

## 21.1.1 (2026-07-21)

### Documentation Changes

- restructure into Diátaxis and redesign the homepage ([#1913](https://github.com/rx-angular/rx-angular/pull/1913), [#1918](https://github.com/rx-angular/rx-angular/issues/1918))
- fix broken CI status badge URLs ([a8ac8477](https://github.com/rx-angular/rx-angular/commit/a8ac8477))

### ❤️ Thank You

- Enea Jahollari @eneajaho
- Hanna Skryl @hanna-skryl
- hanna-skryl
- Julian Jandl @hoebbelsB
- Kirill
- Michael Hladky @rx-angular

## 21.1.0 (2026-03-17)

### 🚀 Features

- **cdk:** introduce PLATFORM token ([3bfd804f](https://github.com/rx-angular/rx-angular/commit/3bfd804f))
- **cdk:** introduce HydrationTracker utility for SSR ([f7a789cf](https://github.com/rx-angular/rx-angular/commit/f7a789cf))

### ❤️ Thank You

- Enea Jahollari

## 21.0.1 (2026-03-05)

### 🩹 Fixes

- **cdk:** ability to override default strategies ([82b539dd](https://github.com/rx-angular/rx-angular/commit/82b539dd))

### ❤️ Thank You

- Julian Jandl @hoebbelsB

# Changelog

This file was generated using [@jscutlery/semver](https://github.com/jscutlery/semver).

# [21.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@20.1.0...cdk@21.0.0) (2025-12-31)


### Features

* **cdk:** bump peerDependencies ([8d7690c](https://github.com/rx-angular/rx-angular/commit/8d7690c9f6d823e84ebb61c7be08ccfb947eecb6))


### BREAKING CHANGES

* **cdk:** bump angular peerDependencies to version 21



# [20.1.0](https://github.com/rx-angular/rx-angular/compare/cdk@20.0.0...cdk@20.1.0) (2025-11-12)


### Bug Fixes

* **cdk:** preserve prototype chains in array helpers ([#1874](https://github.com/rx-angular/rx-angular/issues/1874)) ([8534203](https://github.com/rx-angular/rx-angular/commit/8534203f41e0e175c959018b07a40d1e61ffd16e))


### Features

* upgrade nx & ng dependencies ([2e48488](https://github.com/rx-angular/rx-angular/commit/2e4848804bb6efbe1ce53f061e4b2c57df161bed))



# [20.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@19.1.0...cdk@20.0.0) (2025-07-14)


### Features

* **cdk:** bump peerDependency to @angular/core ^20 ([5d09b55](https://github.com/rx-angular/rx-angular/commit/5d09b55d7067eeadab8185f324a1c99c862faecd))


### BREAKING CHANGES

* **cdk:** bump ng to version 20



# [19.1.0](https://github.com/rx-angular/rx-angular/compare/cdk@19.0.1...cdk@19.1.0) (2025-01-09)


### Bug Fixes

* properly include files in tsconfig ([7d26e82](https://github.com/rx-angular/rx-angular/commit/7d26e8200b0e11449e2f1273893c2644eee506da))


### Features

* **cdk:** added provideRxRenderStrategies provider function ([5c78bbf](https://github.com/rx-angular/rx-angular/commit/5c78bbfea23237e079e3334fd6393d25794d1b1b))
* **cdk:** introduce new reconciliation algorithm & RxLiveCollection ([568d8b1](https://github.com/rx-angular/rx-angular/commit/568d8b1e2024662305c8d9783264de6cd54c267b))



## [19.0.1](https://github.com/rx-angular/rx-angular/compare/cdk@19.0.0...cdk@19.0.1) (2024-12-23)


### Bug Fixes

* replace toObservableMicrotask private API with proper solution ([339b2e3](https://github.com/rx-angular/rx-angular/commit/339b2e3e69e2ed49d368f33c45fa0bdaac8820f4))



# [19.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@18.0.0...cdk@19.0.0) (2024-12-05)


### Features

* **cdk:** upgrade to ng-19 ([fb1dc6a](https://github.com/rx-angular/rx-angular/commit/fb1dc6a4f45b71853dc5a2511915b763fb11f42a))


### BREAKING CHANGES

* **cdk:** bump peerDependency to angular 19



# [18.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@17.1.0...cdk@18.0.0) (2024-05-31)


### Features

* **template:** set the parent flag to false by default ([e41e2f2](https://github.com/rx-angular/rx-angular/commit/e41e2f24c4d831b0800266a6af8cb9700eb62a76))
* upgrade to ng 18 ([#1730](https://github.com/rx-angular/rx-angular/issues/1730)) ([c2b2873](https://github.com/rx-angular/rx-angular/commit/c2b2873f9f1a5bdf06a751226f65ea9149afadcf))


### BREAKING CHANGES

* bump peerDependency to @angular/core to ^18.0.0

* feat: upgrade to ng 18

* chore: add missing @angular/build dev dependency

* chore: update CI to node 20
* **template:** It is possible that this change breaks the integration with 3rd party libraries, that are not up to date. If you are using the @rx-angular/template directives to project content into other components which don't use the new signal queries, they might not work properly anymore.
In order to fix this, you might want to set the parent flag to true on a global scope by providing an `RX_RENDER_STRATEGIES_CONFIG`. Another option is to set `parent: true` on a per directive basis.
Read more about this here: https://www.rx-angular.io/docs/template/performance-issues/handling-view-and-content-queries & here: https://push-based.io/article/new-features-for-rxangular-native-signal-support-and-improved-state#the-parent-flag-gets-deprecated



# [17.1.0](https://github.com/rx-angular/rx-angular/compare/cdk@17.0.1...cdk@17.1.0) (2024-05-17)


### Features

* accept subscribable on rx-let input ([#1721](https://github.com/rx-angular/rx-angular/issues/1721)) ([897a5b0](https://github.com/rx-angular/rx-angular/commit/897a5b00e4101f1ab6463f4386aa7dff876dc840))
* **template:** deprecate parent flag ([a4592e3](https://github.com/rx-angular/rx-angular/commit/a4592e3d26df6567ff4214bc907b245068ac9436))



## [17.0.1](https://github.com/rx-angular/rx-angular/compare/cdk@17.0.0...cdk@17.0.1) (2024-03-03)


### Bug Fixes

* **cdk:** use `globalThis` instead of `ɵglobal` in zone-config ([384c423](https://github.com/rx-angular/rx-angular/commit/384c423f999bf770a46d1d015506234abaad03a6)), closes [#1670](https://github.com/rx-angular/rx-angular/issues/1670)



# [17.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@16.0.0...cdk@17.0.0) (2023-11-17)


### Bug Fixes

* bump ng-morph to v4.0.3 ([1766127](https://github.com/rx-angular/rx-angular/commit/1766127764326a471b11b4ad4c4f1b67dd12807a))


### Features

* bump Angular to v17 ([a814fb6](https://github.com/rx-angular/rx-angular/commit/a814fb66d396410e695e47a72e499a6d1cca213a))


### BREAKING CHANGES

* Minimum required `@angular/core` version is now `^17.0.0`



# [16.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@15.0.0...cdk@16.0.0) (2023-06-20)


### Bug Fixes

* **cdk:** update typing for coercing functions ([#1532](https://github.com/rx-angular/rx-angular/issues/1532)) ([cac56ab](https://github.com/rx-angular/rx-angular/commit/cac56ab631b9c408fcd11db3ba0a4f6eda083e1e)), closes [#1516](https://github.com/rx-angular/rx-angular/issues/1516)


### Features

* bump Angular to v16 ([31621e6](https://github.com/rx-angular/rx-angular/commit/31621e6cea295a3774a7ac07b91f4df75ba95c32))


### BREAKING CHANGES

* Minimum required `@angular/core` version is now `^16.0.0`.



# [15.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@14.0.0...cdk@15.0.0) (2023-04-12)


### Features

* upgrade Angular to v15 ([a9938bc](https://github.com/rx-angular/rx-angular/commit/a9938bcb7b7df7d0557d9c682ada9cce55ad495e))


### BREAKING CHANGES

* The required `@angular/core` version is now `^15.0.0`.



# [14.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@2.0.0...cdk@14.0.0) (2023-04-11)


### Features

* upgrade Angular to v14 ([55ca73a](https://github.com/rx-angular/rx-angular/commit/55ca73a84dc03a29e56a8eb65093d42e0b148aa9))


### BREAKING CHANGES

* The required `@angular/core` version is now `^14.0.0`.



# [2.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0...cdk@2.0.0) (2023-03-06)


### Code Refactoring

* **cdk:** drop `@rx-angular/cdk/zone-less/rxjs` wrappers ([ce7889a](https://github.com/rx-angular/rx-angular/commit/ce7889addb6119e63b6a87ad75a617909fc6411e))
* **cdk:** remove global strategy ([da7758d](https://github.com/rx-angular/rx-angular/commit/da7758d3c7fb19a39a2849fb7624c52c5e946dfb))


### Features

* upgrade to Angular v13 ([76ac5d3](https://github.com/rx-angular/rx-angular/commit/76ac5d3e9dbfaa2de368d7128f4c9aacb094c085))


### BREAKING CHANGES

* **cdk:** The cdk library no longer export the set of zone-less RxJS wrappers, they moved in a [new repository](https://github.com/rx-angular/rxjs-zone-less) and now available under `rxjs-zone-less` on NPM.
* **cdk:** The global render-strategy is no longer available.
* The required Angular version is now `>=13.0.0`.



# [1.0.0](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-rc.4...cdk@1.0.0) (2023-01-29)


### Bug Fixes

* bump ng-morph to fix vulnerabilities ([7534535](https://github.com/rx-angular/rx-angular/commit/75345358de107f3a8ab13fb32a8c96ca7f3c8fc0)), closes [#1493](https://github.com/rx-angular/rx-angular/issues/1493)


### Features

* **template:** use default strategy names type for template hint ([59885d0](https://github.com/rx-angular/rx-angular/commit/59885d010d3eb5e1d80c0e2840496cc78614e2c9))



# [1.0.0-rc.4](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-rc.3...cdk@1.0.0-rc.4) (2022-12-24)


### Bug Fixes

* **cdk:** account for NgZone execution time ([c31556c](https://github.com/rx-angular/rx-angular/commit/c31556ccbc4ddaf02e5b68343dda19d35e150430))
* **cdk:** make sure tasks queued by NgZone are also executed ([c07edbb](https://github.com/rx-angular/rx-angular/commit/c07edbbec95ed9c2f20a2388280891516ec5f8ea))


### Features

* **cdk:** template-manager: add ability to dynamically configure templates ([c226b88](https://github.com/rx-angular/rx-angular/commit/c226b88cea36844a58a9b7fbd42dd5beb87eb2f3))



# [1.0.0-rc.3](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-rc.2...cdk@1.0.0-rc.3) (2022-11-15)

### Bug Fixes

- turn off updating deps in dist package.json ([faec3d4](https://github.com/rx-angular/rx-angular/commit/faec3d492a513d13cf78c4d2248a0dfbf18e5a52)), closes [#1405](https://github.com/rx-angular/rx-angular/issues/1405)

### Features

- **cdk:** remove unused fields from RxTemplateSettings model ([c203757](https://github.com/rx-angular/rx-angular/commit/c203757521582fc6777496a1f7c945799fc86771))
- **cdk:** templateNotifier: handle initial suspense state based on observable value ([8e87101](https://github.com/rx-angular/rx-angular/commit/8e87101eefdcb9643238fbde6e526f8f72eb47a5))

### BREAKING CHANGES

- **cdk:** removed unused fields from RxTemplateSettings interface

# [1.0.0-rc.2](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-rc.1...cdk@1.0.0-rc.2) (2022-09-13)

### Bug Fixes

- **cdk:** use rxjs version 6 compatible imports ([a37caa0](https://github.com/rx-angular/rx-angular/commit/a37caa04bde42c07501da5072bfa92272422d14f))

### Performance Improvements

- **cdk:** adjust default frameFrate and frame budget computation ([e66f169](https://github.com/rx-angular/rx-angular/commit/e66f169ffc012db324c9b012f77fed8e44337282))

# [1.0.0-rc.1](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-rc.0...cdk@1.0.0-rc.1) (2022-08-28)

### Bug Fixes

- **cdk:** list-template-manager: properly apply changes from iterableDiffer ([9718fdd](https://github.com/rx-angular/rx-angular/commit/9718fdd8f45b754d99b875e27b0a9ac07248bab1))

### Features

- **cdk:** improve template-notifier suspense handling ([a6bfd05](https://github.com/rx-angular/rx-angular/commit/a6bfd053a2256b64a28dc7cfe00129a35128f40c))
- **cdk:** support template-triggers ([940f36c](https://github.com/rx-angular/rx-angular/commit/940f36cad908ae28e9c29e0d11f3e5fa9736bb2a))
- **template:** remove leading $ on RxViewContext properties ([16aab61](https://github.com/rx-angular/rx-angular/commit/16aab61ceb16216ed36defe066e4f40804140afa))

### Performance Improvements

- **cdk:** optimize list change handling ([03d1c95](https://github.com/rx-angular/rx-angular/commit/03d1c956389c910cb010d6d82e3a41ddbf74600c))

### BREAKING CHANGES

- **template:** context variables for error, suspense and complete were renamed, refer to #431
- **cdk:** template-notifier does not emit suspense if the input observable has a value

# [1.0.0-rc.0](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-beta.3...cdk@1.0.0-rc.0) (2022-08-28)

### Features

- **cdk:** deprecate global StrategyCredentials and replace with native ([#1389](https://github.com/rx-angular/rx-angular/issues/1389)) ([f46e837](https://github.com/rx-angular/rx-angular/commit/f46e837137cefd2753b331c0bb3d249aa286905b))

# [1.0.0-beta.3](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-beta.2...cdk@1.0.0-beta.3) (2022-06-07)

### Bug Fixes

- add missing peerDependencies ([223b751](https://github.com/rx-angular/rx-angular/commit/223b751b9c14f67fe803d84872ffe56b005373c6)), closes [#1261](https://github.com/rx-angular/rx-angular/issues/1261)
- **cdk:** fix rxjs schedulers & deprecate zone-less/rxjs ([9dc3483](https://github.com/rx-angular/rx-angular/commit/9dc34832c5bb2fca123fc9e328cb96c800f40c82))
- **cdk:** requestPaint should force a paint ([1f5b6bb](https://github.com/rx-angular/rx-angular/commit/1f5b6bba7e1cb5fa4a22331d90e65bb8a0b38d29))
- **cdk:** resolve null error in template-notifier ([68616a8](https://github.com/rx-angular/rx-angular/commit/68616a8af80323512bb638760f6695a15767c02b)), closes [#1106](https://github.com/rx-angular/rx-angular/issues/1106)

### Features

- **template:** introduce experimental rx-if directive ([#1251](https://github.com/rx-angular/rx-angular/issues/1251)) ([4f8c4ac](https://github.com/rx-angular/rx-angular/commit/4f8c4ac991ba8a6fad032ba461c31a17e3573c82))

### Performance Improvements

- **cdk:** coalesce and optimize parent notification ([#1262](https://github.com/rx-angular/rx-angular/issues/1262)) ([9d1d099](https://github.com/rx-angular/rx-angular/commit/9d1d099608ffe848af207475a51f3788b94ca8bc))
- **cdk:** improve ngZone aware scheduler poc ([f6bab88](https://github.com/rx-angular/rx-angular/commit/f6bab88e096a6bbce225764480921f51e4024ae0))
- coalesce ngZone PoC ([668c28a](https://github.com/rx-angular/rx-angular/commit/668c28ad0fb949666c58b27468188d759cfaf5c0))
- remove main entry point ([#1228](https://github.com/rx-angular/rx-angular/issues/1228)) ([4cc9a73](https://github.com/rx-angular/rx-angular/commit/4cc9a73bf3a20c8c96b09e523abf5c3a86d02635))
- stay in ngZone as long as no new ngZone was provided ([117cb6b](https://github.com/rx-angular/rx-angular/commit/117cb6bc119536869731bd9e93ae2c1183dd7be2))

## [0.0.0-beta.2](/compare/cdk@1.0.0-beta.1...cdk@1.0.0-beta.2) (2022-02-27)

### Bug Fixes

- **cdk:** compat for jest and Angular 12

# [1.0.0-beta.1](/compare/cdk@1.0.0-beat.1...cdk@1.0.0-beta.1) (2022-02-08)

### Bug Fixes

- **cdk:** use refCount in shareReplay 801d90f
- drop `@nrwl/tao` deep import 6eeae5e
- migrate `@rx-angular/zone-less` as well 78c1ec6
- **template:** Rxfor template typings (#1198) 5830f38, closes #1198

### Performance Improvements

- improve migrations perf 44eccda

# [1.0.0-beta.0](/compare/cdk@1.0.0-alpha.11...cdk@1.0.0-beta.0) (2022-02-02)

### Bug Fixes

- **cdk:** support rxjs 6 (#1183) 98749c8, closes #1183
- **docs:** adjust headline and add link to strategies 8bf672d
- **docs:** update strategyProvider docs f290142

### Features

- **docs:** add readme file to rxStrategyProvider 0675dac
- enable Ivy with partial compilation mode (#1186) eddaf20, closes #1186

### Performance Improvements

- move getUnpatchedApi into sun-package and avoid zone-less package (#1035) 170ab7a, closes #1035
- zone less sub modules f765336

### New zone-less sub entry points

With this version a migration was introduced, which migrates your codebase automatically to the new sub entry points.
run the migration:

```bash
ng update @rx-angular/cdk
// or
nx migrate @rx-angular/cdk
nx migrate --run-migrations
```

| item                      | from                        | to                                  |
| ------------------------- | --------------------------- | ----------------------------------- |
| `Promise`                 | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `requestAnimationFrame`   | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `cancelAnimationFrame`    | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `setInterval`             | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `clearInterval`           | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `setTimeout`              | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `clearTimeout`            | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `unpatchAddEventListener` | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/browser` |
| `interval`                | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `timer`                   | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `fromEvent`               | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `asyncScheduler`          | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `asapScheduler`           | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `queueScheduler`          | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |
| `animationFrameScheduler` | `@rx-angular/cdk/zone-less` | `@rx-angular/cdk/zone-less/rxjs`    |

# [1.0.0-alpha.11](/compare/cdk@1.0.0-alpha.10...cdk@1.0.0-alpha.11) (2021-11-16)

### Bug Fixes

- **cdk-render-strategies:** don't send complete event to strategy-behavior (#954) 8df99ea, closes #954

### Features

- add ability to rxLet and push to take static values (#1033) 42d7a81, closes #1033

### New library structure

With this version a migration was introduced, which migrates your codebase automatically to the new sub entry points.
run the migration:

```bash
ng update @rx-angular/cdk
// or
nx migrate @rx-angular/cdk
nx migrate --run-migrations
```

| item                            | from              | to                                    |
| ------------------------------- | ----------------- | ------------------------------------- |
| `RxCoalescingOptions`           | `@rx-angular/cdk` | `@rx-angular/cdk/coalescing`          |
| `coalescingObj`                 | `@rx-angular/cdk` | `@rx-angular/cdk/coalescing`          |
| `coalesceWith`                  | `@rx-angular/cdk` | `@rx-angular/cdk/coalescing`          |
| `coalescingManager`             | `@rx-angular/cdk` | `@rx-angular/cdk/coalescing`          |
| `CoalescingManager`             | `@rx-angular/cdk` | `@rx-angular/cdk/coalescing`          |
| `coerceObservable`              | `@rx-angular/cdk` | `@rx-angular/cdk/coercing`            |
| `coerceObservableWith`          | `@rx-angular/cdk` | `@rx-angular/cdk/coercing`            |
| `coerceDistinctObservable`      | `@rx-angular/cdk` | `@rx-angular/cdk/coercing`            |
| `coerceDistinctWith`            | `@rx-angular/cdk` | `@rx-angular/cdk/coercing`            |
| `coerceAllFactory`              | `@rx-angular/cdk` | `@rx-angular/cdk/coercing`            |
| `cancelCallback`                | `@rx-angular/cdk` | `@rx-angular/cdk/internals/scheduler` |
| `scheduleCallback`              | `@rx-angular/cdk` | `@rx-angular/cdk/internals/scheduler` |
| `forceFrameRate`                | `@rx-angular/cdk` | `@rx-angular/cdk/internals/scheduler` |
| `PriorityLevel`                 | `@rx-angular/cdk` | `@rx-angular/cdk/internals/scheduler` |
| `RxStrategyProvider`            | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `ScheduleOnStrategyOptions`     | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RX_CONCURRENT_STRATEGIES`      | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxConcurrentStrategies`        | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RX_NATIVE_STRATEGIES`          | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxNativeStrategies`            | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `onStrategy`                    | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `strategyHandling`              | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxStrategies`                  | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxStrategyNames`               | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxDefaultStrategyNames`        | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxConcurrentStrategyNames`     | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxNativeStrategyNames`         | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxCustomStrategyCredentials`   | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxStrategyCredentials`         | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxRenderBehavior`              | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxRenderWork`                  | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RX_ANGULAR_CONFIG`             | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RX_ANGULAR_DEFAULTS`           | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `RxAngularConfig`               | `@rx-angular/cdk` | `@rx-angular/cdk/render-strategies`   |
| `ObservableAccumulation`        | `@rx-angular/cdk` | `@rx-angular/cdk/internals/core`      |
| `ObservableMap`                 | `@rx-angular/cdk` | `@rx-angular/cdk/internals/core`      |
| `accumulateObservables`         | `@rx-angular/cdk` | `@rx-angular/cdk/internals/core`      |
| `getZoneUnPatchedApi`           | `@rx-angular/cdk` | `@rx-angular/cdk/internals/core`      |
| `templateHandling`              | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxBaseTemplateNames`           | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxRenderAware`                 | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxViewContext`                 | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `rxBaseTemplateNames`           | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxTemplateManager`             | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `createTemplateManager`         | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxNotificationTemplateNameMap` | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxListManager`                 | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `createListTemplateManager`     | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxListViewComputedContext`     | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxDefaultListViewContext`      | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxListViewContext`             | `@rx-angular/cdk` | `@rx-angular/cdk/template`            |
| `RxNotificationKind`            | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxNotification`                | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxCompleteNotification`        | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxErrorNotification`           | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxNextNotification`            | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxNotificationValue`           | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `RxSuspenseNotification`        | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `toRxErrorNotification`         | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `toRxSuspenseNotification`      | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `toRxCompleteNotification`      | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `templateTriggerHandling`       | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `rxMaterialize`                 | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `createTemplateNotifier`        | `@rx-angular/cdk` | `@rx-angular/cdk/notifications`       |
| `Promise`                       | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `requestAnimationFrame`         | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `cancelAnimationFrame`          | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `setInterval`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `clearInterval`                 | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `setTimeout`                    | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `clearTimeout`                  | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `unpatchAddEventListener`       | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `interval`                      | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `timer`                         | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `fromEvent`                     | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `asyncScheduler`                | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `asapScheduler`                 | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `queueScheduler`                | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `animationFrameScheduler`       | `@rx-angular/cdk` | `@rx-angular/cdk/zone-less`           |
| `focusEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `mouseEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `wheelEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `inputEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `formControlsEvents`            | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `keyboardEvents`                | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `vrEvents`                      | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `mSGestureEvents`               | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `printEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `networkEvents`                 | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `audioEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `compositionEvents`             | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `touchEvents`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `globalEvents`                  | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `websocketEvents`               | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `xhrEvents`                     | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `windowEvents`                  | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `allEvents`                     | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `EventTarget`                   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `RxZoneFlagsHelperFunctions`    | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `RxZoneGlobalConfigurations`    | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `RxZoneTestConfigurations`      | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `RxZoneRuntimeConfigurations`   | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |
| `zoneConfig`                    | `@rx-angular/cdk` | `@rx-angular/cdk/zone-configurations` |

# [1.0.0-alpha.10](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.9...cdk@1.0.0-alpha.10) (2021-08-23)

- **cdk:** fix RxJS7 update ([#907](https://github.com/rx-angular/rx-angular/pull/907)) ([674d584]()

# [1.0.0-alpha.9](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.7...cdk@1.0.0-alpha.9) (2021-08-16)

### Bug Fixes

- **cdk:** setup polyfills for non browser environments in scheduler ([#820](https://github.com/rx-angular/rx-angular/issues/820)) ([674d584](https://github.com/rx-angular/rx-angular/commit/674d5847d709380d6e6bee6e5e230ae36b688818))
- **cdk:** skip logging irelevant browser API error ([#741](https://github.com/rx-angular/rx-angular/issues/741)) ([78a624f](https://github.com/rx-angular/rx-angular/commit/78a624f993a63327ffce2fcd4ce032d693deb129))
- **demos:** fix most of the demos ([#640](https://github.com/rx-angular/rx-angular/issues/640)) ([3d443e9](https://github.com/rx-angular/rx-angular/commit/3d443e927ccc90f2bc7919c7364e3f3ab5cb8595))

### Features

- **cdk:** add accumulateObservable creation function ([#582](https://github.com/rx-angular/rx-angular/issues/582)) ([65250ba](https://github.com/rx-angular/rx-angular/commit/65250ba15ab2c6569a00b0d82c57be9ba54787c8))
- **cdk:** improve rendering error handling ([#626](https://github.com/rx-angular/rx-angular/issues/626)) ([0437438](https://github.com/rx-angular/rx-angular/commit/0437438112c42b8f072b219d599d5ea8d68b30bc))
- **cdk:** move scheduler into `internals/scheduler` ([#725](https://github.com/rx-angular/rx-angular/issues/725)) ([26aedbd](https://github.com/rx-angular/rx-angular/commit/26aedbd5c3f78e65d40797e3c310e797f00c426f))
- **cdk:** swap arguments in the `getZoneUnPatchedApi` to benefit from autocomplete ([#707](https://github.com/rx-angular/rx-angular/issues/707)) ([6d5341d](https://github.com/rx-angular/rx-angular/commit/6d5341d22d5e24bf55289654989d3c11dd47c1e8))
- **zone-configuration:** add ts docs to zone configuration ([#667](https://github.com/rx-angular/rx-angular/issues/667)) ([da4eb77](https://github.com/rx-angular/rx-angular/commit/da4eb776747c0e812e2fea1c4eac533db71d04cb))
- **coercing:** add ts docs to coercing
- **coalescing:** add ts docs to coalescing

### Performance Improvements

- **cdk:** decouple `notifications` into a lib ([#782](https://github.com/rx-angular/rx-angular/issues/782)) ([3032b69](https://github.com/rx-angular/rx-angular/commit/3032b696a909bd9066572584fd2fbb1a132fb730))
- **cdk:** decouple `zone-configurations` into its own library ([#728](https://github.com/rx-angular/rx-angular/issues/728)) ([4f35bfa](https://github.com/rx-angular/rx-angular/commit/4f35bfaf2a65333b3eff2f74671ad2c443946ca4))
- **cdk:** decouple `zone-less` into its own self-contained library ([#688](https://github.com/rx-angular/rx-angular/issues/688)) ([bf561e8](https://github.com/rx-angular/rx-angular/commit/bf561e837b37c25ae2ce5430eb861f08ec9c0204))
- **cdk:** move `coercing` into lib ([#730](https://github.com/rx-angular/rx-angular/issues/730)) ([803412b](https://github.com/rx-angular/rx-angular/commit/803412b8f00d1e0b31f07ced1a2951e445b48546))
- **cdk:** use existing `rxjs` schedulers ([#700](https://github.com/rx-angular/rx-angular/issues/700)) ([15d0333](https://github.com/rx-angular/rx-angular/commit/15d0333d74b4da56407a7514f2cc50b7db82c93d))

# [1.0.0-alpha.8](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.7...cdk@1.0.0-alpha.8) (2021-04-13)

### Features

- **cdk:** improve rendering error handling ([#626](https://github.com/rx-angular/rx-angular/issues/626)) ([0437438](https://github.com/rx-angular/rx-angular/commit/0437438112c42b8f072b219d599d5ea8d68b30bc))

# [1.0.0-alpha.7](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.6...cdk@1.0.0-alpha.7) (2021-03-27)

### Bug Fixes

- **cdk, template:** remove window object access ([#599](https://github.com/rx-angular/rx-angular/issues/599)) ([47b6dbb](https://github.com/rx-angular/rx-angular/commit/47b6dbb66deac7b44cb7aa0f348bc45cd64541fb)), closes [#579](https://github.com/rx-angular/rx-angular/issues/579)

### Features

- **cdk:** infer `getZoneUnPatchedApi` return type and fix types for existing functions ([#603](https://github.com/rx-angular/rx-angular/issues/603)) ([1692653](https://github.com/rx-angular/rx-angular/commit/1692653c8c6cada97fb37af176ca9a41ef93e35d))
- **zone-config:** update zone-config docs and linking ([#627](https://github.com/rx-angular/rx-angular/issues/627)) ([adb613d](https://github.com/rx-angular/rx-angular/commit/adb613daed5767e184135ddd2efe48fa9522a5dd))

# [1.0.0-alpha.6](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.4...cdk@1.0.0-alpha.6) (2021-03-14)

### Bug Fixes

- **zone-config:** Update zone cfg api ([#598](https://github.com/rx-angular/rx-angular/issues/598)) ([8dadf40](https://github.com/rx-angular/rx-angular/commit/8dadf40007c85c8794d21317a702a743100fc1c2))
- **zone-config:** zone-config tests ([#600](https://github.com/rx-angular/rx-angular/issues/600)) ([517e0cf](https://github.com/rx-angular/rx-angular/commit/517e0cf55e38e068c9127395395d1cc63b7b405b))
- **list-manager:** fix list manager return value when no changes happened but values arrived ([#588](https://github.com/rx-angular/rx-angular/issues/588)) ([220be51](https://github.com/rx-angular/rx-angular/commit/220be517d65fc70f851cc3a24bddcd28251d85dd))

# [1.0.0-alpha.5](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.4...cdk@1.0.0-alpha.5) (2021-03-10)

### Bug Fixes

- Fix change detection not running inside the zone when `patchZone` is truthy https://github.com/rx-angular/rx-angular/pull/590
  This change should fix a lot of cdnage detection issues related to event listeners. Special THX to @arturovt

# [1.0.0-alpha.4](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.2...cdk@1.0.0-alpha.4) (2021-02-27)

### Bug Fixes

- ng-packagr builds ([#553](https://github.com/rx-angular/rx-angular/issues/553)) ([cfd4711](https://github.com/rx-angular/rx-angular/commit/cfd47112c12bf7333e657c2f6b6e79d3d3eccda4))
- update typings, allow values in template slots

### Features

- **cdk:** improve template manager view-context ([#561](https://github.com/rx-angular/rx-angular/issues/561)) ([f58b9a2](https://github.com/rx-angular/rx-angular/commit/f58b9a2f147f3ca3cd89038a4603bd2ea0f2fe25))

# [1.0.0-alpha.3](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.2...cdk@1.0.0-alpha.3) (2021-02-24)

### Bug Fixes

- **cdk:** ng-packagr builds ([#553](https://github.com/rx-angular/rx-angular/issues/553)) ([cfd4711](https://github.com/rx-angular/rx-angular/commit/cfd47112c12bf7333e657c2f6b6e79d3d3eccda4))
  removed imports and dependencies to scheduler

# [1.0.0-alpha.2](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.0...cdk@1.0.0-alpha.2) (2021-02-23)

### Bug Fixes

- **cdk:** add scheduler

# [1.0.0-alpha.1](https://github.com/rx-angular/rx-angular/compare/cdk@1.0.0-alpha.0...cdk@1.0.0-alpha.1) (2021-02-22)

### Bug Fixes

- **cdk:** adopt build ([cbc59d3](https://github.com/rx-angular/rx-angular/commit/cbc59d3b05032154ef7829822a6d5fd59ce82010))
- **cdk:** fix build ([e9b6d2d](https://github.com/rx-angular/rx-angular/commit/e9b6d2d51e85d25335f6ded794450df860badaca))

### Features

- **cdk:** harmonize API ([#548](https://github.com/rx-angular/rx-angular/issues/548)) ([054d3e5](https://github.com/rx-angular/rx-angular/commit/054d3e573fc305f0b51e9f48c8dcb85554bf532f))

# 1.0.0-alpha.0 (2021-02-21)

### Bug Fixes

- **cdk:** adopt build ([cbc59d3](https://github.com/rx-angular/rx-angular/commit/cbc59d3b05032154ef7829822a6d5fd59ce82010))
- **cdk:** fix build ([e9b6d2d](https://github.com/rx-angular/rx-angular/commit/e9b6d2d51e85d25335f6ded794450df860badaca))

### Features

- **cdk:** add zone-config ([#492](https://github.com/rx-angular/rx-angular/issues/492)) ([35f2d9b](https://github.com/rx-angular/rx-angular/commit/35f2d9b703401552318f6be665f3442212e43ae1))
- **cdk:** docs and tests ([ce29d15](https://github.com/rx-angular/rx-angular/commit/ce29d15916c676b29d5159121d35605cbcc96885))
- **cdk:** setup render-strategies and template-management ([#489](https://github.com/rx-angular/rx-angular/issues/489)) ([8cbcdbd](https://github.com/rx-angular/rx-angular/commit/8cbcdbde2283327d3a6b404f564b46751f039d1b))
