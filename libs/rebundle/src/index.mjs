// ESM entry of the package. The package is compiled to CommonJS, for which
// Node.js gives ESM importers `module.exports` as the default export. This
// wrapper makes `import rebundle from '@rx-angular/rebundle'` the plugin
// factory, the same as it is for CommonJS and TypeScript consumers.
import rebundle from './index.js';

export * from './index.js';
export default rebundle.default;
