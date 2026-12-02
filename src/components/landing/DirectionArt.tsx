import type { DirectionSlug } from "@/lib/landing/directions";

// A small living scene per direction, drawn from the logo's shapes (animations in landing.css).
// Brand colours are fixed here on purpose: the scenes sit on their own coloured panel in both themes.

const NAVY = "#141B2D";
const CORAL = "#D9502A";
const LIGHT = "#F07A57";
const CREAM = "#F6F3EC";

/** Each scene's panel colour, so the four cards read as a set without looking alike */
export const ART_PANEL: Record<DirectionSlug, string> = {
  kids: "bg-[#141B2D] dark:bg-[#232c45]",
  code: "bg-[#F07A57]",
  ai: "bg-[#D9502A]",
  office: "bg-[#E8E3D8]",
};

function Kids() {
  return (
    <svg viewBox="0 0 240 120" className="h-full w-full" aria-hidden="true">
      <rect x="0" y="96" width="240" height="4" rx="2" fill={CREAM} opacity="0.25" />
      {/* the hero of the game: a coral block with eyes */}
      <g className="art-jump">
        <rect x="56" y="58" width="38" height="38" rx="9" fill={LIGHT} />
        <circle cx="69" cy="72" r="4" fill={NAVY} />
        <circle cx="83" cy="72" r="4" fill={NAVY} />
        <rect x="68" y="83" width="16" height="4" rx="2" fill={NAVY} />
      </g>
      {/* phase-shifted so the block passes right under the jump */}
      <g className="art-slide" style={{ animationDelay: "-0.77s" }}>
        <rect x="170" y="74" width="22" height="22" rx="4" fill={CREAM} />
      </g>
      <g className="art-spin" style={{ transformOrigin: "190px 32px" }}>
        <path d="M190 18 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill={LIGHT} />
      </g>
      <circle cx="36" cy="30" r="8" fill={CREAM} opacity="0.35" />
    </svg>
  );
}

function Code() {
  return (
    <svg viewBox="0 0 240 120" className="h-full w-full" aria-hidden="true">
      <rect x="34" y="14" width="172" height="94" rx="10" fill={CREAM} />
      <rect x="34" y="14" width="172" height="18" rx="10" fill={NAVY} />
      <rect x="34" y="24" width="172" height="8" fill={NAVY} />
      <circle cx="46" cy="23" r="3" fill={LIGHT} />
      <circle cx="56" cy="23" r="3" fill={CREAM} opacity="0.6" />
      <circle cx="66" cy="23" r="3" fill={CREAM} opacity="0.6" />
      <text x="48" y="60" fontFamily="ui-monospace, monospace" fontWeight="700" fontSize="20" fill={CORAL}>
        &lt;/&gt;
      </text>
      <rect className="art-type" x="98" y="46" width="88" height="8" rx="4" fill={NAVY} />
      <rect className="art-type" x="98" y="62" width="62" height="8" rx="4" fill={LIGHT} />
      <rect className="art-type" x="48" y="82" width="120" height="8" rx="4" fill={NAVY} opacity="0.35" />
    </svg>
  );
}

function Ai() {
  return (
    <svg viewBox="0 0 240 120" className="h-full w-full" aria-hidden="true">
      <g className="art-bubble">
        <rect x="30" y="20" width="110" height="34" rx="14" fill={CREAM} />
        <rect x="44" y="33" width="66" height="8" rx="4" fill={NAVY} opacity="0.5" />
      </g>
      <g className="art-bubble art-bubble-2">
        <rect x="96" y="64" width="116" height="38" rx="14" fill={NAVY} />
        <rect x="110" y="78" width="80" height="8" rx="4" fill={LIGHT} />
      </g>
      <path className="art-twinkle" d="M200 22 l5 12 l12 5 l-12 5 l-5 12 l-5 -12 l-12 -5 l12 -5 Z" fill={CREAM} />
      <path className="art-twinkle" style={{ animationDelay: "0.7s" }} d="M40 78 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill={CREAM} />
    </svg>
  );
}

function Office() {
  return (
    <svg viewBox="0 0 240 120" className="h-full w-full" aria-hidden="true">
      <g opacity="0.9">
        {[0, 1, 2, 3].map((row) =>
          [0, 1, 2].map((col) => (
            <rect key={`${row}-${col}`} x={28 + col * 36} y={18 + row * 22} width="32" height="18" rx="3" fill={row === 0 ? NAVY : "#FFFFFF"} />
          )),
        )}
      </g>
      <rect x="150" y="100" width="70" height="3" rx="1.5" fill={NAVY} opacity="0.4" />
      <rect className="art-bar" x="156" y="58" width="14" height="42" rx="3" fill={NAVY} />
      <rect className="art-bar" x="178" y="42" width="14" height="58" rx="3" fill={CORAL} />
      <rect className="art-bar" x="200" y="68" width="14" height="32" rx="3" fill={LIGHT} />
    </svg>
  );
}

const ART: Record<DirectionSlug, () => React.ReactElement> = { kids: Kids, code: Code, ai: Ai, office: Office };

export function DirectionArt({ slug }: { slug: DirectionSlug }) {
  const Art = ART[slug];
  return <Art />;
}
