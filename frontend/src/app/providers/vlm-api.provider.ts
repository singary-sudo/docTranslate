import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { DocTemplate, OcrProvider, OcrResult } from '../models/ocr.models';

interface OcrApiResponse {
  engine: string;
  model: string;
  raw_content: string;
  structured: Record<string, any> | null;
  text: string;
}

/**
 * Server-side strategy — talks to the PHP gateway, which proxies any
 * OpenAI-compatible VLM (vLLM / Ollama / OpenRouter / OpenAI).
 */
@Injectable({ providedIn: 'root' })
export class VlmApiProvider implements OcrProvider {
  readonly id = 'cloud-vlm';
  readonly label = '雲端 · 理解優先';
  readonly badge = 'Server VLM';
  readonly description = '結構化字段提取，理解複雜版式；不可用時自動降級至本地引擎。';
  readonly supportsStructured = true;

  private readonly http = inject(HttpClient);

  async recognize(dataUrl: string, template?: DocTemplate): Promise<OcrResult> {
    const start = Date.now();

    const payload = {
      image: dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl,
      mime: this.mimeOf(dataUrl),
      schema: template?.schema ?? null,
    };

    const data = await firstValueFrom(
      this.http.post<OcrApiResponse>(`${environment.apiBase}/ocr`, payload, {
        headers: { Authorization: `Bearer ${environment.demoToken}` },
      }),
    );

    return {
      text: data.text ?? data.raw_content ?? '',
      structured: data.structured ?? null,
      engineId: this.id,
      engineLabel: this.label,
      modelName: data.model,
      durationMs: Date.now() - start,
      createdAt: Date.now(),
    };
  }

  private mimeOf(dataUrl: string): string {
    const match = /^data:([^;,]+)[;,]/.exec(dataUrl);
    return match?.[1] ?? 'image/jpeg';
  }
}
