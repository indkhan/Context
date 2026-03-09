export class DataStreamWriter {
  private encoder = new TextEncoder();
  private controller: ReadableStreamDefaultController<Uint8Array>;

  constructor(controller: ReadableStreamDefaultController<Uint8Array>) {
    this.controller = controller;
  }

  write(part: { type: string; data: any; transient?: boolean }) {
    this.enqueue(`data: ${JSON.stringify(part)}\n\n`);
  }

  private enqueue(text: string) {
    try {
      this.controller.enqueue(this.encoder.encode(text));
    } catch {
      // stream closed
    }
  }
}

export function createStreamResponse(
  execute: (writer: DataStreamWriter) => Promise<void>,
): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const writer = new DataStreamWriter(controller);
      execute(writer).finally(() => {
        try { controller.close(); } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
