import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { pieceOf } from "@/components/learn/LessonMosaic";
import { loadPublicPortfolio } from "@/lib/portfolio";

// The picture under a shared link (Telegram, WhatsApp): the student's name, numbers, and their course as logo pieces.

export const alt = "codov portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#141B2D";
const PAPER = "#F6F3EC";
const CORAL = "#F07A57";

const fontFiles = ["latin", "latin-ext", "cyrillic"].flatMap((subset) =>
  ([700, 900] as const).map((weight) => ({ file: `nunito-${subset}-${weight}-normal.woff`, weight })),
);

async function fonts() {
  return Promise.all(
    fontFiles.map(async ({ file, weight }) => ({
      name: "Nunito",
      data: await readFile(join(process.cwd(), "assets/fonts", file)),
      weight,
      style: "normal" as const,
    })),
  );
}

/** One lesson as a piece of the logo: filled when done, an outline when not */
function Piece({ index, done, tile }: { index: number; done: boolean; tile: number }) {
  const { kind, rotate } = pieceOf(index);
  const color = kind === "quarter" ? CORAL : PAPER;
  const radius = kind === "circle" ? tile : kind === "square" ? tile * 0.16 : 0;
  const shape = {
    width: tile,
    height: tile,
    transform: `rotate(${rotate}deg)`,
    borderRadius: radius,
    ...(kind === "quarter" && { borderTopLeftRadius: tile }),
  };
  return done ? (
    <div style={{ ...shape, backgroundColor: color }} />
  ) : (
    <div style={{ ...shape, borderWidth: 3, borderStyle: "solid", borderColor: "rgba(246,243,236,0.18)" }} />
  );
}

function LogoSymbol() {
  return (
    <svg width="64" height="64" viewBox="302 302 420 420">
      <rect x="302" y="302" width="200" height="200" rx="20" fill={PAPER} />
      <path d="M522 502 A200 200 0 0 1 722 302 L722 502 Z" fill={CORAL} />
      <path d="M302 522 L502 522 L502 722 A200 200 0 0 1 302 522 Z" fill={CORAL} />
      <rect x="522" y="522" width="200" height="200" rx="100" fill={PAPER} />
    </svg>
  );
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [data, fontData] = await Promise.all([loadPublicPortfolio(code), fonts()]);

  const course = data?.mainCourse ?? null;
  const lessons = course ? course.lessons.slice(0, 40) : [];
  const cols = lessons.length <= 8 ? Math.max(lessons.length, 1) : Math.ceil(lessons.length / Math.ceil(lessons.length / 8));
  const tile = Math.min(56, Math.floor((420 - (cols - 1) * 10) / cols));
  const name = data?.name ?? "codov";
  const numbers = data
    ? [
        { value: data.works.length, label: "ta ish" },
        { value: data.lessonsDone, label: "ta dars" },
        ...(data.certificates.length ? [{ value: data.certificates.length, label: "sertifikat" }] : []),
      ]
    : [];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: INK, color: PAPER, fontFamily: "Nunito", padding: "64px 72px", position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <LogoSymbol />
            <span style={{ fontSize: 30, fontWeight: 900, color: CORAL, letterSpacing: 2 }}>PORTFOLIO</span>
          </div>
          <div style={{ display: "flex", marginTop: "auto", fontSize: name.length > 16 ? 76 : 96, fontWeight: 900, lineHeight: 1.02, letterSpacing: -1 }}>{name}</div>
          <div style={{ display: "flex", gap: 40, marginTop: 28 }}>
            {numbers.map((n) => (
              <div key={n.label} style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <span style={{ fontSize: 56, fontWeight: 900 }}>{n.value}</span>
                <span style={{ fontSize: 28, fontWeight: 700, color: "rgba(246,243,236,0.7)" }}>{n.label}</span>
              </div>
            ))}
          </div>
          <span style={{ marginTop: 36, fontSize: 28, fontWeight: 900, color: CORAL }}>codov.uz</span>
        </div>
        {lessons.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", alignContent: "center", width: cols * tile + (cols - 1) * 10, gap: 10, marginLeft: 48 }}>
            {lessons.map((l, i) => (
              <Piece key={l.id} index={i} done={course!.completed.has(l.id)} tile={tile} />
            ))}
          </div>
        )}
      </div>
    ),
    { ...size, fonts: fontData },
  );
}
