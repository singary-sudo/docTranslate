import { CommonModule } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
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
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonNote,
  IonChip,
} from '@ionic/angular/standalone';

import { DOC_TEMPLATES, findTemplate } from '../../models/templates.config';
import { DocTemplate, OcrProvider } from '../../models/ocr.models';
import { OcrService } from '../../services/ocr.service';
import { SessionStateService } from '../../services/session-state.service';
import { ApiService } from '../../services/api.service';
import { shrinkDataUrl } from '../../services/image.util';

@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  imports: [
    RouterLink,
    CommonModule,
    FormsModule,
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
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonNote,
    IonChip,
  ],
})
export class HomePage implements OnInit {
  private readonly ocr = inject(OcrService);
  private readonly sessionState = inject(SessionStateService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  readonly templates = DOC_TEMPLATES;

  providers: OcrProvider[] = [];
  engineId = '';
  templateId = 'receipt';
  imageDataUrl: string | null = null;
  sourceType: 'camera' | 'file' = 'file';
  busy = false;
  error: string | null = null;
  storedCount: number | null = null;

  ngOnInit(): void {
    this.providers = this.ocr.getProviders();
    this.engineId = this.ocr.getEngineId();

    const draft = this.sessionState.getSession();
    if (draft) {
      this.imageDataUrl = draft.previewUrl;
      this.sourceType = draft.sourceType;
      this.templateId = draft.template.id;
    }

    this.api.listDocuments().subscribe({
      next: (res) => (this.storedCount = res.data.length),
      error: () => (this.storedCount = null),
    });
  }

  get selectedProvider(): OcrProvider | undefined {
    return this.providers.find((p) => p.id === this.engineId);
  }

  get selectedTemplate(): DocTemplate {
    return findTemplate(this.templateId);
  }

  get structuredWarning(): boolean {
    return !!this.selectedTemplate.schema && !this.selectedProvider?.supportsStructured;
  }

  onEngineChange(event: CustomEvent<{ value?: string }>): void {
    const value = event.detail.value ?? '';
    if (!value) return;
    this.engineId = value;
    this.ocr.setEngine(value);
  }

  onTemplateChange(event: CustomEvent<{ value?: string }>): void {
    this.templateId = event.detail.value ?? 'general';
  }

  objectKeys(obj: Record<string, string>): string[] {
    return Object.keys(obj);
  }

  async takePhoto(): Promise<void> {
    await this.capture(CameraSource.Camera, 'camera');
  }

  async chooseFile(): Promise<void> {
    if (this.isWeb()) {
      this.fileInput?.nativeElement.click();
      return;
    }
    await this.capture(CameraSource.Photos, 'file');
  }

  async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.error = null;
    const dataUrl = await readAsDataUrl(file);
    this.imageDataUrl = await shrinkDataUrl(dataUrl);
    this.sourceType = 'file';
  }

  clearImage(): void {
    this.imageDataUrl = null;
    this.error = null;
  }

  async recognize(): Promise<void> {
    if (!this.imageDataUrl || this.busy) return;

    this.busy = true;
    this.error = null;
    const template = this.selectedTemplate;

    try {
      const result = await this.ocr.recognize(this.imageDataUrl, template, this.engineId);

      this.sessionState.setSession({
        previewUrl: this.imageDataUrl,
        sourceType: this.sourceType,
        template,
        resultsHistory: [],
      });
      this.sessionState.appendResult(result);

      await this.router.navigateByUrl('/review');
    } catch (err) {
      this.error = '識別失敗：' + (err instanceof Error ? err.message : String(err));
    } finally {
      this.busy = false;
    }
  }

  private async capture(source: CameraSource, kind: 'camera' | 'file'): Promise<void> {
    this.error = null;
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        allowEditing: false,
        width: 1600,
        resultType: CameraResultType.DataUrl,
        source,
      });

      if (!photo.dataUrl) {
        this.error = '未取得圖片資料';
        return;
      }
      this.imageDataUrl = await shrinkDataUrl(photo.dataUrl);
      this.sourceType = kind;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (/cancel/i.test(message)) return; // user dismissed the picker
      this.error = '無法取得圖片：' + message;
    }
  }

  private isWeb(): boolean {
    return !Capacitor.isNativePlatform();
  }
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('檔案讀取失敗'));
    reader.readAsDataURL(file);
  });
}
