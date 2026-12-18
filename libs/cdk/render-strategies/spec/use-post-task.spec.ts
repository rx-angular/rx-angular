import { ɵglobal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { setPostTaskScheduling } from '@rx-angular/cdk/internals/scheduler';
import { firstValueFrom } from 'rxjs';
import { provideRxRenderStrategies } from '../src/lib/config';
import { RxStrategyProvider } from '../src/lib/strategy-provider.service';

describe('provideRxRenderStrategies({ usePostTask })', () => {
  let postTask: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // Runs the task right away, so the scheduled work completes.
    postTask = vi.fn((callback: () => void) => {
      setTimeout(callback);
      return Promise.resolve();
    });
    ɵglobal.scheduler = { postTask };
  });

  afterEach(() => {
    setPostTaskScheduling(false);
    delete ɵglobal.scheduler;
  });

  it('lets the concurrent strategies use scheduler.postTask', async () => {
    TestBed.configureTestingModule({
      providers: [provideRxRenderStrategies({ usePostTask: true })],
    });
    const strategyProvider = TestBed.inject(RxStrategyProvider);
    const work = vi.fn();

    await firstValueFrom(
      strategyProvider.schedule(work, { strategy: 'normal' }),
    );

    expect(work).toHaveBeenCalledTimes(1);
    expect(postTask).toHaveBeenCalledWith(expect.any(Function), {
      priority: 'user-visible',
    });
  });

  it('is off by default', async () => {
    const strategyProvider = TestBed.inject(RxStrategyProvider);
    const work = vi.fn();

    await firstValueFrom(
      strategyProvider.schedule(work, { strategy: 'normal' }),
    );

    expect(work).toHaveBeenCalledTimes(1);
    expect(postTask).not.toHaveBeenCalled();
    expect(strategyProvider.config.usePostTask).toBe(false);
  });

  it('is not switched off by a provider with the default config', async () => {
    TestBed.configureTestingModule({
      providers: [provideRxRenderStrategies({ usePostTask: true })],
    });
    TestBed.inject(RxStrategyProvider);
    // For example a component that provides its own RxStrategyProvider.
    new RxStrategyProvider(null as never);

    await firstValueFrom(
      TestBed.inject(RxStrategyProvider).schedule(() => void 0, {
        strategy: 'normal',
      }),
    );

    expect(postTask).toHaveBeenCalled();
  });
});
