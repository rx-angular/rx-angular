import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN } from '@rx-angular/cdk/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { UNPROVIDED_HYDRATION } from './scheduled/unprovided-hydration';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    {
      provide: UNPROVIDED_HYDRATION,
      useExisting: INTERNAL_RX_SCHEDULED_HYDRATION_TOKEN,
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
