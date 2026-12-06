import { NextResponse } from "next/server";
import { z } from "zod";
import { claimJob } from "@/lib/jobs";
import { relayClaimValid } from "@/lib/online/recordings";

// The recording relay (deploy/cloudflare/recording-relay) spends a ticket here before sending its part to
// Telegram: signed with the shared RECORDING_RELAY_SECRET, answered ok only the first time for a nonce. So a
// ticket copied from the teacher's browser can't post more videos to the channel.

const Body = z.object({ n: z.string().regex(/^[0-9a-f]{32}$/), mac: z.string().min(20).max(100) });

export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success || !relayClaimValid(body.data.n, body.data.mac)) return NextResponse.json({ ok: false }, { status: 403 });
  const first = await claimJob(`relay-ticket:${body.data.n}`, new Date(0));
  return NextResponse.json({ ok: first }, { status: first ? 200 : 409 });
}
