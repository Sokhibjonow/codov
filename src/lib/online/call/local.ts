import { Emitter, type Call, type CallMessage, type CallOptions, type Guest, type Peer } from "./types";

// Development only: a call between two tabs of the same browser on a developer's machine, so the whole
// lesson (waiting room, admit, screen share, recording) can be tried without a provider account.
// Signaling goes over a BroadcastChannel, media over a plain RTCPeerConnection (no STUN/TURN: same machine).
// The server hands this out only when NODE_ENV is not "production" and no DAILY_API_KEY is set.

type Signal =
  | { type: "knock"; from: string; name: string }
  | { type: "admit" | "deny"; from: string; to: string; name: string }
  | { type: "offer" | "answer"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; from: string; to: string; candidate: RTCIceCandidateInit }
  | { type: "screen"; from: string; to: string; on: boolean }
  | { type: "app"; from: string; to: string; message: CallMessage }
  | { type: "bye"; from: string };

// The order of the transceivers (and so of the media sections) is fixed: 0 microphone, 1 camera, 2 screen
const KINDS = ["audio", "video", "video"] as const;

export class LocalCall extends Emitter implements Call {
  private id = crypto.randomUUID();
  private channel: BroadcastChannel;
  private options: CallOptions;
  private pc: RTCPeerConnection | null = null;
  private peerId: string | null = null;
  private peerName = "";
  private remote: (MediaStreamTrack | null)[] = [null, null, null];
  private remoteScreenOn = false;
  private screenTrack: MediaStreamTrack | null = null;
  private waiting = new Map<string, { name: string; seen: number }>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private status: "idle" | "lobby" | "joined" = "idle";

  constructor(info: { room: string }, options: CallOptions) {
    super();
    this.options = options;
    this.channel = new BroadcastChannel(`codov-call-${info.room}`);
    this.channel.onmessage = (e) => void this.onSignal(e.data as Signal);
  }

  private post(signal: Signal) {
    this.channel.postMessage(signal);
  }

  private emitPeer() {
    if (!this.peerId) return this.emit("peer", null);
    const peer: Peer = {
      id: this.peerId,
      name: this.peerName,
      audio: this.remote[0],
      video: this.remote[1],
      screen: this.remoteScreenOn ? this.remote[2] : null,
    };
    this.emit("peer", peer);
  }

  private emitWaiting() {
    const now = Date.now();
    for (const [id, guest] of this.waiting) if (now - guest.seen > 6000) this.waiting.delete(id);
    const list: Guest[] = [...this.waiting].map(([id, g]) => ({ id, name: g.name }));
    this.emit("waiting", list);
  }

  async join() {
    this.emit("status", "joining");
    if (this.options.role === "teacher") {
      this.status = "joined";
      this.emit("status", "joined");
      this.timer = setInterval(() => this.emitWaiting(), 2000);
    } else {
      this.status = "lobby";
      this.emit("status", "lobby");
      const knock = () => this.post({ type: "knock", from: this.id, name: this.options.name });
      knock();
      this.timer = setInterval(() => this.status === "lobby" && knock(), 2000);
    }
  }

  private newConnection() {
    const pc = new RTCPeerConnection();
    pc.onicecandidate = (e) => {
      if (e.candidate && this.peerId) this.post({ type: "ice", from: this.id, to: this.peerId, candidate: e.candidate.toJSON() });
    };
    pc.ontrack = (e) => {
      const index = pc.getTransceivers().indexOf(e.transceiver);
      if (index >= 0 && index < 3) this.remote[index] = e.track;
      this.emitPeer();
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") this.emit("network", "bad");
      if (pc.connectionState === "connected") this.emit("network", "good");
    };
    this.pc = pc;
    return pc;
  }

  private ownTracks() {
    return [this.options.mic, this.options.camera, this.screenTrack];
  }

  private async onSignal(s: Signal) {
    if (s.from === this.id || ("to" in s && s.to !== this.id)) return;
    switch (s.type) {
      case "knock":
        if (this.options.role === "teacher" && this.status === "joined" && s.from !== this.peerId) {
          // The room holds two people: a second student waits until the first one leaves
          this.waiting.set(s.from, { name: s.name, seen: Date.now() });
          this.emitWaiting();
        }
        break;
      case "admit": {
        if (this.status !== "lobby") break;
        this.status = "joined";
        this.peerId = s.from;
        this.peerName = s.name;
        this.emit("status", "joined");
        const pc = this.newConnection();
        this.ownTracks().forEach((track, i) => pc.addTransceiver(track ?? KINDS[i], { direction: "sendrecv" }));
        await pc.setLocalDescription(await pc.createOffer());
        this.post({ type: "offer", from: this.id, to: s.from, sdp: pc.localDescription!.toJSON() });
        this.emitPeer();
        break;
      }
      case "deny":
        if (this.status === "lobby") {
          this.status = "idle";
          this.emit("status", "denied");
        }
        break;
      case "offer": {
        if (s.from !== this.peerId) break;
        const pc = this.pc ?? this.newConnection();
        await pc.setRemoteDescription(s.sdp);
        const own = this.ownTracks();
        for (const [i, transceiver] of pc.getTransceivers().entries()) {
          transceiver.direction = "sendrecv";
          await transceiver.sender.replaceTrack(own[i] ?? null);
        }
        await pc.setLocalDescription(await pc.createAnswer());
        this.post({ type: "answer", from: this.id, to: s.from, sdp: pc.localDescription!.toJSON() });
        if (this.screenTrack) this.post({ type: "screen", from: this.id, to: s.from, on: true });
        break;
      }
      case "answer":
        await this.pc?.setRemoteDescription(s.sdp);
        if (this.screenTrack && this.peerId) this.post({ type: "screen", from: this.id, to: this.peerId, on: true });
        break;
      case "ice":
        await this.pc?.addIceCandidate(s.candidate).catch(() => {});
        break;
      case "screen":
        this.remoteScreenOn = s.on;
        this.emitPeer();
        break;
      case "app":
        this.emit("message", s.message);
        break;
      case "bye":
        if (s.from === this.peerId) this.dropPeer();
        this.waiting.delete(s.from);
        this.emitWaiting();
        break;
    }
  }

  private dropPeer() {
    this.pc?.close();
    this.pc = null;
    this.peerId = null;
    this.remote = [null, null, null];
    this.remoteScreenOn = false;
    this.emitPeer();
  }

  async leave() {
    this.post({ type: "bye", from: this.id });
    if (this.timer) clearInterval(this.timer);
    this.pc?.close();
    this.channel.close();
    this.emit("status", "left");
  }

  setMic(on: boolean) {
    if (this.options.mic) this.options.mic.enabled = on;
  }

  setCamera(on: boolean) {
    if (this.options.camera) this.options.camera.enabled = on;
  }

  async setScreen(stream: MediaStream | null) {
    this.screenTrack = stream?.getVideoTracks()[0] ?? null;
    const sender = this.pc?.getTransceivers()[2]?.sender;
    if (sender) await sender.replaceTrack(this.screenTrack);
    if (this.peerId) this.post({ type: "screen", from: this.id, to: this.peerId, on: Boolean(this.screenTrack) });
  }

  async admit(guestId: string) {
    const guest = this.waiting.get(guestId);
    if (!guest || this.peerId) return;
    this.waiting.delete(guestId);
    this.peerId = guestId;
    this.peerName = guest.name;
    this.newConnection();
    this.post({ type: "admit", from: this.id, to: guestId, name: this.options.name });
    this.emitWaiting();
    this.emitPeer();
  }

  async deny(guestId: string) {
    this.waiting.delete(guestId);
    this.post({ type: "deny", from: this.id, to: guestId, name: this.options.name });
    this.emitWaiting();
  }

  send(message: CallMessage) {
    if (this.peerId) this.post({ type: "app", from: this.id, to: this.peerId, message });
  }
}
