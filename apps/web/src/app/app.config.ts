import { isPlatformBrowser } from '@angular/common';
import { provideHttpClient, withFetch } from '@angular/common/http';
import {
  ApplicationConfig,
  Injector,
  PLATFORM_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { registerDocumentBadge } from './elements/register-document-badge';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // Provides HttpClient using the Fetch API (not XHR), so it also works during SSR.
    provideHttpClient(withFetch()),
    provideClientHydration(withEventReplay()),
    // Register the custom element in the browser only; on the server this is a no-op.
    // Not awaited on purpose: startup must not block on a lazy chunk.
    provideAppInitializer(() => {
      if (isPlatformBrowser(inject(PLATFORM_ID))) {
        registerDocumentBadge(inject(Injector)).catch((error) => console.error(error));
      }
    }),
  ],
};
