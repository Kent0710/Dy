/* Living StudySprite Mascot Component (idle, thinking, talking, and click-boop states) */

export function StudySpriteMascot({ state = "idle", size = 96 } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "ss-mascot-wrap";
  wrap.dataset.state = state;
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", "StudySprite mascot");

  wrap.innerHTML = `
    <svg viewBox="0 0 200 185" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" class="ss-mascot-svg">
      <defs>
        <radialGradient id="ss-blob-grad" cx="42%" cy="34%" r="68%">
          <stop offset="0%" stop-color="#eaf8f1" />
          <stop offset="55%" stop-color="#c9ecda" />
          <stop offset="100%" stop-color="#a5dbc0" />
        </radialGradient>
        <linearGradient id="ss-rim-grad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#8cc9ab" stop-opacity="0.35" />
        </linearGradient>
      </defs>

      <!-- Ground Shadow -->
      <ellipse class="ss-mascot-shadow" cx="100" cy="166" rx="56" ry="8" fill="currentColor" opacity="0.11" />

      <!-- Living Blob Body -->
      <g class="ss-mascot-body">
        <path
          d="M 100 28 C 142 28, 166 72, 166 114 C 166 144, 142 154, 100 154 C 58 154, 34 144, 34 114 C 34 72, 58 28, 100 28 Z"
          fill="url(#ss-blob-grad)"
          stroke="url(#ss-rim-grad)"
          stroke-width="2"
        />

        <!-- Glossy Highlights -->
        <path
          d="M 62 66 C 70 50, 84 43, 100 42"
          fill="none"
          stroke="#ffffff"
          stroke-width="5.5"
          stroke-linecap="round"
          opacity="0.88"
        />
        <ellipse cx="55" cy="79" rx="3" ry="3.4" fill="#ffffff" opacity="0.85" />

        <!-- Face Group (glances & tilts like a living companion) -->
        <g class="ss-mascot-face">
          <!-- Blush Cheeks -->
          <ellipse cx="64" cy="112" rx="7.5" ry="4" fill="#e4beb5" opacity="0.9" />
          <ellipse cx="136" cy="112" rx="7.5" ry="4" fill="#e4beb5" opacity="0.9" />

          <!-- Left Eye -->
          <g class="ss-mascot-eye ss-mascot-eye-left">
            <ellipse cx="80" cy="100" rx="5.2" ry="7" fill="#1f2421" />
            <ellipse cx="78.3" cy="97.3" rx="1.7" ry="2.2" fill="#ffffff" />
          </g>

          <!-- Right Eye -->
          <g class="ss-mascot-eye ss-mascot-eye-right">
            <ellipse cx="120" cy="100" rx="5.2" ry="7" fill="#1f2421" />
            <ellipse cx="118.3" cy="97.3" rx="1.7" ry="2.2" fill="#ffffff" />
          </g>

          <!-- Smile -->
          <path
            class="ss-mascot-mouth"
            d="M 92 108 Q 100 116 108 108"
            fill="none"
            stroke="#1f2421"
            stroke-width="3.2"
            stroke-linecap="round"
          />
        </g>
      </g>
    </svg>
  `;

  wrap.addEventListener("click", () => {
    wrap.classList.remove("ss-mascot-boop");
    void wrap.offsetWidth;
    wrap.classList.add("ss-mascot-boop");
  });

  return wrap;
}
