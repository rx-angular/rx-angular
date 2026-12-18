---
title: 'How to set up rebundle'
package: rebundle
sidebar_label: 'Set up rebundle'
sidebar_position: 1
tags: [rebundle, guides]
---

# How to set up rebundle

## Goal

Register `@rx-angular/rebundle` as an esbuild plugin in an Angular CLI or Nx
build so that the emitted chunks are rebundled before they are written to disk.

The optimizer acts as an esbuild plugin. It hooks into the build process, reads
the metafile output to understand the generated module graph, and intelligently
rebundles chunks in memory before they are written to disk. This avoids
expensive re-transpilation.

## Angular CLI setup

Angular CLI projects need a builder that exposes Angular's esbuild plugin list.
Angular's built-in `application` builder uses esbuild, but it does not provide a
public `plugins` option.

Use the `@angular-builders/custom-esbuild:application` builder from
[`@angular-builders/custom-esbuild`](https://github.com/just-jeb/angular-builders/tree/master/packages/custom-esbuild#custom-esbuild-application).
It extends Angular's `application` builder and adds a `plugins` option for
esbuild plugins.

At a high level, the setup is:

1. Install the chunk optimizer package and the custom esbuild builder.
2. Change the application's `build` target to
   `@angular-builders/custom-esbuild:application`.
3. Add a small esbuild plugin file that imports and exports the chunk optimizer.
4. Register that plugin file in the build target's `plugins` array.

Install the packages:

```bash
npm install --save-dev @angular-builders/custom-esbuild
npm install @rx-angular/rebundle
```

Update the application build target in `angular.json`.

```json title="angular.json"
{
  "projects": {
    "my-app": {
      "architect": {
        "build": {
          "builder": "@angular-builders/custom-esbuild:application",
          "options": {
            "plugins": ["@rx-angular/rebundle"]
            // other options
          }
        }
      }
    }
  }
}
```

For advanced configuration, see
[Configure merge strategies](./configure-merge-strategies.md).

## Nx setup

Nx workspaces can use the provided Nx plugin to automate setup.

First add the package to the workspace:

```bash
nx add @rx-angular/rebundle
```

Then configure an Angular application project:

```bash
nx g @rx-angular/rebundle:configure --project=my-app
```

The configure generator installs any required dependencies and updates the
selected project's build target so the chunk optimizer is registered as an
esbuild plugin.

The resulting build target should include the plugin in its `plugins` array:

```json
{
  "targets": {
    "build": {
      "executor": "@nx/angular:application",
      "options": {
        "plugins": ["@rx-angular/rebundle"]
        // other options
      }
    }
  }
}
```

For advanced configuration, see
[Configure merge strategies](./configure-merge-strategies.md).

## Build output

With the plugin registered, a production build prints a comparison of the
JavaScript output before and after the rebundle:

```text
Rebundle completed in 863 ms

Scope      | Metric        |    Before |     After |    Change | Reduction
Initial JS | Files         |         3 |         1 |        -2 |     66.7%
           | Raw size      | 231.84 kB | 227.38 kB |  -4.46 kB |      1.9%
           | Transfer size |  71.82 kB |  67.95 kB |  -3.87 kB |      5.4%

Total JS   | Files         |     1,748 |       877 |      -871 |     49.8%
           | Raw size      |  17.87 MB |  17.81 MB | -65.62 kB |      0.4%
           | Transfer size | 944.50 kB | 868.12 kB | -76.38 kB |      8.1%
```

"Initial JS" are the files the browser loads at startup, "Total JS" all
JavaScript files of the build. Source maps and stylesheets are not counted.

To get the transfer sizes every file is compressed, which takes a noticeable part
of the time the plugin needs. Turn the table off for builds where nobody reads
it, such as watch mode or CI:

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';

export default optimizeChunksPlugin({ stats: false });
```

The plugin also writes a `main-chunks.json` file next to the JavaScript files. It
lists the chunks the application entry imports statically after the rebundle,
which is useful for preloading them. With the default strategy everything the
entry needs is merged into it, so the list is usually empty.

The plugin only runs for optimized browser builds. Development builds and the
server bundle are left untouched.

## Example

<Demo id="rebundle-setup" />

More examples:

<DemoLinks ids={['rebundle-demo']} />
