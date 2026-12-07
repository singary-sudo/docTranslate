import { Injectable } from '@angular/core';
import { DocTemplate, OcrProvider, OcrResult } from '../models/ocr.models';
import { TesseractProvider } from '../providers/tesseract.provider';
import { VlmApiProvider } from '../providers/vlm-api.provider';

const ENGINE_STORAGE_KEY = 'docbridge.engine';

/**
 * Strategy registry + scheduling centre.
 * Adding an engine = implement OcrProvider + call registerProvider().
 */
@Injectable({ providedIn: 'root' })
export class OcrService {
  private readonly providers = new Map<string, OcrProvider>();
  private readonly fallbackChain = ['local-tesseract', 'cloud-vlm'];
  private activeEngineId = 'cloud-vlm';

  constructor(tesseract: TesseractProvider, vlmApi: VlmApiProvider) {
    this.registerProvider(tesseract);
    this.registerProvider(vlmApi);

    const saved = localStorage.getItem(ENGINE_STORAGE_KEY);
    if (saved && this.providers.has(saved)) {
      this.activeEngineId = saved;
    }
  }

  registerProvider(provider: OcrProvider): void {
    this.providers.set(provider.id, provider);
  }

  getProviders(): OcrProvider[] {
    return Array.from(this.providers.values());
  }

  getProvider(id: string): OcrProvider | undefined {
    return this.providers.get(id);
  }

  setEngine(id: string): void {
    if (!this.providers.has(id)) return;
    this.activeEngineId = id;
    localStorage.setItem(ENGINE_STORAGE_KEY, id);
  }

  getEngineId(): string {
    return this.activeEngineId;
  }

  /** Runs the requested engine; on failure walks the fallback chain. */
  async recognize(
    dataUrl: string,
    template?: DocTemplate,
    overrideEngineId?: string,
  ): Promise<OcrResult> {
    const targetId = overrideEngineId ?? this.activeEngineId;
    const provider = this.providers.get(targetId);
    if (!provider) {
      throw new Error(`未註冊的識別引擎：${targetId}`);
    }

    try {
      return await provider.recognize(dataUrl, template);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      for (const fallbackId of this.fallbackChain) {
        if (fallbackId === provider.id) continue;
        const fallback = this.providers.get(fallbackId);
        if (!fallback) continue;

        // Structured templates need an engine that emits structured output,
        // but a plain transcription fallback is still useful for the review flow.
        try {
          const result = await fallback.recognize(dataUrl, template);
          result.fallbackReason =
            `[${provider.label}] 不可用（${message}），已自動降級至 [${fallback.label}]`;
          return result;
        } catch {
          // keep walking the chain
        }
      }

      throw new Error(message);
    }
  }
}
