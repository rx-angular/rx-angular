import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRxRenderStrategies } from '@rx-angular/cdk/render-strategies';
import { AppComponent } from './app/app.component';
import { BENCH_CONFIG } from './app/bench-config.token';
import { readConfig } from './app/config';
import { POST_TASK_STRATEGIES } from './app/post-task-strategies';

const config = readConfig();

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    { provide: BENCH_CONFIG, useValue: config },
    provideRxRenderStrategies({
      customStrategies: POST_TASK_STRATEGIES,
      usePostTask: config.variant === 'use-post-task',
    }),
  ],
})
  .then(
    () =>
      ((window as unknown as { __benchReady: boolean }).__benchReady = true),
  )
  .catch((err) => console.error(err));
