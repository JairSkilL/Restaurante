import { Injectable, NgZone, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './auth.service';

export interface ServerEvent { event: string; data: any; }

// SSE con fetch: EventSource no permite enviar el encabezado Authorization
@Injectable({ providedIn: 'root' })
export class EventsService {
  private auth = inject(AuthService);
  private zone = inject(NgZone);
  private subject = new Subject<ServerEvent>();
  private controller?: AbortController;
  private retry?: ReturnType<typeof setTimeout>;
  readonly events$ = this.subject.asObservable();

  start() {
    if (this.controller || !this.auth.token) return;
    this.controller = new AbortController();
    void this.connect(this.controller);
  }

  stop() {
    this.controller?.abort();
    this.controller = undefined;
    clearTimeout(this.retry);
  }

  private async connect(controller: AbortController) {
    try {
      const response = await fetch(`${environment.apiUrl}/events`, {
        headers: { Authorization: `Bearer ${this.auth.token}`, Accept: 'text/event-stream' },
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(String(response.status));
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) this.dispatch(block);
      }
    } catch {
      if (controller.signal.aborted) return;
    }
    if (controller.signal.aborted) return;
    // Reconecta solo mientras la sesión siga abierta
    this.controller = undefined;
    this.retry = setTimeout(() => this.start(), 5000);
  }

  private dispatch(block: string) {
    let event = 'message';
    let data = '';
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data += line.slice(5).trim();
    }
    if (!data || event === 'ready') return;
    try {
      const parsed = JSON.parse(data);
      this.zone.run(() => this.subject.next({ event, data: parsed }));
    } catch {
      /* mensaje mal formado: se ignora */
    }
  }
}
