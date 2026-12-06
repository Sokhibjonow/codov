// codov recording relay — a Cloudflare Worker.
//
// The teacher's browser records an online lesson in MP4 parts (each under 50 MB) and sends every part
// here; this Worker passes it straight on to Telegram (sendVideo into the private recordings channel)
// and answers with the message id. Nothing is stored: the body is streamed through.
//
// Why a Worker: the site runs on Vercel, whose functions accept at most 4.5 MB per request, and the bot
// token must never reach a browser. The token and the channel live only here, as secrets.
//
// Every request carries a ticket (header X-Ticket) signed by the site with RELAY_SECRET: the caption,
// duration, size limit and expiry of exactly one part, and a nonce. Before sending, the Worker spends the
// ticket at the site (POST <SITE_URL>/api/online/relay-claim, signed with the same secret): a ticket works once,
// a copy of it is refused. The answer carries a proof, HMAC of the part id and the Telegram message id, so the
// site never takes a message id from the browser alone (a forged id could send the family someone else's video).
// Tickets without a nonce (made by a site version before this one) are not spent; they expire within 2 hours.
//
// Secrets (Settings → Variables and Secrets, type "Secret"):
//   TELEGRAM_BOT_TOKEN   the bot's token (@BotFather); the bot is an administrator of the channel
//   TELEGRAM_CHAT_ID     the channel, e.g. -1001234567890
//   RELAY_SECRET         a long random string; the same value as RECORDING_RELAY_SECRET on Vercel
// Variables (plain text):
//   ALLOWED_ORIGINS      sites allowed to send, comma-separated (default https://www.codov.uz)
//   SITE_URL             where tickets are spent (default https://www.codov.uz)
//   TELEGRAM_API         only for local tests (default https://api.telegram.org)

const enc = new TextEncoder();

function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, "content-type": "application/json" } });
}

function fromBase64url(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function toBase64url(bytes) {
  let text = "";
  for (const b of new Uint8Array(bytes)) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

/** Spends the ticket at the site; true only the first time. */
async function spend(nonce, env) {
  const site = (env.SITE_URL || "https://www.codov.uz").replace(/\/$/, "");
  try {
    const res = await fetch(`${site}/api/online/relay-claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ n: nonce, mac: await hmac(env.RELAY_SECRET, `claim:${nonce}`) }),
    });
    const data = await res.json().catch(() => null);
    return Boolean(res.ok && data && data.ok);
  } catch {
    return false;
  }
}

/** The ticket's payload if its signature is right and it hasn't expired; otherwise null. */
async function readTicket(value, secret) {
  if (!value || !secret) return null;
  const [body, mac] = value.split(".");
  if (!body || !mac) return null;
  try {
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("HMAC", key, fromBase64url(mac), enc.encode(body)))) return null;
    const ticket = JSON.parse(new TextDecoder().decode(fromBase64url(body)));
    return ticket.x > Date.now() / 1000 ? ticket : null;
  } catch {
    return null;
  }
}

const relay = {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGINS || "https://www.codov.uz").split(",").map((s) => s.trim()).filter(Boolean);
    const origin = request.headers.get("origin") || "";
    const ok = allowed.includes(origin);
    const cors = ok
      ? {
          "access-control-allow-origin": origin,
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type, x-ticket",
          "access-control-max-age": "86400",
          vary: "origin",
        }
      : {};

    if (request.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: cors });
    if (request.method !== "POST") return json({ ok: false, error: "method" }, 405, cors);
    if (!ok) return json({ ok: false, error: "origin" }, 403, cors);

    const ticket = await readTicket(request.headers.get("x-ticket"), env.RELAY_SECRET);
    if (!ticket) return json({ ok: false, error: "ticket" }, 401, cors);
    const length = Number(request.headers.get("content-length"));
    if (!request.body || !Number.isFinite(length) || length <= 0) return json({ ok: false, error: "empty" }, 400, cors);
    if (length > ticket.m) return json({ ok: false, error: "too large" }, 413, cors);
    if (ticket.n && !(await spend(String(ticket.n), env))) return json({ ok: false, error: "ticket used" }, 409, cors);

    // multipart/form-data around the streamed body: Telegram gets the file, the Worker never holds it
    const boundary = `codov${crypto.randomUUID().replace(/-/g, "")}`;
    const head = enc.encode(
      `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="lesson.mp4"\r\nContent-Type: video/mp4\r\n\r\n`,
    );
    const tail = enc.encode(`\r\n--${boundary}--\r\n`);
    const total = head.byteLength + length + tail.byteLength;
    // FixedLengthStream (Cloudflare) sends a Content-Length instead of chunked encoding
    const { readable, writable } = typeof FixedLengthStream === "function" ? new FixedLengthStream(total) : new TransformStream();
    const pump = (async () => {
      let writer = writable.getWriter();
      await writer.write(head);
      writer.releaseLock();
      await request.body.pipeTo(writable, { preventClose: true });
      writer = writable.getWriter();
      await writer.write(tail);
      await writer.close();
    })();

    const params = new URLSearchParams({
      chat_id: env.TELEGRAM_CHAT_ID,
      caption: String(ticket.c).slice(0, 1024),
      parse_mode: "HTML",
      supports_streaming: "true",
      duration: String(ticket.d),
      width: String(ticket.w),
      height: String(ticket.h),
    });
    const api = env.TELEGRAM_API || "https://api.telegram.org";
    let data = null;
    try {
      const res = await fetch(`${api}/bot${env.TELEGRAM_BOT_TOKEN}/sendVideo?${params}`, {
        method: "POST",
        headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
        body: readable,
        duplex: "half",
      });
      data = await res.json().catch(() => null);
      if (!data) data = { ok: false, description: `telegram ${res.status}` };
    } catch (error) {
      data = { ok: false, description: String(error) };
    }
    await pump.catch(() => {});
    if (!data.ok) {
      console.log(`part ${ticket.p}: ${data.description}`);
      return json({ ok: false, error: data.description || "telegram" }, 502, cors);
    }
    const messageId = data.result.message_id;
    return json({ ok: true, messageId, proof: await hmac(env.RELAY_SECRET, `sent:${ticket.p}:${messageId}`) }, 200, cors);
  },
};

export default relay;
