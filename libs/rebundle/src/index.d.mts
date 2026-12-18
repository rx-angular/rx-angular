import rebundle from './index.js';

export * from './index.js';

// What the default import of the CommonJS entry is depends on the module
// resolution of the consumer: its `module.exports` object for Node.js
// (`nodenext`), the plugin factory itself for bundlers (`bundler`).
type RebundlePlugin = typeof rebundle extends { default: infer Plugin }
  ? Plugin
  : typeof rebundle;

declare const rebundlePlugin: RebundlePlugin;

export default rebundlePlugin;
