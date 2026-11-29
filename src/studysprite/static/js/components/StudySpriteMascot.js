/* Living 3D-Styled StudySprite Mascot Component
 * Chubby mochi proportions matching reference + energetic multi-expression choreography
 */

let mascotInstanceCounter = 0;

const IDLE_MOVES = ["jump", "happy", "peek", "wink", "jump", "happy"];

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

  // Wider, chubbier gumdrop/mochi silhouette matching Image 1 reference
  wrap.innerHTML = `
    <svg viewBox="0 0 220 185" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" class="ss-mascot-svg">
      <defs>
        <radialGradient id="ss-vol-${uid}" cx="38%" cy="32%" r="72%" fx="34%" fy="26%">
          <stop offset="0%" stop-color="#f6fdf9" />
          <stop offset="30%" stop-color="#d7f3e4" />
          <stop offset="70%" stop-color="#aadfc4" />
          <stop offset="92%" stop-color="#87c8a8" />
          <stop offset="100%" stop-color="#9ed7bb" />
        </radialGradient>

        <radialGradient id="ss-dome-${uid}" cx="36%" cy="24%" r="50%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.65" />
          <stop offset="65%" stop-color="#ffffff" stop-opacity="0.12" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>

        <linearGradient id="ss-ao-${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.6" />
          <stop offset="65%" stop-color="#ffffff" stop-opacity="0" />
          <stop offset="100%" stop-color="#5a9c7c" stop-opacity="0.32" />
        </linearGradient>

        <radialGradient id="ss-blush-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e8ada3" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#e8ada3" stop-opacity="0" />
        </radialGradient>

        <radialGradient id="ss-shadow-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#000000" stop-opacity="0.24" />
          <stop offset="65%" stop-color="#000000" stop-opacity="0.09" />
          <stop offset="100%" stop-color="#000000" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Soft 3D Ground Shadow -->
      <ellipse class="ss-mascot-shadow" cx="110" cy="166" rx="74" ry="11" fill="url(#ss-shadow-${uid})" />

      <!-- Living 3D Chubby Mochi Body -->
      <g class="ss-mascot-body">
        <path
          d="M 110 44 C 156 44, 188 80, 188 118 C 188 146, 160 156, 110 156 C 60 156, 32 146, 32 118 C 32 80, 64 44, 110 44 Z"
          fill="url(#ss-vol-${uid})"
          stroke="url(#ss-ao-${uid})"
          stroke-width="2"
        />

        <!-- Upper 3D Specular Sheen -->
        <path
          d="M 110 46 C 154 46, 185 80, 185 116 C 185 142, 158 153, 110 153 C 62 153, 35 142, 35 116 C 35 80, 66 46, 110 46 Z"
          fill="url(#ss-dome-${uid})"
        />

        <!-- Glossy Highlights matching reference -->
        <path
          d="M 60 76 C 72 60, 88 54, 106 54"
          fill="none"
          stroke="#ffffff"
          stroke-width="5.5"
          stroke-linecap="round"
          opacity="0.9"
        />
        <ellipse cx="52" cy="89" rx="3.4" ry="3.8" fill="#ffffff" opacity="0.88" />

        <!-- Education Graduation Cap -->
        <g class="ss-mascot-hat" transform="translate(4, -3) rotate(-6 110 46)">
          <path d="M 78 48 C 80 35, 140 35, 142 48 C 128 53, 92 53, 78 48 Z" fill="#202328" />
          <polygon points="110,19 162,36 110,51 58,36" fill="#282c32" stroke="#181a1e" stroke-width="1.5" stroke-linejoin="round" />
          <circle cx="110" cy="35" r="3.4" fill="#d9a84e" />
          <path d="M 110 35 Q 145 36 151 58" fill="none" stroke="#d9a84e" stroke-width="2.4" stroke-linecap="round" />
          <polygon points="151,56 146,69 156,69" fill="#d9a84e" />
        </g>

        <!-- Face Group -->
        <g class="ss-mascot-face">
          <!-- Soft Blush Cheeks -->
          <ellipse class="ss-mascot-blush" cx="67" cy="116" rx="11" ry="5.5" fill="url(#ss-blush-${uid})" />
          <ellipse class="ss-mascot-blush" cx="153" cy="116" rx="11" ry="5.5" fill="url(#ss-blush-${uid})" />

          <!-- Left Eye -->
          <g class="ss-mascot-eye ss-mascot-eye-left">
            <ellipse cx="86" cy="105" rx="5.5" ry="7.4" fill="#181c19" />
            <ellipse cx="84.2" cy="102" rx="1.9" ry="2.5" fill="#ffffff" />
            <circle cx="88" cy="107.6" r="0.9" fill="#ffffff" opacity="0.6" />
          </g>

          <!-- Right Eye -->
          <g class="ss-mascot-eye ss-mascot-eye-right">
            <ellipse cx="134" cy="105" rx="5.5" ry="7.4" fill="#181c19" />
            <ellipse cx="132.2" cy="102" rx="1.9" ry="2.5" fill="#ffffff" />
            <circle cx="136" cy="107.6" r="0.9" fill="#ffffff" opacity="0.6" />
          </g>

          <!-- Happy Squint Eyes (shown during happy/smile bursts) -->
          <g class="ss-mascot-happy-eyes">
            <path d="M 79 106 Q 86 98 93 106" fill="none" stroke="#181c19" stroke-width="3.2" stroke-linecap="round" />
            <path d="M 127 106 Q 134 98 141 106" fill="none" stroke="#181c19" stroke-width="3.2" stroke-linecap="round" />
          </g>

          <!-- Default Smile -->
          <path
            class="ss-mascot-mouth"
            d="M 101 112 Q 110 121 119 112"
            fill="none"
            stroke="#181c19"
            stroke-width="3.3"
            stroke-linecap="round"
          />

          <!-- Open Cheerful Smile (shown during happy/talking) -->
          <path
            class="ss-mascot-mouth-open"
            d="M 100 111 Q 110 124 120 111 Z"
            fill="#181c19"
          />
        </g>
      </g>
    </svg>
  `;

  function triggerMove(moveName, durationMs = 900) {
    wrap.dataset.move = moveName;
    clearTimeout(wrap._moveTimer);
    wrap._moveTimer = setTimeout(() => {
      if (wrap.isConnected) {
        delete wrap.dataset.move;
      }
    }, durationMs);
  }

  // Energetic randomized behavior loop for idle mascots
  if (state === "idle") {
    let idx = Math.floor(Math.random() * IDLE_MOVES.length);
    const scheduleNext = () => {
      const delay = 2100 + Math.random() * 2200;
      wrap._idleTimer = setTimeout(() => {
        if (!wrap.isConnected) return;
        if (wrap.dataset.state === "idle" && !wrap.dataset.move) {
          const move = IDLE_MOVES[idx % IDLE_MOVES.length];
          idx += 1 + Math.floor(Math.random() * 2);
          triggerMove(move, 950);
        }
        scheduleNext();
      }, delay);
    };
    scheduleNext();
  }

  // Interactive click: cycle between joyful jump and happy smile!
  let clickCount = 0;
  wrap.addEventListener("click", () => {
    clickCount += 1;
    const move = clickCount % 2 === 1 ? "jump" : "happy";
    delete wrap.dataset.move;
    void wrap.offsetWidth;
    triggerMove(move, 900);
  });

  return wrap;
}
