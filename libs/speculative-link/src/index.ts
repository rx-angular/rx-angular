export {
  provideSpeculativeLinkConfig,
  type SpeculativeLinkConfig,
} from './lib/config';
export type {
  PreResolveFn,
  RouteWithPreResolver,
} from './lib/pre-resolver-registry.service';
export { withSpeculativeLinkPreloading } from './lib/provide';
export { SpeculativeLink } from './lib/speculative-link.directive';
