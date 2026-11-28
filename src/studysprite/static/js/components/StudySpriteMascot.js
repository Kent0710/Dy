/* Compact Luminous Butterfly SVG Mascot (reply avatar & WebGL fallback) */

let mascotInstanceCounter = 0;

export function StudySpriteMascot({ state = "idle", size = 44 } = {}) {
  mascotInstanceCounter += 1;
  const uid = mascotInstanceCounter;

  const wrap = document.createElement("div");
  wrap.className = "ss-mascot-wrap";
  wrap.dataset.state = state;
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", "StudySprite butterfly mascot");

  wrap.innerHTML = `
    <svg viewBox="0 0 200 180" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" class="ss-mascot-svg">
      <defs>
        <radialGradient id="ss-bf-wing-${uid}" cx="50%" cy="52%" r="60%">
          <stop offset="0%" stop-color="#fff4fa" />
          <stop offset="40%" stop-color="#d56eff" />
          <stop offset="82%" stop-color="#45dcff" />
          <stop offset="100%" stop-color="#8aefff" stop-opacity="0.7" />
        </radialGradient>
        <radialGradient id="ss-bf-core-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="60%" stop-color="#f0c8ff" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#45dcff" stop-opacity="0" />
        </radialGradient>
      </defs>

      <g class="ss-mascot-body">
        <!-- Left Wings -->
        <g class="ss-bf-wing-left">
          <path d="M 98 92 C 74 36, 22 24, 24 72 C 26 106, 62 114, 98 100 Z" fill="url(#ss-bf-wing-${uid})" opacity="0.88" />
          <path d="M 98 98 C 72 104, 48 134, 62 152 C 74 166, 92 134, 98 106 Z" fill="url(#ss-bf-wing-${uid})" opacity="0.8" />
        </g>

        <!-- Right Wings -->
        <g class="ss-bf-wing-right">
          <path d="M 102 92 C 126 36, 178 24, 176 72 C 174 106, 138 114, 102 100 Z" fill="url(#ss-bf-wing-${uid})" opacity="0.88" />
          <path d="M 102 98 C 128 104, 152 134, 138 152 C 126 166, 108 134, 102 106 Z" fill="url(#ss-bf-wing-${uid})" opacity="0.8" />
        </g>

        <!-- Glowing Body & Antennae -->
        <ellipse cx="100" cy="96" rx="18" ry="38" fill="url(#ss-bf-core-${uid})" />
        <ellipse cx="100" cy="98" rx="4.5" ry="22" fill="#ffffff" />
        <path d="M 99 82 Q 86 58 74 44" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <path d="M 101 82 Q 114 58 126 44" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <circle cx="74" cy="44" r="3.8" fill="#ffffff" />
        <circle cx="126" cy="44" r="3.8" fill="#ffffff" />
      </g>
    </svg>
  `;

  return wrap;
}
