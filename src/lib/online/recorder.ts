import {
  BufferTarget,
  canEncodeAudio,
  canEncodeVideo,
  MediaStreamAudioTrackSource,
  MediaStreamVideoTrackSource,
  Mp4OutputFormat,
  Output,
  Quality,
} from "mediabunny";

// Records one segment (from "start" to "stop") in the teacher's browser: the teacher's shared screen plus
// the teacher's microphone, and the student's voice only when the teacher switches it on. MP4 with H.264
// video and AAC audio (WebCodecs, through mediabunny), moov at the front ("fast start"): every part is a
// complete file that plays on its own, in Telegram on an iPhone too.
//
// A segment is cut into parts under Telegram's 50 MB limit for bots: a new part starts (a new file, with
// its own key frame) when the current one reaches PART_BYTES or PART_MAX_SEC. Each finished part goes to
// `onPart`; nothing is uploaded or stored from here: the part being recorded is in memory only.

/** Leaves room under 50 MB for what the encoders still hand in while a part is being closed */
const PART_BYTES = 42 * 1024 * 1024;
/** A part is closed after 6 minutes at the latest, also when a quiet screen makes it small: a closed tab then loses
 * at most 6 minutes, the tab holds little in memory, and the teacher sees parts arrive during the lesson */
const PART_MAX_SEC = 6 * 60;
// Measured on a 14-inch Retina MacBook screen (3024×1964) with VS Code-like code, typing and scrolling
// (docs/operations.md, "Online lessons"): code stays readable at 1920 px wide and ~1 Mbit/s. Key frames of
// a text screen are big (~300 KB), so they come every 20 s, not every 2–5 s; 10 frames a second are
// plenty for a code editor. Result: ~0.9 Mbit/s with sound, ~6.6 MB a minute, so a part is usually closed by time (6 minutes) before it reaches PART_BYTES.
/** Screens wider than this are scaled down */
const MAX_WIDTH = 1920;
const FRAME_RATE = 10;
const AUDIO_BITRATE = 96_000;
const KEY_FRAME_SEC = 20;

export type RecordedPart = {
  number: number;
  /** The MP4 file, in this tab's memory only (not a Blob: Chrome may page large Blobs to disk) */
  data: ArrayBuffer;
  durationSec: number;
  width: number;
  height: number;
};

export type RecorderOptions = {
  screen: MediaStreamTrack;
  mic: MediaStreamTrack | null;
  studentAudio: MediaStreamTrack | null;
  includeStudent: boolean;
  /** Video bitrate in bits per second */
  videoBitrate: number;
  onPart: (part: RecordedPart) => void;
  onError: (error: unknown) => void;
};

/** Can this browser record MP4 (H.264 + AAC)? Desktop Chrome and Edge can; Safari and Firefox may not. */
export async function canRecordMp4() {
  if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") return false;
  const [video, audio] = await Promise.all([
    canEncodeVideo("avc", { width: 1920, height: 1080, bitrate: 1_000_000 }).catch(() => false),
    canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48_000, bitrate: AUDIO_BITRATE }).catch(() => false),
  ]);
  return video && audio;
}

function evenSize(track: MediaStreamTrack) {
  const { width = 1280, height = 720 } = track.getSettings();
  const scale = Math.min(1, MAX_WIDTH / width);
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

type OpenPart = {
  number: number;
  output: Output<Mp4OutputFormat, BufferTarget>;
  tracks: MediaStreamTrack[];
  startedAt: number;
  bytes: number;
  width: number;
  height: number;
};

export class SegmentRecorder {
  private options: RecorderOptions;
  private audio: AudioContext;
  private mixed: MediaStreamAudioDestinationNode;
  private studentGain: GainNode;
  private studentSource: MediaStreamAudioSourceNode | null = null;
  private current: OpenPart | null = null;
  private parts = 0;
  private handed = 0;
  private closing: Promise<void>[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  constructor(options: RecorderOptions) {
    this.options = options;
    // One audio track for the file: the teacher's microphone, plus the student when switched on
    this.audio = new AudioContext({ sampleRate: 48_000 });
    this.mixed = this.audio.createMediaStreamDestination();
    if (options.mic) this.audio.createMediaStreamSource(new MediaStream([options.mic])).connect(this.mixed);
    this.studentGain = this.audio.createGain();
    this.studentGain.gain.value = options.includeStudent ? 1 : 0;
    this.studentGain.connect(this.mixed);
    this.setStudentAudio(options.studentAudio);
  }

  /** The student's audio track changes when they reconnect */
  setStudentAudio(track: MediaStreamTrack | null) {
    this.studentSource?.disconnect();
    this.studentSource = track ? this.audio.createMediaStreamSource(new MediaStream([track])) : null;
    this.studentSource?.connect(this.studentGain);
  }

  setIncludeStudent(on: boolean) {
    this.studentGain.gain.setTargetAtTime(on ? 1 : 0, this.audio.currentTime, 0.05);
  }

  /** Parts handed to onPart so far */
  get partCount() {
    return this.handed;
  }

  /** Seconds recorded in the current segment so far */
  elapsed(startedAt: number) {
    return (performance.now() - startedAt) / 1000;
  }

  async start() {
    await this.audio.resume();
    await this.openPart();
    this.timer = setInterval(() => {
      const part = this.current;
      if (part && this.isFull(part)) void this.rotate();
    }, 1000);
  }

  private isFull(part: OpenPart) {
    return !this.stopped && (part.bytes >= PART_BYTES || this.elapsed(part.startedAt) >= PART_MAX_SEC);
  }

  private async openPart() {
    const number = ++this.parts;
    // Each part reads its own copies of the tracks, so the next part can start before this one is closed
    const screen = this.options.screen.clone();
    const voice = this.mixed.stream.getAudioTracks()[0].clone();
    const { width, height } = evenSize(screen);
    const part: OpenPart = {
      number,
      output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() }),
      tracks: [screen, voice],
      startedAt: performance.now(),
      bytes: 0,
      width,
      height,
    };
    const count = (packet: { byteLength: number }) => {
      part.bytes += packet.byteLength;
      // Checked on every packet too, not only by the 1-second timer: with Meet in front, this tab is in the
      // background, where Chrome may run timers only once a minute, and a part must still close before 50 MB
      if (this.current === part && this.isFull(part)) void this.rotate();
    };
    const video = new MediaStreamVideoTrackSource(screen as MediaStreamVideoTrack, {
      codec: "avc",
      quality: new Quality(this.options.videoBitrate),
      keyFrameInterval: KEY_FRAME_SEC,
      // The teacher may switch the shared window: frames of another size are fitted into the first size
      sizeChangeBehavior: "contain",
      transform: { width, height, frameRate: FRAME_RATE },
      onEncodedPacket: count,
    });
    const audio = new MediaStreamAudioTrackSource(voice as MediaStreamAudioTrack, {
      codec: "aac",
      quality: new Quality(AUDIO_BITRATE),
      onEncodedPacket: count,
    });
    video.errorPromise.catch(this.options.onError);
    audio.errorPromise.catch(this.options.onError);
    part.output.addVideoTrack(video, { frameRate: FRAME_RATE });
    part.output.addAudioTrack(audio);
    await part.output.start();
    this.current = part;
  }

  private closePart(part: OpenPart) {
    const done = (async () => {
      try {
        await part.output.finalize();
        const buffer = part.output.target.buffer;
        if (buffer && buffer.byteLength > 0) {
          this.handed++;
          this.options.onPart({
            number: part.number,
            data: buffer,
            durationSec: Math.round(this.elapsed(part.startedAt)),
            width: part.width,
            height: part.height,
          });
        }
      } catch (error) {
        this.options.onError(error);
      } finally {
        for (const track of part.tracks) track.stop();
      }
    })();
    this.closing.push(done);
    return done;
  }

  private async rotate() {
    const old = this.current;
    if (!old) return;
    this.current = null;
    await this.openPart();
    void this.closePart(old);
  }

  /** Stops the segment; resolves with the number of parts once every part has been handed to onPart */
  async stop() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    const last = this.current;
    this.current = null;
    if (last) void this.closePart(last);
    await Promise.allSettled(this.closing);
    this.studentSource?.disconnect();
    await this.audio.close().catch(() => {});
    return this.handed;
  }
}
