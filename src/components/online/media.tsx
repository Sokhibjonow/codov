"use client";

import { useEffect, useRef } from "react";

/** Camera and microphone; if the camera is missing or busy, the lesson still works with sound only. */
export const presentTracks = (...tracks: (MediaStreamTrack | null)[]) => tracks.filter((x): x is MediaStreamTrack => x !== null);

export async function getCameraAndMic(): Promise<{ mic: MediaStreamTrack | null; camera: MediaStreamTrack | null }> {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio, video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
    return { mic: stream.getAudioTracks()[0] ?? null, camera: stream.getVideoTracks()[0] ?? null };
  } catch {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio });
      return { mic: stream.getAudioTracks()[0] ?? null, camera: null };
    } catch {
      return { mic: null, camera: null };
    }
  }
}

/** Only the microphone: the recording's voice in a Google Meet lesson (Meet keeps its own microphone too) */
export async function getMic(): Promise<MediaStreamTrack | null> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return stream.getAudioTracks()[0] ?? null;
  } catch {
    return null;
  }
}

export const canShareScreen = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);

/** The screen to show (and to record): text-friendly encoding, no system audio */
export async function getScreen() {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15, max: 30 } }, audio: false });
  const track = stream.getVideoTracks()[0];
  if (track) track.contentHint = "detail";
  return stream;
}

export function VideoTile({
  track,
  mirror,
  fit = "cover",
  className = "",
}: {
  track: MediaStreamTrack | null;
  mirror?: boolean;
  fit?: "cover" | "contain";
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = track ? new MediaStream([track]) : null;
  }, [track]);
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={`${fit === "contain" ? "object-contain" : "object-cover"} ${mirror ? "-scale-x-100" : ""} ${className}`}
    />
  );
}

/** The other side's voice */
export function RemoteAudio({ track }: { track: MediaStreamTrack | null }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const audio = ref.current;
    if (!audio) return;
    audio.srcObject = track ? new MediaStream([track]) : null;
    if (track) void audio.play().catch(() => {});
  }, [track]);
  return <audio ref={ref} autoPlay />;
}

/** POST helper for the lesson APIs */
export async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? `HTTP ${res.status}`), { status: res.status, data });
  return data;
}

export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
