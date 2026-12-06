// The teacher's upload queue for recorded parts. A finished part lives only in this tab's memory (an
// ArrayBuffer: no IndexedDB, no Blob, no file, nothing in the Chrome profile) and goes, one part at a
// time, to the Cloudflare relay, which passes it on to the Telegram channel. As soon as the site has
// confirmed the Telegram message id, the bytes are dropped. A part that fails is retried with growing
// pauses while the tab stays open; closing the tab loses what was not sent yet, so the page counts the
// unsent parts and asks before the tab is closed. One queue per tab (a module singleton), so moving to
// the next lesson does not interrupt uploads.
//
// Earlier versions kept parts in IndexedDB ("codov-recordings"); `purgeOldStorage` deletes that database
// whenever a lesson page opens, so no recording stays on the teacher's computer.

const OLD_DB = "codov-recordings";

export type UploadStatus = "waiting" | "uploading" | "sent" | "failed";

export type QueuedPart = {
  key: string;
  lessonId: string;
  segmentId: string;
  segmentNumber: number;
  number: number;
  /** The MP4 file; dropped once the part is in Telegram */
  data: ArrayBuffer;
  durationSec: number;
  width: number;
  height: number;
};

export type UploadState = Omit<QueuedPart, "data"> & { size: number; status: UploadStatus; progress: number; error?: string };

/** What is still only in this tab's memory: parts not yet confirmed by Telegram */
export type Unsent = { parts: number; bytes: number };

/** Deletes the recordings database of earlier versions (parts kept in IndexedDB); resolves when it is gone */
export function purgeOldStorage() {
  return new Promise<void>((resolve) => {
    if (typeof indexedDB === "undefined") return resolve();
    const request = indexedDB.deleteDatabase(OLD_DB);
    request.onsuccess = request.onerror = () => resolve();
    // "blocked": another old tab still has it open; it is deleted as soon as that tab closes
    request.onblocked = () => resolve();
  });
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

/** The bytes go as an ArrayBuffer body: a Blob could be paged to disk by Chrome's blob storage */
function sendToRelay(url: string, ticket: string, data: ArrayBuffer, onProgress: (p: number) => void) {
  return new Promise<{ messageId: number; proof: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("x-ticket", ticket);
    xhr.setRequestHeader("content-type", "video/mp4");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let answer: { ok?: boolean; messageId?: number; proof?: string; error?: string } = {};
      try {
        answer = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200 && answer.ok && answer.messageId && answer.proof) resolve({ messageId: answer.messageId, proof: answer.proof });
      else reject(new Error(answer.error ?? `relay ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(data);
  });
}

const RETRY_MS = [15_000, 30_000, 60_000, 120_000, 300_000];

class UploadQueue {
  private items = new Map<string, UploadState>();
  /** The bytes of parts not yet in Telegram; deleted the moment a part is confirmed */
  private data = new Map<string, ArrayBuffer>();
  /** The Telegram message id of a part the relay sent but the site has not confirmed yet */
  private sentIds = new Map<string, { partId: string; messageId: number; proof: string }>();
  private failures = new Map<string, number>();
  private listeners = new Set<(items: UploadState[]) => void>();
  private running = false;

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

  /** Parts and bytes held in this tab's memory */
  unsent(): Unsent {
    let bytes = 0;
    for (const data of this.data.values()) bytes += data.byteLength;
    return { parts: this.data.size, bytes };
  }

  private changed(key: string, patch: Partial<UploadState>) {
    const item = this.items.get(key);
    if (item) this.items.set(key, { ...item, ...patch });
    const list = this.list();
    for (const listener of this.listeners) listener(list);
  }

  /** A finished part: kept in memory until Telegram has it */
  add(part: QueuedPart) {
    const { data, ...rest } = part;
    if (this.items.get(part.key)?.status === "sent") return;
    this.data.set(part.key, data);
    this.items.set(part.key, { ...rest, size: data.byteLength, status: "waiting", progress: 0 });
    this.changed(part.key, {});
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
    const part = this.items.get(key);
    const data = this.data.get(key);
    if (!part || !data) return this.changed(key, { status: "sent", progress: 1 });
    this.changed(key, { status: "uploading", progress: 0, error: undefined });
    try {
      // A part the relay already sent (the site's answer was lost) is only confirmed again, not re-sent
      let sent = this.sentIds.get(key);
      if (!sent) {
        const ticket = await teacherApi<{ partId: string; relayUrl?: string; ticket?: string; alreadySent?: boolean }>({
          action: "part",
          lessonId: part.lessonId,
          segmentId: part.segmentId,
          number: part.number,
          durationSec: part.durationSec,
          sizeBytes: data.byteLength,
          width: part.width,
          height: part.height,
        });
        if (!ticket.alreadySent) {
          const relayed = await sendToRelay(ticket.relayUrl!, ticket.ticket!, data, (progress) => this.changed(key, { progress }));
          sent = { partId: ticket.partId, ...relayed };
          this.sentIds.set(key, sent);
        }
      }
      if (sent) await teacherApi({ action: "delivered", lessonId: part.lessonId, partId: sent.partId, messageId: sent.messageId, proof: sent.proof });
      // Confirmed: the bytes leave this tab's memory
      this.data.delete(key);
      this.sentIds.delete(key);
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
