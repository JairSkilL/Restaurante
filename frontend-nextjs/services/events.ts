// Tiempo real (SSE) con fetch: EventSource no permite el encabezado Authorization
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export function subscribeEvents(token: string, onEvent: (event: string, data: unknown) => void) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function connect() {
    try {
      const response = await fetch(`${API_URL}/events`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error('sin conexión');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          let event = 'message';
          let data = '';
          for (const line of block.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data += line.slice(5).trim();
          }
          if (!data || event === 'ready') continue;
          try {
            onEvent(event, JSON.parse(data));
          } catch {
            /* mensaje mal formado */
          }
        }
      }
    } catch {
      if (controller.signal.aborted) return;
    }
    if (!controller.signal.aborted) timer = setTimeout(connect, 5000);
  }

  void connect();
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
