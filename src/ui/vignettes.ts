/**
 * Memory vignettes (art bible §7): two or three flat translucent silhouettes
 * per memory, drawn as inline SVG above the memory card's text. Pale gold on
 * the card's teal, no outlines, like a memory seen through water.
 */

const GOLD = '#F3D98C';
const PALE = '#FFF3D0';
const RIBBON = '#D9735A';

function frame(inner: string): string {
  return `<svg class="vignette" viewBox="0 0 320 150" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="vg" cx="50%" cy="55%" r="60%"><stop offset="0" stop-color="${PALE}" stop-opacity="0.22"/><stop offset="1" stop-color="${PALE}" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="160" cy="80" rx="160" ry="75" fill="url(#vg)"/>
  <path d="M20 132 Q160 122 300 132" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="2" fill="none"/>
  ${inner}
</svg>`;
}

/** Older sister kneeling behind a small boy, her hands over his, a ribbon between them. */
const KNOT = frame(`
  <g fill="${GOLD}" fill-opacity="0.55">
    <!-- Mara, kneeling, hair tied back -->
    <circle cx="140" cy="52" r="13"/>
    <ellipse cx="128" cy="46" rx="7" ry="6"/>
    <path d="M126 64 Q140 60 152 66 L160 104 Q148 112 128 110 Q118 96 126 64 Z"/>
    <path d="M124 110 Q150 104 168 120 L170 130 L120 130 Z"/>
    <path d="M150 72 Q168 78 176 92 L172 96 Q160 86 148 82 Z"/>
  </g>
  <g fill="${PALE}" fill-opacity="0.7">
    <!-- the boy -->
    <circle cx="184" cy="74" r="10"/>
    <path d="M174 86 Q186 82 196 88 L198 120 Q186 126 172 122 Z"/>
    <path d="M172 122 L200 122 L202 130 L170 130 Z"/>
    <path d="M190 94 Q178 96 172 98 L172 102 Q182 102 192 100 Z"/>
  </g>
  <!-- the ribbon and its double loop -->
  <g fill="none" stroke="${RIBBON}" stroke-width="3" stroke-linecap="round" stroke-opacity="0.9">
    <path d="M150 100 Q166 92 176 100 Q188 108 210 100"/>
    <ellipse cx="170" cy="96" rx="6" ry="4"/>
    <ellipse cx="180" cy="96" rx="6" ry="4"/>
    <path d="M175 99 L170 112 M175 99 L182 111"/>
  </g>`);

/** Mara on tiptoe tying her ribbon high on a branch; the shut gate far off. */
const BRANCH = frame(`
  <!-- the crossing gate, far and shut -->
  <g fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="5">
    <path d="M250 128 L250 70 A22 22 0 0 1 268 52"/>
    <path d="M294 128 L294 70 A22 22 0 0 0 276 52"/>
  </g>
  <!-- tree and branch -->
  <g fill="${GOLD}" fill-opacity="0.4">
    <path d="M40 130 Q46 80 40 20 L58 20 Q56 80 64 130 Z"/>
    <path d="M56 40 Q110 30 170 34 L170 40 Q110 38 58 50 Z"/>
  </g>
  <!-- Mara reaching -->
  <g fill="${PALE}" fill-opacity="0.65">
    <circle cx="150" cy="62" r="11"/>
    <ellipse cx="139" cy="58" rx="6" ry="5"/>
    <path d="M140 74 Q152 70 162 76 L168 116 Q152 124 136 118 Z"/>
    <path d="M144 118 L148 130 L154 130 L152 118 Z M156 118 L162 129 L168 128 L160 116 Z"/>
    <path d="M156 78 Q164 60 168 42 L173 43 Q170 64 162 82 Z"/>
  </g>
  <g fill="none" stroke="${RIBBON}" stroke-width="3" stroke-linecap="round" stroke-opacity="0.9">
    <ellipse cx="164" cy="38" rx="6" ry="4"/>
    <ellipse cx="175" cy="38" rx="6" ry="4"/>
    <path d="M170 41 Q166 56 172 66 M170 41 Q178 54 186 60"/>
  </g>`);

export const VIGNETTES: Record<string, string> = { mem01: KNOT, mem02: BRANCH };

/** Title mark: the double-loop knot that ties every ribbon on the road. */
export const TITLE_MARK = `<svg class="title-mark" viewBox="0 0 120 70" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
  <g fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round">
    <ellipse cx="44" cy="28" rx="18" ry="12" transform="rotate(-12 44 28)"/>
    <ellipse cx="76" cy="28" rx="18" ry="12" transform="rotate(12 76 28)"/>
  </g>
  <g fill="none" stroke="${RIBBON}" stroke-width="4" stroke-linecap="round">
    <path d="M60 34 Q52 50 40 64"/><path d="M60 34 Q70 48 84 60"/>
  </g>
  <circle cx="60" cy="32" r="5" fill="${GOLD}"/>
</svg>`;
