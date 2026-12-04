import Daily, { type DailyCall, type DailyParticipant, type DailyTrackState } from "@daily-co/daily-js";
import { Emitter, type Call, type CallMessage, type CallOptions, type Peer } from "./types";

// Daily.co through its SDK (call object, no Daily UI): we get the remote tracks ourselves, so the
// teacher's page can record them. The room is private with knocking: the teacher joins with an owner
// token and lets the student in; the student joins without a token and waits in the lobby.

const playable = (t: DailyTrackState | undefined) => (t && t.state === "playable" ? (t.persistentTrack ?? null) : null);

export class DailyCallConnection extends Emitter implements Call {
  private call: DailyCall;
  private url: string;
  private token?: string;
  private options: CallOptions;

  constructor(info: { url: string; token?: string }, options: CallOptions) {
    super();
    this.url = info.url;
    this.token = info.token;
    this.options = options;
    this.call = Daily.createCallObject({
      audioSource: options.mic ?? false,
      videoSource: options.camera ?? false,
      subscribeToTracksAutomatically: true,
      userName: options.name,
    });

    const peerChanged = () => this.emit("peer", this.peer());
    for (const event of ["participant-joined", "participant-updated", "participant-left", "track-started", "track-stopped"] as const) {
      this.call.on(event, peerChanged);
    }
    const waitingChanged = () =>
      this.emit(
        "waiting",
        Object.values(this.call.waitingParticipants()).map((w) => ({ id: w.id, name: w.name })),
      );
    for (const event of ["waiting-participant-added", "waiting-participant-updated", "waiting-participant-removed"] as const) {
      this.call.on(event, waitingChanged);
    }
    this.call.on("app-message", (e) => {
      const data = e?.data as CallMessage | undefined;
      if (data && data.type === "rec") this.emit("message", data);
    });
    this.call.on("network-quality-change", (e) => {
      if (!e) return;
      this.emit("network", e.networkState === "bad" ? "bad" : e.networkState === "warning" ? "low" : "good");
    });
    this.call.on("left-meeting", () => this.emit("status", "left"));
    this.call.on("error", (e) => {
      const type = e?.error?.type as string | undefined;
      console.error("[daily]", type, e?.errorMsg);
      this.emit("status", type === "meeting-full" ? "full" : type === "ejected" ? "denied" : "error");
    });
  }

  private peer(): Peer | null {
    const remote = Object.values(this.call.participants()).find((p: DailyParticipant) => !p.local);
    if (!remote) return null;
    return {
      id: remote.session_id,
      name: remote.user_name,
      audio: playable(remote.tracks.audio),
      video: playable(remote.tracks.video),
      screen: playable(remote.tracks.screenVideo),
    };
  }

  async join() {
    this.emit("status", "joining");
    try {
      await this.call.join({ url: this.url, token: this.token, userName: this.options.name });
    } catch (error) {
      console.error("[daily join]", error);
      // The "error" event has already said why (full, expired…)
      return;
    }
    const state = this.call.accessState();
    if (state.access !== "unknown" && state.access.level === "lobby") {
      this.emit("status", "lobby");
      const result = await this.call.requestAccess({ name: this.options.name, access: { level: "full" } }).catch(() => null);
      this.emit("status", result?.granted ? "joined" : "denied");
    } else {
      this.emit("status", "joined");
    }
    this.emit("peer", this.peer());
  }

  async leave() {
    await this.call.leave().catch(() => {});
    await this.call.destroy().catch(() => {});
  }

  setMic(on: boolean) {
    this.call.setLocalAudio(on);
  }

  setCamera(on: boolean) {
    this.call.setLocalVideo(on);
  }

  async setScreen(stream: MediaStream | null) {
    if (stream) this.call.startScreenShare({ mediaStream: stream, screenVideoSendSettings: "detail-optimized" });
    else this.call.stopScreenShare();
  }

  async admit(id: string) {
    await this.call.updateWaitingParticipant(id, { grantRequestedAccess: true });
  }

  async deny(id: string) {
    await this.call.updateWaitingParticipant(id, { grantRequestedAccess: false });
  }

  send(message: CallMessage) {
    this.call.sendAppMessage(message, "*");
  }
}
