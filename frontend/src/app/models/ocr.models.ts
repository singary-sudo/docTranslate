/** Core contracts shared by every OCR engine strategy. */

export interface DocTemplate {
  id: string;
  name: string;
  description: string;
  /** null → plain-text transcription mode. */
  schema: Record<string, string> | null;
}

export interface OcrResult {
  text: string;
  engineId: string;
  engineLabel: string;
  modelName?: string;
  durationMs: number;
  structured?: Record<string, any> | null;
  fallbackReason?: string;
  createdAt?: number;
}

/** Any engine only has to implement this interface to join the registry. */
export interface OcrProvider {
  readonly id: string;
  readonly label: string;
  readonly badge: string;
  readonly description: string;
  readonly supportsStructured: boolean;
  recognize(dataUrl: string, template?: DocTemplate): Promise<OcrResult>;
}

export interface StoredDoc {
  id: number;
  title: string;
  template_id: string;
  ocr_engine: string;
  model_name?: string | null;
  duration_ms: number | null;
  created_at: string;
}

export interface StoredDocDetail extends StoredDoc {
  raw_text: string;
  edited_text: string;
  structured_data: Record<string, any> | null;
  source_type: 'camera' | 'file';
  fallback_reason?: string | null;
}

export interface CreateDocumentPayload {
  title: string;
  source_type: 'camera' | 'file';
  template_id: string;
  raw_text: string;
  edited_text: string;
  structured_data?: Record<string, any> | null;
  ocr_engine: string;
  model_name?: string | null;
  duration_ms?: number | null;
  fallback_reason?: string | null;
}
