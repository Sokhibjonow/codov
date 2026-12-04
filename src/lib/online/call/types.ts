// The call layer as the lesson pages see it. A provider (Daily, local tabs, later P2P or another SFU)
// implements `Call`; the pages never import a provider's SDK. The page owns the media: it gets the
// camera, microphone and screen itself and hands the tracks in, so the recorder can use the same tracks
// whatever the provider is.

export type Peer = {
  id: string;
  name: string;
  audio: MediaStreamTrack | null;
  video: MediaStreamTrack | null;
  screen: MediaStreamTrack | null;
};

/** Someone knocking in the waiting room (only the teacher sees them) */
export type Guest = { id: string; name: string };

export type CallStatus =
  | "joining"
  /** The student waits until the teacher lets them in */
  | "lobby"
  | "joined"
  | "denied"
  /** The room already has two people */
  | "full"
  | "left"
  | "error";

/** Small messages between the two pages */
export type CallMessage = { type: "rec"; on: boolean };

export type Network = "good" | "low" | "bad";

export type CallEvents = {
  status: CallStatus;
  peer: Peer | null;
  waiting: Guest[];
  message: CallMessage;
  network: Network;
};

export type CallOptions = {
  role: "teacher" | "student";
  name: string;
  mic: MediaStreamTrack | null;
  camera: MediaStreamTrack | null;
};

export interface Call {
  join(): Promise<void>;
  leave(): Promise<void>;
  setMic(on: boolean): void;
  setCamera(on: boolean): void;
  /** Shares this screen stream with the other side; null stops sharing */
  setScreen(stream: MediaStream | null): Promise<void>;
  admit(guestId: string): Promise<void>;
  deny(guestId: string): Promise<void>;
  send(message: CallMessage): void;
  on<K extends keyof CallEvents>(event: K, handler: (value: CallEvents[K]) => void): () => void;
}

export class Emitter {
  private handlers = new Map<string, Set<(value: never) => void>>();

  on<K extends keyof CallEvents>(event: K, handler: (value: CallEvents[K]) => void) {
    const set = this.handlers.get(event) ?? new Set();
    set.add(handler as (value: never) => void);
    this.handlers.set(event, set);
    return () => void set.delete(handler as (value: never) => void);
  }

  protected emit<K extends keyof CallEvents>(event: K, value: CallEvents[K]) {
    for (const handler of this.handlers.get(event) ?? []) (handler as (value: CallEvents[K]) => void)(value);
  }
}
