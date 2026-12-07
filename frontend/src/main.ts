import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  analyticsOutline,
  cameraOutline,
  chevronForwardOutline,
  closeCircleOutline,
  cloudUploadOutline,
  documentOutline,
  documentTextOutline,
  downloadOutline,
  folderOpenOutline,
  gridOutline,
  hardwareChipOutline,
  homeOutline,
  imagesOutline,
  layersOutline,
  refreshOutline,
  saveOutline,
  sparklesOutline,
  timeOutline,
} from 'ionicons/icons';

import { defineCustomElements } from '@ionic/pwa-elements/loader';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';

addIcons({
  alertCircleOutline,
  analyticsOutline,
  cameraOutline,
  chevronForwardOutline,
  closeCircleOutline,
  cloudUploadOutline,
  documentOutline,
  documentTextOutline,
  downloadOutline,
  folderOpenOutline,
  gridOutline,
  hardwareChipOutline,
  homeOutline,
  imagesOutline,
  layersOutline,
  refreshOutline,
  saveOutline,
  sparklesOutline,
  timeOutline,
});

// Must run before bootstrap so the web camera modal (pwa-elements) is available.
defineCustomElements(window);

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withFetch()),
  ],
}).catch((err) => console.error(err));
