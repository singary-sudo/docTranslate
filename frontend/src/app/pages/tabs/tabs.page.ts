import { Component } from '@angular/core';
import {
  IonTabs,
  IonTabBar,
  IonTabButton,
  IonIcon,
  IonLabel,
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-tabs',
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom" class="tabs-bar">
        <ion-tab-button tab="home" href="/tabs/home">
          <ion-icon name="home-outline"></ion-icon>
          <ion-label>識別</ion-label>
        </ion-tab-button>
        <ion-tab-button tab="stored" href="/tabs/stored">
          <ion-icon name="folder-open-outline"></ion-icon>
          <ion-label>已儲存</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: [
    `
      .tabs-bar {
        --background: #ffffff;
        border-top: 1px solid rgba(79, 70, 229, 0.12);
      }
      ion-tab-button {
        --color: #94a3b8;
        --color-selected: #4f46e5;
      }
    `,
  ],
})
export class TabsPage {}
