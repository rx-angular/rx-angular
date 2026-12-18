import { CacheHandler } from '@rx-angular/isr/models';
import { Request, Response } from 'express';
import { InMemoryCacheHandler } from './cache-handlers/in-memory-cache-handler';
import { ISRHandler } from './isr-handler';

const WRONG_TOKEN = {
  status: 'error',
  message: 'Your secret token is wrong!!!',
};

function createHandler(
  invalidateSecretToken: string | null | undefined,
  cache: CacheHandler,
): ISRHandler {
  return new ISRHandler({
    indexHtml: 'index.html',
    invalidateSecretToken: invalidateSecretToken as string | null,
    cache,
  });
}

function createReqRes(body: Record<string, unknown>) {
  const req = { body, url: '/' } as unknown as Request;
  const json = vi.fn((value: unknown) => value);
  const res = { json } as unknown as Response;
  return { req, res, json };
}

describe('ISRHandler.invalidate token check', () => {
  let cache: InMemoryCacheHandler;

  // The page is never in the cache, so an accepted token answers with
  // `notInCache` and nothing is rendered.
  beforeEach(() => {
    cache = new InMemoryCacheHandler();
  });

  describe.each([
    ['not configured (undefined)', undefined],
    ['null', null],
    ['an empty string', ''],
  ])('when invalidateSecretToken is %s', (_label, secret) => {
    it.each([
      ['token: null', { token: null }],
      ['token missing', {}],
      ['token: empty string', { token: '' }],
      ['token: "null"', { token: 'null' }],
    ])('refuses a body with %s', async (_bodyLabel, tokenPart) => {
      const isr = createHandler(secret, cache);
      const hasSpy = vi.spyOn(cache, 'has');
      const { req, res, json } = createReqRes({
        ...tokenPart,
        urlsToInvalidate: ['/page'],
      });

      await isr.invalidate(req, res);

      expect(json).toHaveBeenCalledWith(WRONG_TOKEN);
      expect(hasSpy).not.toHaveBeenCalled();
    });
  });

  describe('when invalidateSecretToken is set', () => {
    it('accepts the matching token', async () => {
      const isr = createHandler('MY_TOKEN', cache);
      const { req, res, json } = createReqRes({
        token: 'MY_TOKEN',
        urlsToInvalidate: ['/page'],
      });

      await isr.invalidate(req, res);

      expect(json).toHaveBeenCalledWith({
        status: 'success',
        notInCache: ['/page'],
        urlWithErrors: {},
        invalidatedUrls: [],
      });
    });

    it.each([
      ['token: null', { token: null }],
      ['token missing', {}],
      ['a wrong token', { token: 'OTHER' }],
    ])('refuses %s', async (_label, tokenPart) => {
      const isr = createHandler('MY_TOKEN', cache);
      const { req, res, json } = createReqRes({
        ...tokenPart,
        urlsToInvalidate: ['/page'],
      });

      await isr.invalidate(req, res);

      expect(json).toHaveBeenCalledWith(WRONG_TOKEN);
    });
  });
});
