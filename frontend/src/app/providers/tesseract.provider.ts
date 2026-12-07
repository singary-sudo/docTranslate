import { Injectable } from '@angular/core';
import { createWorker, Worker } from 'tesseract.js';
import { DocTemplate, OcrProvider, OcrResult } from '../models/ocr.models';

/** Offline / privacy-first strategy — runs entirely in the browser. */
@Injectable({ providedIn: 'root' })
export class TesseractProvider implements OcrProvider {
  readonly id = 'local-tesseract';
  readonly label = '本地 · 隱私優先';
  readonly badge = 'Client Edge';
  readonly description = '瀏覽器端識別，圖片永不出設備，適合高保密與離線場景。';
  readonly supportsStructured = false;

  private worker: Worker | null = null;
  private booting: Promise<Worker> | null = null;

  /**
   * Language packs. `chi_tra` matches this app's Traditional Chinese UI and
   * measured ~90% confidence on the sample receipt (vs 78% with chi_sim).
   * For Simplified documents, swap `chi_tra` for `chi_sim` or use both.
   */
  private readonly langs = ['eng', 'chi_tra'];

  async recognize(dataUrl: string, _template?: DocTemplate): Promise<OcrResult> {
    const start = Date.now();
    const worker = await this.getWorker();
    const { data } = await worker.recognize(dataUrl);

    return {
      text: (data.text ?? '').trim(),
      engineId: this.id,
      engineLabel: this.label,
      modelName: 'tesseract-v5 · eng+chi_tra',
      durationMs: Date.now() - start,
      structured: null,
      createdAt: Date.now(),
    };
  }

  private async getWorker(): Promise<Worker> {
    if (this.worker) return this.worker;
    if (!this.booting) {
      this.booting = createWorker(this.langs).then((w) => {
        this.worker = w;
        return w;
      });
    }
    return this.booting;
  }
}
