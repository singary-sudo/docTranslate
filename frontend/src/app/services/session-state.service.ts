import { Injectable } from '@angular/core';
import { DocTemplate, OcrResult } from '../models/ocr.models';

export interface ActiveSession {
  previewUrl: string;
  sourceType: 'camera' | 'file';
  template: DocTemplate;
  resultsHistory: OcrResult[];
}

const SESSION_KEY = 'docbridge.session';

/** Survives F5 on /review — keeps the picture and every engine's result. */
@Injectable({ providedIn: 'root' })
export class SessionStateService {
  private current: ActiveSession | null = null;

  setSession(session: ActiveSession): void {
    this.current = session;
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // Quota exceeded (big data URL) — in-memory session still works.
    }
  }

  getSession(): ActiveSession | null {
    if (this.current) return this.current;
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      this.current = JSON.parse(raw) as ActiveSession;
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
      this.current = null;
    }
    return this.current;
  }

  appendResult(result: OcrResult): ActiveSession | null {
    const session = this.getSession();
    if (!session) return null;

    session.resultsHistory = [
      result,
      ...session.resultsHistory.filter((r) => r.engineId !== result.engineId),
    ];
    this.setSession(session);
    return session;
  }

  updateEditedText(text: string): void {
    const session = this.getSession();
    if (!session) return;
    (session as ActiveSession & { editedDraft?: string }).editedDraft = text;
    this.setSession(session);
  }

  clear(): void {
    this.current = null;
    sessionStorage.removeItem(SESSION_KEY);
  }
}
