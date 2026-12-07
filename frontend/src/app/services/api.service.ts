import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { CreateDocumentPayload, StoredDoc, StoredDocDetail } from '../models/ocr.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBase;

  private headers(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${environment.demoToken}`,
      'Content-Type': 'application/json',
    });
  }

  createDocument(payload: CreateDocumentPayload): Observable<{ id: number }> {
    return this.http.post<{ id: number }>(`${this.base}/documents`, payload, {
      headers: this.headers(),
    });
  }

  listDocuments(): Observable<{ data: StoredDoc[] }> {
    return this.http.get<{ data: StoredDoc[] }>(`${this.base}/documents`, {
      headers: this.headers(),
    });
  }

  getDocument(id: number): Observable<StoredDocDetail> {
    return this.http.get<StoredDocDetail>(`${this.base}/documents/${id}`, {
      headers: this.headers(),
    });
  }

  getPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/documents/${id}/pdf`, {
      headers: this.headers(),
      responseType: 'blob',
    });
  }

  health(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(`${this.base}/health`);
  }
}
