import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { API_BASE_URL } from './core/api/api.config';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // A deployed SSR server has no dev-server proxy, so the relative `/api` that works
    // locally cannot reach anything. Point it at a real origin with API_BASE_URL.
    {
      provide: API_BASE_URL,
      useValue: process.env['API_BASE_URL'] ?? '/api',
    },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
