import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonButton,
  IonIcon,
  IonContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonSpinner,
  IonTextarea,
  IonInput,
  IonNote,
  IonBadge,
  IonChip,
} from '@ionic/angular/standalone';

import { OcrProvider, OcrResult } from '../../models/ocr.models';
import { ActiveSession, SessionStateService } from '../../services/session-state.service';
import { OcrService } from '../../services/ocr.service';
import { ApiService } from '../../services/api.service';
import { CreateDocumentPayload } from '../../models/ocr.models';

type Banner = { type: 'success' | 'warning' | 'danger'; text: string };

@Component({
  selector: 'app-review',
  standalone: true,
  templateUrl: './review.page.html',
  styleUrls: ['./review.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonSpinner,
    IonTextarea,
    IonInput,
    IonNote,
    IonBadge,
    IonChip,
  ],
})
export class ReviewPage implements OnInit {
  private readonly ocr = inject(OcrService);
  private readonly sessionState = inject(SessionStateService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  active: ActiveSession | null = null;
  providers: OcrProvider[] = [];
  selectedEngineId: string | null = null;
  editedText = '';
  title = '';
  running: string | null = null;
  saving = false;
  banner: Banner | null = null;

  private drafts = new Map<string, string>();

  ngOnInit(): void {
    this.providers = this.ocr.getProviders();

    const session = this.sessionState.getSession();
    if (!session || session.resultsHistory.length === 0) {
      void this.router.navigateByUrl('/tabs/home', { replaceUrl: true });
      return;
    }

    this.active = session;
    const first = session.resultsHistory[0];
    this.selectedEngineId = first.engineId;
    this.editedText = first.text;
    this.title = `${session.template.name} · ${new Date().toLocaleDateString('zh-TW')}`;
  }

  get results(): OcrResult[] {
    return this.active?.resultsHistory ?? [];
  }

  get activeResult(): OcrResult | null {
    return this.results.find((r) => r.engineId === this.selectedEngineId) ?? null;
  }

  get structuredEntries(): Array<{ key: string; value: string }> {
    const data = this.activeResult?.structured;
    if (!data) return [];
    return Object.keys(data).map((key) => ({ key, value: this.displayValue(data[key]) }));
  }

  get canSave(): boolean {
    return !this.saving && !!this.activeResult;
  }

  onResultSelect(event: CustomEvent<{ value?: string }>): void {
    const value = event.detail.value;
    if (!value || value === this.selectedEngineId) return;
    this.selectEngine(value);
  }

  async rerun(provider: OcrProvider): Promise<void> {
    if (!this.active || this.running) return;

    this.running = provider.id;
    this.banner = null;

    try {
      const result = await this.ocr.recognize(
        this.active.previewUrl,
        this.active.template,
        provider.id,
      );

      this.sessionState.appendResult(result);
      this.active = this.sessionState.getSession();
      this.drafts.delete(result.engineId);
      this.selectedEngineId = result.engineId;
      this.editedText = result.text;

      this.banner = result.fallbackReason
        ? { type: 'warning', text: result.fallbackReason }
        : {
            type: 'success',
            text: `已用「${provider.label}」重新識別 · ${result.durationMs} ms`,
          };
    } catch (err) {
      this.banner = {
        type: 'danger',
        text: '重跑失敗：' + (err instanceof Error ? err.message : String(err)),
      };
    } finally {
      this.running = null;
    }
  }

  save(): void {
    const result = this.activeResult;
    if (!this.active || !result || this.saving) return;

    this.saving = true;
    this.banner = null;

    const payload: CreateDocumentPayload = {
      title: this.title.trim() || '未命名文件',
      source_type: this.active.sourceType,
      template_id: this.active.template.id,
      raw_text: this.results[0]?.text ?? result.text,
      edited_text: this.editedText,
      structured_data: result.structured ?? null,
      ocr_engine: result.engineId,
      model_name: result.modelName ?? null,
      duration_ms: result.durationMs,
      fallback_reason: result.fallbackReason ?? null,
    };

    this.api.createDocument(payload).subscribe({
      next: () => {
        this.sessionState.clear();
        void this.router.navigateByUrl('/tabs/stored', { replaceUrl: true });
      },
      error: (err) => {
        this.saving = false;
        const msg = err?.error?.error ?? err?.message ?? '未知錯誤';
        this.banner = { type: 'danger', text: '儲存失敗：' + msg };
      },
    });
  }

  providerOf(engineId: string): OcrProvider | undefined {
    return this.providers.find((p) => p.id === engineId);
  }

  displayValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'object') return JSON.stringify(value, null, 0);
    return String(value);
  }

  private selectEngine(engineId: string): void {
    if (this.selectedEngineId) {
      this.drafts.set(this.selectedEngineId, this.editedText);
    }
    this.selectedEngineId = engineId;
    this.editedText =
      this.drafts.get(engineId) ??
      this.results.find((r) => r.engineId === engineId)?.text ??
      '';
    this.banner = null;
  }
}
