// A course drawn as the codov logo's pieces: one tile per lesson. Finished lessons take the logo's colours
// (ink squares and circles, coral quarter circles), the next lesson gently pulses, the rest stay faint.
// Purely visual: the numbers are always written next to it.

export type MosaicState = "done" | "next" | "open" | "locked";

type Kind = "square" | "quarter" | "circle";

/** The same lesson always gets the same piece, on the server and in the browser */
export function pieceOf(index: number): { kind: Kind; rotate: number } {
  let h = Math.imul(index + 0x9e37, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;
  const pick = h % 10;
  // Like the logo: half of the pieces are coral quarter circles
  const kind: Kind = pick < 5 ? "quarter" : pick < 8 ? "square" : "circle";
  return { kind, rotate: ((h >>> 4) % 4) * 90 };
}

function Piece({ kind, rotate, state }: { kind: Kind; rotate: number; state: MosaicState }) {
  // Finished lessons: quarter circles in coral, squares and circles in the logo's ink
  const fill = state === "done" ? (kind === "quarter" ? "var(--logo-accent)" : "var(--logo-ink)") : "none";
  const stroke = state === "done" ? "none" : state === "next" ? "var(--brand)" : "var(--border)";
  const common = { fill, stroke, strokeWidth: state === "next" ? 9 : 7, vectorEffect: "non-scaling-stroke" as const };
  return (
    <svg viewBox="-6 -6 112 112" className="block size-full" aria-hidden="true" style={{ rotate: `${rotate}deg` }}>
      {kind === "square" && <rect x="0" y="0" width="100" height="100" rx="16" {...common} />}
      {kind === "circle" && <circle cx="50" cy="50" r="50" {...common} />}
      {kind === "quarter" && <path d="M0 100 A100 100 0 0 1 100 0 L100 100 Z" {...common} />}
    </svg>
  );
}

/** Columns that give a calm block: up to 10 across, about three rows for a typical course */
function columnsFor(total: number) {
  if (total <= 8) return Math.max(total, 1);
  if (total <= 24) return Math.ceil(total / 3);
  return Math.ceil(total / Math.ceil(total / 10));
}

export function LessonMosaic({
  states,
  label,
  size = "lg",
  className = "",
}: {
  states: MosaicState[];
  /** Read out instead of the picture, e.g. "18 of 21 lessons done" */
  label: string;
  size?: "lg" | "sm";
  className?: string;
}) {
  const cols = columnsFor(states.length);
  const tile = size === "lg" ? "var(--mosaic-tile, 2rem)" : "0.875rem";
  return (
    <div
      role="img"
      aria-label={label}
      className={`lesson-mosaic grid w-fit ${size === "lg" ? "gap-1.5 sm:gap-2" : "gap-1"} ${className}`}
      style={{ gridTemplateColumns: `repeat(${cols}, ${tile})` }}
    >
      {states.map((state, i) => {
        const { kind, rotate } = pieceOf(i);
        return (
          <span
            key={i}
            className={`mosaic-tile block aspect-square ${state === "next" ? "mosaic-next" : ""} ${state === "locked" ? "opacity-45" : ""}`}
            style={{ "--i": i } as React.CSSProperties}
          >
            <Piece kind={kind} rotate={rotate} state={state} />
          </span>
        );
      })}
    </div>
  );
}

/** Tile states of a course from getStudentCourses */
export function mosaicStates(course: { lessons: { id: string }[]; completed: Set<string>; open: Set<string>; nextLesson: { id: string } | null }): MosaicState[] {
  return course.lessons.map((l) =>
    course.completed.has(l.id) ? "done" : l.id === course.nextLesson?.id ? "next" : course.open.has(l.id) ? "open" : "locked",
  );
}
