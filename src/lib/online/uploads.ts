// The teacher's upload queue for recorded parts. A finished part is first saved in this browser's
// IndexedDB (the teacher's own computer, never our server), then sent, one part at a time, to the
// Cloudflare relay, which passes it on to the Telegram channel. Sent parts are deleted from IndexedDB.
// A part that fails is retried with growing pauses; parts left after the tab was closed are picked up
// the next time any online-lesson page opens in this browser. One queue per tab (a module singleton),
// so moving to the next lesson does not interrupt uploads.

const DB = "codov-recordings";
const STORE = "parts";

export type UploadStatus = "waiting" | "uploading" | "sent" | "failed";

export type QueuedPart = {
  key: string;
  lessonId: string;
  segmentId: string;
  segmentNumber: number;
  number: number;
  blob: Blob;
  durationSec: number;
  width: number;
  height: number;
};

export type UploadState = Omit<QueuedPart, "blob"> & { size: number; status: UploadStatus; progress: number; error?: string };

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function store<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

async function teacherApi<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/online/teacher", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

function sendToRelay(url: string, ticket: string, blob: Blob, onProgress: (p: number) => void) {
  return new Promise<number>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("x-ticket", ticket);
    xhr.setRequestHeader("content-type", "video/mp4");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let data: { ok?: boolean; messageId?: number; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && data.ok && data.messageId) resolve(data.messageId);
      else reject(new Error(data.error ?? `relay ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(blob);
  });
}

const RETRY_MS = [15_000, 30_000, 60_000, 120_000, 300_000];

class UploadQueue {
  private items = new Map<string, UploadState>();
  private failures = new Map<string, number>();
  private listeners = new Set<(items: UploadState[]) => void>();
  private running = false;
  private resumed = false;

  subscribe(listener: (items: UploadState[]) => void) {
    this.listeners.add(listener);
    listener(this.list());
    return () => void this.listeners.delete(listener);
  }

  list() {
    return [...this.items.values()].sort((a, b) => a.key.localeCompare(b.key));
  }

  /** Parts not yet in Telegram */
  pending() {
    return this.list().filter((i) => i.status !== "sent").length;
  }

  private changed(key: string, patch: Partial<UploadState>) {
    const item = this.items.get(key);
    if (item) this.items.set(key, { ...item, ...patch });
    const list = this.list();
    for (const listener of this.listeners) listener(list);
  }

  private track(part: QueuedPart) {
    const { blob, ...rest } = part;
    if (!this.items.has(part.key)) this.items.set(part.key, { ...rest, size: blob.size, status: "waiting", progress: 0 });
    this.changed(part.key, {});
  }

  /** A finished part: saved on this computer first, then sent */
  async add(part: QueuedPart) {
    await store("readwrite", (s) => s.put(part));
    this.track(part);
    void this.run();
  }

  /** Parts left from an earlier visit (closed tab, crash, no internet) */
  async resume() {
    if (this.resumed || typeof indexedDB === "undefined") return;
    this.resumed = true;
    const parts = await store<QueuedPart[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedPart[]>).catch(() => []);
    for (const part of parts) this.track(part);
    void this.run();
  }

  /** "Send now" after a failure */
  retry() {
    this.failures.clear();
    for (const item of this.items.values()) if (item.status === "failed") this.changed(item.key, { status: "waiting", error: undefined });
    void this.run();
  }

  private async run() {
    if (this.running) return;
    this.running = true;
    try {
      for (;;) {
        const next = this.list().find((i) => i.status === "waiting");
        if (!next) break;
        await this.upload(next.key);
      }
    } finally {
      this.running = false;
    }
  }

  private async upload(key: string) {
    const part = await store<QueuedPart | undefined>("readonly", (s) => s.get(key) as IDBRequest<QueuedPart | undefined>);
    if (!part) return this.changed(key, { status: "sent", progress: 1 });
    this.changed(key, { status: "uploading", progress: 0, error: undefined });
    try {
      const ticket = await teacherApi<{ partId: string; relayUrl?: string; ticket?: string; alreadySent?: boolean }>({
        action: "part",
        lessonId: part.lessonId,
        segmentId: part.segmentId,
        number: part.number,
        durationSec: part.durationSec,
        sizeBytes: part.blob.size,
        width: part.width,
        height: part.height,
      });
      if (!ticket.alreadySent) {
        const messageId = await sendToRelay(ticket.relayUrl!, ticket.ticket!, part.blob, (progress) => this.changed(key, { progress }));
        await teacherApi({ action: "delivered", lessonId: part.lessonId, partId: ticket.partId, messageId });
      }
      await store("readwrite", (s) => s.delete(key));
      this.failures.delete(key);
      this.changed(key, { status: "sent", progress: 1 });
    } catch (error) {
      const failures = (this.failures.get(key) ?? 0) + 1;
      this.failures.set(key, failures);
      this.changed(key, { status: "failed", error: error instanceof Error ? error.message : String(error) });
      setTimeout(() => {
        if (this.items.get(key)?.status !== "failed") return;
        this.changed(key, { status: "waiting" });
        void this.run();
      }, RETRY_MS[Math.min(failures - 1, RETRY_MS.length - 1)]);
    }
  }
}

let queue: UploadQueue | null = null;

export function uploadQueue() {
  queue ??= new UploadQueue();
  return queue;
}
