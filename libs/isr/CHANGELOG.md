## 22.0.1 (2026-12-18)

This was a version bump only for isr to align it with other projects, there were no code changes.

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

## 21.0.2 (2026-07-21)

### Documentation Changes

- restructure into Diátaxis and redesign the homepage ([#1913](https://github.com/rx-angular/rx-angular/pull/1913), [#1918](https://github.com/rx-angular/rx-angular/issues/1918))

### ❤️ Thank You

- Enea Jahollari @eneajaho
- Hanna Skryl @hanna-skryl
- Julian Jandl @hoebbelsB
- Kirill
- Michael Hladky @rx-angular

## 21.0.1 (2026-03-05)

This was a version bump only for isr to align it with other projects, there were no code changes.

# Changelog

This file was generated using [@jscutlery/semver](https://github.com/jscutlery/semver).

# [21.0.0](https://github.com/rx-angular/rx-angular/compare/isr@20.0.0...isr@21.0.0) (2025-12-31)


### Features

* **isr:** bump peerDependencies ([e9e2a46](https://github.com/rx-angular/rx-angular/commit/e9e2a466f22c6bcd64d7123a5c3605df1d766726))


### BREAKING CHANGES

* **isr:** bump angular peerDependencies to version 21



# [20.0.0](https://github.com/rx-angular/rx-angular/compare/isr@19.0.0...isr@20.0.0) (2025-11-12)


### Features

* **isr:** add AngularNodeAppEngine as a render engine option ([#1888](https://github.com/rx-angular/rx-angular/issues/1888)) ([a9fecc0](https://github.com/rx-angular/rx-angular/commit/a9fecc09d8c52bff3bbd9f83e4399c3527a1d966))
* **isr:** bump peerDependency to @angular/core ^20 ([#1883](https://github.com/rx-angular/rx-angular/issues/1883)) ([73d0743](https://github.com/rx-angular/rx-angular/commit/73d07438941927d48fd3907a8db0c8f7f7764da7))
* upgrade nx & ng dependencies ([2e48488](https://github.com/rx-angular/rx-angular/commit/2e4848804bb6efbe1ce53f061e4b2c57df161bed))


### BREAKING CHANGES

* **isr:** bump ng to version 20



# [19.0.0](https://github.com/rx-angular/rx-angular/compare/isr@18.1.0...isr@19.0.0) (2024-12-05)


### Bug Fixes

* **isr:** fix eslint issue ([08b814f](https://github.com/rx-angular/rx-angular/commit/08b814f323a22b94e2419e2c0146d1a88e9745ff))


### Features

* **isr:** add custom cache key generation logic ([821bd12](https://github.com/rx-angular/rx-angular/commit/821bd1202ef7ad7582a0013ad871f6e51a59a6e1))
* **isr:** upgrade to ng-19 ([faa25ed](https://github.com/rx-angular/rx-angular/commit/faa25ed818f9d7b317dd1fdf17209a723042dc84))


### BREAKING CHANGES

* **isr:** bump peerDependency to angular 19



# [18.1.0](https://github.com/rx-angular/rx-angular/compare/isr@18.0.3...isr@18.1.0) (2024-09-04)


### Bug Fixes

* format ([17f2ee8](https://github.com/rx-angular/rx-angular/commit/17f2ee8a19dbe41905e68ceb0b9625c641f5a639))
* **isr:** fix breaking changes with the new modifyGeneratedHtml config ([#1766](https://github.com/rx-angular/rx-angular/issues/1766)) ([0bb7443](https://github.com/rx-angular/rx-angular/commit/0bb7443a2f51c0ae12a82fc40d763ea435a9a2e5))
* **isr:** in memory cache handler should use extends  [#1736](https://github.com/rx-angular/rx-angular/issues/1736) ([3f91916](https://github.com/rx-angular/rx-angular/commit/3f919167f68a1bc969e95876d81a4dbace306fc1))
* **isr:** use modifyGeneratedHtml in all cache generation process ([#1760](https://github.com/rx-angular/rx-angular/issues/1760)) ([e59ffb5](https://github.com/rx-angular/rx-angular/commit/e59ffb542d7e539ffc8b0c3e34f37332107dd5cb)), closes [#1758](https://github.com/rx-angular/rx-angular/issues/1758)


### Features

* handle query string for filesystem cache [#1690](https://github.com/rx-angular/rx-angular/issues/1690) ([445a319](https://github.com/rx-angular/rx-angular/commit/445a3196061da7ca3198e50517001b53be29ebb2))
* **isr:** add allowed query params options [#1743](https://github.com/rx-angular/rx-angular/issues/1743) ([#1757](https://github.com/rx-angular/rx-angular/issues/1757)) ([5af9ab2](https://github.com/rx-angular/rx-angular/commit/5af9ab2d41c1472c2d917b4a8dd5549b3cd72618))
* **isr:** added background revalidation and non-blocking render ([65221e5](https://github.com/rx-angular/rx-angular/commit/65221e5cf9dcaeff8c1333aa8e08e3d638fb7db6))



## [18.0.3](https://github.com/rx-angular/rx-angular/compare/isr@18.0.2...isr@18.0.3) (2024-08-23)


### Bug Fixes

* **isr:** filter urlsOnHold by cacheKey instead of url ([bca4374](https://github.com/rx-angular/rx-angular/commit/bca4374d19dc7c26a57cc431ffc1644ec9a54830))
* **isr:** handle response sent in render ([a553e5b](https://github.com/rx-angular/rx-angular/commit/a553e5bd1dd552f1a4193b35ae418da9eda5d90f))



## [18.0.2](https://github.com/rx-angular/rx-angular/compare/isr@18.0.1...isr@18.0.2) (2024-07-11)


### Bug Fixes

* **isr:** fix import path ([2935422](https://github.com/rx-angular/rx-angular/commit/29354220cf6b0f1c758903288f9aa84c2bda2a2e))
* **isr:** refactor regeneration function ([622964e](https://github.com/rx-angular/rx-angular/commit/622964ecf5ac3f747b3de7999b65bd6bccc24942))



## [18.0.1](https://github.com/rx-angular/rx-angular/compare/isr@18.0.0...isr@18.0.1) (2024-06-06)


### Bug Fixes

* **isr:** invalidation issue with url ([4622995](https://github.com/rx-angular/rx-angular/commit/4622995fd1eadd0940b6578de370d9c8a92a3b75))



# [18.0.0](https://github.com/rx-angular/rx-angular/compare/isr@17.1.0...isr@18.0.0) (2024-05-31)


### Features

* **isr:** add `inlineCriticalCss` support ([001b507](https://github.com/rx-angular/rx-angular/commit/001b507f5a2463698312afcad87fa612735e6825))
* upgrade to ng 18 ([#1730](https://github.com/rx-angular/rx-angular/issues/1730)) ([c2b2873](https://github.com/rx-angular/rx-angular/commit/c2b2873f9f1a5bdf06a751226f65ea9149afadcf))


### BREAKING CHANGES

* bump peerDependency to @angular/core to ^18.0.0

* feat: upgrade to ng 18

* chore: add missing @angular/build dev dependency

* chore: update CI to node 20



# [17.1.0](https://github.com/rx-angular/rx-angular/compare/isr@17.0.0...isr@17.1.0) (2024-02-05)


### Features

* add ssr-isr app for testing ([7857591](https://github.com/rx-angular/rx-angular/commit/7857591719c3237cf8988ca1bdf3356d86594230))
* update isr to be used with application builder ([bf36e07](https://github.com/rx-angular/rx-angular/commit/bf36e0707d409e9331cc44f5545854e81cd441af))



# [17.0.0](https://github.com/rx-angular/rx-angular/compare/isr@16.0.0...isr@17.0.0) (2023-11-17)


### Features

* bump Angular to v17 ([a814fb6](https://github.com/rx-angular/rx-angular/commit/a814fb66d396410e695e47a72e499a6d1cca213a))
* **isr:** add the possibility to create the cache in several variants ([#1608](https://github.com/rx-angular/rx-angular/issues/1608)) ([084f4fa](https://github.com/rx-angular/rx-angular/commit/084f4fa1f503054d9efb714b980f08f55530b09b))


### BREAKING CHANGES

* Minimum required `@angular/core` version is now `^17.0.0`
