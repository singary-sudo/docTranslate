import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonButton,
  IonIcon,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardSubtitle,
  IonCardContent,
  IonBadge,
  IonChip,
  IonNote,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
  IonModal,
  IonList,
  IonItem,
  IonLabel,
} from '@ionic/angular/standalone';

import { StoredDoc, StoredDocDetail } from '../../models/ocr.models';
import { ApiService } from '../../services/api.service';
import { findTemplate } from '../../models/templates.config';

@Component({
  selector: 'app-stored',
  standalone: true,
  templateUrl: './stored.page.html',
  styleUrls: ['./stored.page.scss'],
  imports: [
    CommonModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardSubtitle,
    IonCardContent,
    IonBadge,
    IonChip,
    IonNote,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
    IonModal,
    IonList,
    IonItem,
    IonLabel,
  ],
})
export class StoredPage implements OnInit {
  private readonly api = inject(ApiService);

  docs: StoredDoc[] = [];
  loading = false;
  error: string | null = null;
  pdfBusy: number | null = null;

  detail: StoredDocDetail | null = null;
  detailOpen = false;
  detailLoading = false;

  ngOnInit(): void {
    this.load();
  }

  ionViewWillEnter(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = null;

    this.api.listDocuments().subscribe({
      next: (res) => {
        this.docs = res.data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.error = '無法載入列表：' + (err?.error?.error ?? err?.message ?? '未知錯誤');
      },
    });
  }

  refresh(event: CustomEvent): void {
    this.api.listDocuments().subscribe({
      next: (res) => {
        this.docs = res.data;
        this.error = null;
        (event.target as HTMLIonRefresherElement).complete();
      },
      error: (err) => {
        this.error = '無法載入列表：' + (err?.error?.error ?? err?.message ?? '未知錯誤');
        (event.target as HTMLIonRefresherElement).complete();
      },
    });
  }

  templateName(id: string): string {
    return findTemplate(id).name;
  }

  asDate(value: string): Date {
    return new Date(value.replace(' ', 'T'));
  }

  engineLabel(engine: string): string {
    switch (engine) {
      case 'local-tesseract':
        return '本地 Tesseract';
      case 'cloud-vlm':
        return '雲端 VLM';
      default:
        return engine;
    }
  }

  openDetail(doc: StoredDoc): void {
    this.detail = null;
    this.detailOpen = true;
    this.detailLoading = true;

    this.api.getDocument(doc.id).subscribe({
      next: (res) => {
        this.detail = res;
        this.detailLoading = false;
      },
      error: () => {
        this.detailLoading = false;
        this.detailOpen = false;
      },
    });
  }

  closeDetail(): void {
    this.detailOpen = false;
  }

  openPdf(doc: StoredDoc): void {
    if (this.pdfBusy) return;
    this.pdfBusy = doc.id;

    this.api.getPdf(doc.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        this.pdfBusy = null;
      },
      error: (err) => {
        this.pdfBusy = null;
        const msg = err?.error?.error ?? err?.message ?? '未知錯誤';
        this.error = 'PDF 匯出失敗：' + msg;
      },
    });
  }

  detailEntries(data: Record<string, any> | null): Array<{ key: string; value: string }> {
    if (!data) return [];
    return Object.keys(data).map((key) => ({
      key,
      value:
        data[key] === null || data[key] === undefined
          ? '—'
          : typeof data[key] === 'object'
            ? JSON.stringify(data[key])
            : String(data[key]),
    }));
  }
}
