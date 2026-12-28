# How to release

Releases are done via two manually triggered GitHub Actions workflows.
Projects are released independently using [Nx Release](https://nx.dev/features/manage-releases) with conventional commits.

## 1. Version & Release — `release.yml`

This workflow versions all release projects based on conventional commits, generates changelogs, creates git commits/tags, and publishes GitHub Releases.

1. Go to **Actions** → **Release** → **Run workflow**
2. Select the `main` branch and trigger the workflow

Under the hood it runs:

```
npx nx release --skip-publish
```

This will:

- Determine version bumps from conventional commits
- Update `package.json` versions
- Raise the dependency range of the packages that depend on a released one, e.g. the peer dependency of `template` and `state` on `cdk` (`^22.0.0` becomes `^22.1.0` when `cdk` 22.1.0 is released)
- Generate project changelogs
- Commit, tag, and push
- Create GitHub Releases

## 2. Publish to npm — `publish.yml`

After the release workflow has completed successfully, publish the packages to npm.

1. Go to **Actions** → **Publish** → **Run workflow**
2. Trigger the workflow

Under the hood it runs:

```
npx nx release publish
```

Packages are built automatically before publishing (`dependsOn: ["build"]`).
npm authentication uses OIDC trusted publishers — no npm token needed.

## Release projects

The projects that are released are listed in `nx.json` under `release.projects`.

## Adding a new package

`npx nx release` (step 1) finds the current version of each project from its last `<project>@<version>` git tag.
A project in `release.projects` without such a tag stops the **Release** workflow for **every** project.
So a new package needs a first release by hand, right after the pull request that adds it is merged.

### In the pull request that adds the package

1. `libs/<project>/package.json`: the npm name `@rx-angular/<project>`, the version of the first release, peer dependencies that match the other packages, and `"publishConfig": { "access": "public" }`.
2. `libs/<project>/project.json`: a `build` target that writes the package to `dist/libs/<project>`. `npx nx release publish` builds and publishes from there.
3. `nx.json`: add the project name to `release.projects`.
4. `.commitlintrc.json` and the scope list in [CONTRIBUTING.md](../CONTRIBUTING.md#scope): add the project name as a commit scope. It must match the Nx project name exactly.

### First release, right after the merge

Do this before anyone runs the **Release** workflow.
You need permission to push to `main`.

1. Pull the latest `main`.
2. Preview the release:

   ```
   npx nx release <version> --projects=<project> --first-release --skip-publish --dry-run
   ```

   `<version>` is the version in `libs/<project>/package.json`.
   Pass it explicitly: without it, Nx bumps that version from the conventional commits, so `22.0.0` with a `feat` commit becomes `22.1.0`.

3. Run it without `--dry-run`. Set `GH_TOKEN` so Nx can create the GitHub Release, for example with the GitHub CLI:

   ```
   GH_TOKEN=$(gh auth token) npx nx release <version> --projects=<project> --first-release --skip-publish
   ```

   This creates `libs/<project>/CHANGELOG.md`, commits it, tags `<project>@<version>`, pushes, and creates the GitHub Release.

4. Publish the first version to npm by hand. The **Publish** workflow uses trusted publishing, and a trusted publisher can only be set up for a package that already exists on npm.
   Log in with an npm account that can publish to the `@rx-angular` scope, then run:

   ```
   npx nx release publish --projects=<project> --first-release
   ```

   Add `--otp=<code>` if your npm account uses two-factor authentication.

5. On npmjs.com, open the package settings and add a trusted publisher: GitHub Actions, organization `rx-angular`, repository `rx-angular`, workflow `publish.yml`.

From then on the package is released with the two workflows above, like the others.

## Notes

- Both workflows are manually triggered (`workflow_dispatch`).
- Always run **Release** first, then **Publish**.
- For major version bumps, update peer dependencies (e.g. `template` depends on `cdk`) in a separate commit before releasing.
- A package always requires at least the version of the other packages it was released with: `release.version.preserveMatchingDependencyRanges` is `false` in `nx.json`. Without it Nx keeps a range that the new version still matches, and e.g. a new `template` could be installed with an older `cdk` it was never built or tested with.
