---
title: 'How to configure merge strategies'
package: rebundle
sidebar_label: 'Configure merge strategies'
sidebar_position: 2
tags: [rebundle, guides]
---

# How to configure merge strategies

You can add the plugin without any configuration. The default configuration uses
the reachability strategy:

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';

export default optimizeChunksPlugin();
```

That is equivalent to this merge strategy config:

```ts
{
  name: 'main',
  strategies: [
    {
      label: 'reachability',
      type: 'reachability',
    },
  ],
}
```

The default is the recommended starting point. It analyzes the esbuild output
graph from the application entry chunk and merges chunks into the entry point
that dominates them in the reachable graph.

If you need more control, configure the plugin in one of two ways:

1. Pass a static config from the build target.
2. Reference a plugin file and build the config in TypeScript.

## Static target config

Use target config when the strategy is static JSON and does not need environment
variables, helper functions, comments, or shared TypeScript constants.

```json title="angular.json"
{
  "projects": {
    "my-app": {
      "architect": {
        "build": {
          "builder": "@angular-builders/custom-esbuild:application",
          "options": {
            "plugins": [
              {
                "path": "./esbuild.plugins.ts",
                "options": {
                  "mergeStrategy": {
                    "name": "main",
                    "strategies": [
                      {
                        "label": "default reachability",
                        "type": "reachability"
                      }
                    ]
                  }
                }
              }
            ]
          }
        }
      }
    }
  }
}
```

Then export the plugin factory from the referenced file:

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';

export default optimizeChunksPlugin;
```

The custom esbuild builder passes the `options` object from `angular.json` to the
exported factory.

## Plugin file config

Use a plugin file when the config benefits from TypeScript: shared constants,
comments, conditionals, helper functions, or different configs per build mode.

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';
import type { MergeStrategyConfig } from '@rx-angular/rebundle';

const mergeStrategy: MergeStrategyConfig = {
  name: 'main',
  strategies: [
    {
      label: 'group each route by reachability',
      type: 'reachability',
    },
  ],
};

export default optimizeChunksPlugin({ mergeStrategy });
```

The build target only needs to reference the file:

```json title="angular.json"
{
  "plugins": ["./esbuild.plugins.ts"]
}
```

## Merge strategy config

The merge strategy config has this shape:

```ts
interface MergeStrategyConfig {
  name: string;
  strategies: StrategyDefinition[];
  verbose?: boolean;
}
```

`name` identifies the config in logs and diagnostics. `strategies` is applied in
order. `verbose` is reserved for more detailed diagnostics.

Strategies are intentionally order-dependent. Each strategy assigns one or more
emitted JavaScript chunks to a merge group. Once a chunk has been assigned, later
strategies cannot move it to another group. A later strategy can add chunks to
the group an earlier strategy created for the same entry point.

JavaScript chunks no strategy assigned are not forced into a file of their own.
They are left to the default chunking of the bundler, which keeps chunks together
that are loaded by the same set of entry points.

Targeted strategies never claim a chunk the application entry needs at startup
for a lazy entry point. Otherwise the application entry would have to import the
group of that lazy entry point, and the lazy code would be loaded at startup.

Entry point values in strategy config refer to esbuild metafile entry points, not
emitted output filenames. In practice, that usually means source paths such as
`src/main.ts`, `src/app/admin/admin.routes.ts`, or another source file used as a
dynamic import entry point.

## Strategy examples

For detailed strategy behavior, see:

- [Reachability](../reference/reachability.md)
- [Static closure](../reference/static-closure.md)
- [Common](../reference/common.md)

Example with reachability plus one explicit static closure. Reachability creates
a group for the admin route with the chunks only that route can reach. The static
closure then adds the remaining static dependencies of the route to that group,
including chunks it shares with other lazy routes:

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';
import type { MergeStrategyConfig } from '@rx-angular/rebundle';

const mergeStrategy: MergeStrategyConfig = {
  name: 'main',
  strategies: [
    {
      label: 'default reachability',
      type: 'reachability',
    },
    {
      label: 'admin route closure',
      type: 'static-closure',
      entryPoint: 'src/app/admin/admin.routes.ts',
    },
  ],
};

export default optimizeChunksPlugin({ mergeStrategy });
```

Example with a custom common group before a broader static closure:

```ts title="esbuild.plugins.ts"
import optimizeChunksPlugin from '@rx-angular/rebundle';
import type { MergeStrategyConfig } from '@rx-angular/rebundle';

const mergeStrategy: MergeStrategyConfig = {
  name: 'feature-groups',
  strategies: [
    {
      label: 'admin settings shared dependencies',
      type: 'common',
      entryPoints: ['src/app/admin/admin.routes.ts', 'src/app/settings/settings.routes.ts'],
    },
    {
      label: 'reports route closure',
      type: 'static-closure',
      entryPoint: 'src/app/reports/reports.routes.ts',
    },
  ],
};

export default optimizeChunksPlugin({ mergeStrategy });
```

## Choosing a strategy

Start with no config. That uses reachability and is the safest default for large
Angular applications with many lazy routes.

Add `static-closure` when a specific entry point should carry more of its static
dependencies with it.

Add `common` when you have a known set of entry points that should share a
dependency group.

Prefer small, intentional configs. A strategy config is a bundling policy, so
each extra rule should describe a real loading behavior you want in the
application.

## Example

<Demo id="rebundle-strategies-config" />
