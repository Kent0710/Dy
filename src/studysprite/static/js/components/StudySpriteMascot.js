/* Living 3D-Styled StudySprite Mascot Component */

let mascotInstanceCounter = 0;

export function StudySpriteMascot({ state = "idle", size = 124 } = {}) {
  mascotInstanceCounter += 1;
  const uid = mascotInstanceCounter;

  const wrap = document.createElement("div");
  wrap.className = "ss-mascot-wrap";
  wrap.dataset.state = state;
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", "StudySprite mascot");

  wrap.innerHTML = `
    <svg viewBox="0 0 200 190" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" class="ss-mascot-svg">
      <defs>
        <!-- 3D Volumetric Subsurface Body Gradient -->
        <radialGradient id="ss-vol-${uid}" cx="38%" cy="28%" r="72%" fx="34%" fy="24%">
          <stop offset="0%" stop-color="#f5fcf8" />
          <stop offset="28%" stop-color="#d7f3e5" />
          <stop offset="68%" stop-color="#a8dec3" />
          <stop offset="90%" stop-color="#7ec2a1" />
          <stop offset="100%" stop-color="#9ad4b8" />
        </radialGradient>

        <!-- Soft Top-Left Gel Dome Glow -->
        <radialGradient id="ss-dome-${uid}" cx="35%" cy="22%" r="48%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72" />
          <stop offset="65%" stop-color="#ffffff" stop-opacity="0.14" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>

        <!-- Bottom Bounce-Light / Ambient Occlusion -->
        <linearGradient id="ss-ao-${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55" />
          <stop offset="65%" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="100%" stop-color="#4e8f70" stop-opacity="0.38" />
        </linearGradient>

        <!-- 3D Blush Gradient -->
        <radialGradient id="ss-blush-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#ebada3" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#ebada3" stop-opacity="0" />
        </radialGradient>

        <!-- Ground Contact Shadow -->
        <radialGradient id="ss-shadow-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.28" />
          <stop offset="65%" stop-color="#000000" stop-opacity="0.1" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Soft 3D Ground Shadow -->
      <ellipse class="ss-mascot-shadow" cx="100" cy="168" rx="64" ry="11" fill="url(#ss-shadow-${uid})" />

      <!-- Living 3D Blob Body -->
      <g class="ss-mascot-body">
        <!-- Base 3D Volume -->
        <path
          d="M 100 24 C 145 24, 170 70, 170 115 C 170 147, 144 158, 100 158 C 56 158, 30 147, 30 115 C 30 70, 55 24, 100 24 Z"
          fill="url(#ss-vol-${uid})"
          stroke="url(#ss-ao-${uid})"
          stroke-width="2.5"
        />

        <!-- Upper 3D Specular Sheen -->
        <path
          d="M 100 26 C 142 26, 166 70, 166 112 C 166 142, 142 154, 100 154 C 58 154, 34 142, 34 112 C 34 70, 58 26, 100 26 Z"
          fill="url(#ss-dome-${uid})"
        />

        <!-- Crisp Glossy Highlights -->
        <path
          d="M 59 64 C 68 46, 83 38, 101 37"
          fill="none"
          stroke="#ffffff"
          stroke-width="6"
          stroke-linecap="round"
          opacity="0.92"
        />
        <ellipse cx="51" cy="79" rx="3.4" ry="4" fill="#ffffff" opacity="0.88" />

        <!-- Subtle Rim Bounce Light at Bottom -->
        <path
          d="M 62 146 Q 100 154 138 146"
          fill="none"
          stroke="#e8fbf2"
          stroke-width="2.5"
          stroke-linecap="round"
          opacity="0.45"
        />

        <!-- Face Group -->
        <g class="ss-mascot-face">
          <!-- Soft 3D Blush Cheeks -->
          <ellipse cx="62" cy="113" rx="11" ry="6" fill="url(#ss-blush-${uid})" />
          <ellipse cx="138" cy="113" rx="11" ry="6" fill="url(#ss-blush-${uid})" />

          <!-- Left Eye (with dual 3D catchlights) -->
          <g class="ss-mascot-eye ss-mascot-eye-left">
            <ellipse cx="79" cy="100" rx="5.8" ry="7.8" fill="#181c19" />
            <ellipse cx="77" cy="96.8" rx="2.1" ry="2.7" fill="#ffffff" />
            <circle cx="81.2" cy="102.8" r="1" fill="#ffffff" opacity="0.6" />
          </g>

          <!-- Right Eye (with dual 3D catchlights) -->
          <g class="ss-mascot-eye ss-mascot-eye-right">
            <ellipse cx="121" cy="100" rx="5.8" ry="7.8" fill="#181c19" />
            <ellipse cx="119" cy="96.8" rx="2.1" ry="2.7" fill="#ffffff" />
            <circle cx="123.2" cy="102.8" r="1" fill="#ffffff" opacity="0.6" />
          </g>

          <!-- Smile -->
          <path
            class="ss-mascot-mouth"
            d="M 91 109 Q 100 118 109 109"
            fill="none"
            stroke="#181c19"
            stroke-width="3.4"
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
