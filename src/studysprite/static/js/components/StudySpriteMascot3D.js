/* True 3D WebGL StudySprite Mascot (vendored Three.js, zero Sprite CPU cost) */

const V = new URL(import.meta.url).search;

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = import(`../vendor/three.module.min.js${V}`);
  }
  return threePromise;
}

function createShadowTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.28)");
  grad.addColorStop(0.6, "rgba(0, 0, 0, 0.1)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

const MOVES = ["jump", "happy", "peek", "wink", "jump", "happy"];

export function StudySpriteMascot3D({ state = "idle", size = 148 } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "ss-mascot-3d-wrap";
  wrap.dataset.state = state;
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", "StudySprite 3D mascot");

  // Respect reduced motion or missing WebGL via clean SVG fallback
  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function mountFallback() {
    const { StudySpriteMascot } = await import(`./StudySpriteMascot.js${V}`);
    if (!wrap.isConnected) return;
    wrap.innerHTML = "";
    wrap.appendChild(StudySpriteMascot({ state: "idle", size }));
  }

  if (reducedMotion) {
    mountFallback();
    return wrap;
  }

  (async () => {
    let THREE;
    let renderer;
    try {
      THREE = await loadThree();
      const canvas = document.createElement("canvas");
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(size, size);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      wrap.appendChild(canvas);
    } catch {
      await mountFallback();
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0.26, 4.95);

    // Soft studio lighting matching the top-left glossy highlight
    const hemi = new THREE.HemisphereLight(0xffffff, 0x7ab89a, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(-2.4, 3.4, 3.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4f7e6, 0.85);
    rimLight.position.set(2.8, 1.2, -2.2);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xeefcf5, 0.45);
    fillLight.position.set(0, -2.0, 2.5);
    scene.add(fillLight);

    // Ground contact shadow
    const shadowTex = createShadowTexture(THREE);
    const shadowGeo = new THREE.PlaneGeometry(2.15, 0.85);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -0.76, 0);
    scene.add(shadowMesh);

    // Chubby mochi LatheGeometry silhouette
    const profilePts = [
      new THREE.Vector2(0.0, 0.72),
      new THREE.Vector2(0.28, 0.70),
      new THREE.Vector2(0.58, 0.56),
      new THREE.Vector2(0.84, 0.28),
      new THREE.Vector2(0.98, -0.08),
      new THREE.Vector2(0.93, -0.38),
      new THREE.Vector2(0.70, -0.56),
      new THREE.Vector2(0.34, -0.61),
      new THREE.Vector2(0.0, -0.61),
    ];
    const curve = new THREE.SplineCurve(profilePts);
    const bodyGeo = new THREE.LatheGeometry(curve.getPoints(48), 56);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xbdebd3,
      emissive: 0x0b2217,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      sheen: 0.6,
      sheenColor: new THREE.Color(0xeafaf2),
    });

    const rig = new THREE.Group();
    scene.add(rig);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    rig.add(bodyMesh);

    // Facial features group
    const faceGroup = new THREE.Group();
    rig.add(faceGroup);

    const darkMat = new THREE.MeshPhysicalMaterial({
      color: 0x161a17,
      roughness: 0.18,
      clearcoat: 0.9,
    });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({
      color: 0xe8aba0,
      transparent: true,
      opacity: 0.82,
    });

    function buildEye(x) {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(x, -0.02, 0.91);

      const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), darkMat);
      eyeBall.scale.set(0.078, 0.108, 0.055);
      eyeHolder.add(eyeBall);

      const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), whiteMat);
      catchLight.position.set(-0.024, 0.036, 0.048);
      eyeHolder.add(catchLight);

      return eyeHolder;
    }

    const leftEye = buildEye(-0.27);
    const rightEye = buildEye(0.27);
    faceGroup.add(leftEye, rightEye);

    // Happy ^ ^ squint eyes
    function buildHappyArc(x) {
      const arcCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x - 0.09, -0.04, 0.92),
        new THREE.Vector3(x, 0.06, 0.95),
        new THREE.Vector3(x + 0.09, -0.04, 0.92)
      );
      return new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 16, 0.024, 10, false), darkMat);
    }
    const happyLeft = buildHappyArc(-0.27);
    const happyRight = buildHappyArc(0.27);
    happyLeft.visible = false;
    happyRight.visible = false;
    faceGroup.add(happyLeft, happyRight);

    // Soft blush cheeks
    const cheekGeo = new THREE.SphereGeometry(1, 16, 12);
    const leftCheek = new THREE.Mesh(cheekGeo, blushMat);
    leftCheek.scale.set(0.11, 0.055, 0.035);
    leftCheek.position.set(-0.46, -0.15, 0.85);
    leftCheek.rotation.y = -0.32;

    const rightCheek = new THREE.Mesh(cheekGeo, blushMat);
    rightCheek.scale.set(0.11, 0.055, 0.035);
    rightCheek.position.set(0.46, -0.15, 0.85);
    rightCheek.rotation.y = 0.32;
    faceGroup.add(leftCheek, rightCheek);

    // Smile tube
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.11, -0.11, 0.92),
      new THREE.Vector3(0, -0.21, 0.94),
      new THREE.Vector3(0.11, -0.11, 0.92)
    );
    const smileMesh = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 20, 0.022, 10, false),
      darkMat
    );
    faceGroup.add(smileMesh);

    // Graduation / education mortarboard cap
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0.04, 0.01, 0.02);
    hatGroup.rotation.z = -0.11;
    hatGroup.rotation.x = 0.08;

    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0x202328,
      roughness: 0.45,
      metalness: 0.08,
      clearcoat: 0.25,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd9a84e,
      roughness: 0.35,
      metalness: 0.35,
    });

    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.39, 0.16, 28),
      capMat
    );
    capCrown.position.y = 0.72;
    hatGroup.add(capCrown);

    const capBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.92), capMat);
    capBoard.position.y = 0.82;
    capBoard.rotation.y = Math.PI / 4;
    hatGroup.add(capBoard);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), goldMat);
    capButton.position.y = 0.86;
    hatGroup.add(capButton);

    const tasselCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.86, 0),
      new THREE.Vector3(0.42, 0.85, 0.08),
      new THREE.Vector3(0.47, 0.62, 0.12)
    );
    const tasselCord = new THREE.Mesh(
      new THREE.TubeGeometry(tasselCurve, 14, 0.014, 8, false),
      goldMat
    );
    hatGroup.add(tasselCord);

    const tasselTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.038, 0.11, 12),
      goldMat
    );
    tasselTip.position.set(0.47, 0.56, 0.12);
    hatGroup.add(tasselTip);

    rig.add(hatGroup);

    // Pointer tracking
    let targetLookX = 0;
    let targetLookY = 0;
    const onPointerMove = (e) => {
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      targetLookX = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
      targetLookY = Math.max(-1, Math.min(1, (e.clientY - cy) / 360));
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Choreographed state machine
    let activeMove = null;
    let moveStart = 0;
    let moveDuration = 0.9;
    let moveIdx = Math.floor(Math.random() * MOVES.length);
    let nextMoveAt = performance.now() / 1000 + 1.6;
    let nextBlinkAt = performance.now() / 1000 + 2.4;
    let blinkStart = -1;
    let clickCount = 0;

    function startMove(name) {
      activeMove = name;
      moveStart = performance.now() / 1000;
      moveDuration = name === "happy" ? 1.05 : 0.88;
    }

    wrap.addEventListener("click", () => {
      clickCount += 1;
      startMove(clickCount % 2 === 1 ? "jump" : "happy");
    });

    let rafId = 0;
    const clockStart = performance.now() / 1000;
    let prevNow = clockStart;
    let curY = 0;
    let curSX = 1;
    let curSY = 1;
    let curSZ = 1;

    function smoothstep(edge0, edge1, x) {
      const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return u * u * (3 - 2 * u);
    }

    function animate() {
      if (!wrap.isConnected) {
        cleanup();
        return;
      }
      rafId = requestAnimationFrame(animate);

      const now = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0.001, now - prevNow));
      prevNow = now;
      const t = now - clockStart;

      const currentState = wrap.dataset.state || "idle";

      // Trigger next move frequently across idle/thinking/talking for rich variety
      if (!activeMove && now >= nextMoveAt) {
        const pool =
          currentState === "thinking"
            ? ["peek", "jump", "peek", "wink"]
            : currentState === "talking"
              ? ["happy", "jump", "peek", "happy"]
              : MOVES;
        const move = pool[moveIdx % pool.length];
        moveIdx += 1 + Math.floor(Math.random() * 2);
        startMove(move);
        nextMoveAt =
          currentState === "idle"
            ? now + 0.95 + Math.random() * 0.95
            : now + 0.65 + Math.random() * 0.6;
      }

      // Upbeat, springy baseline cadence adapted to state
      const speed = currentState === "thinking" ? 5.2 : currentState === "talking" ? 5.8 : 4.2;
      const beat = Math.abs(Math.sin(t * speed));
      const sway = Math.sin(t * 2.6);
      let posY = beat * (currentState === "idle" ? 0.065 : 0.09);
      let scaleX = 1 - (beat - 0.4) * 0.055;
      let scaleY = 1 + (beat - 0.4) * 0.07;
      let scaleZ = scaleX;
      let rotY = targetLookX * 0.32 + sway * (currentState === "thinking" ? 0.22 : 0.08);
      let rotX = targetLookY * 0.16;
      let rotZ = sway * 0.06 - targetLookX * 0.07;
      let isHappy = currentState === "talking" && Math.sin(t * 7.5) > 0.2;
      let winkRight = false;

      if (activeMove) {
        const p = Math.min(1, (now - moveStart) / moveDuration);
        // Smooth envelope (0 at start & end) so every move blends seamlessly
        const env = Math.sin(p * Math.PI);

        if (activeMove === "jump") {
          // Continuous squash -> parabolic arc -> soft landing cushion
          const antic = Math.sin(smoothstep(0.0, 0.24, p) * Math.PI);
          const air = Math.sin(smoothstep(0.18, 0.78, p) * Math.PI);
          const land = Math.sin(smoothstep(0.74, 1.0, p) * Math.PI);

          posY += air * 0.38 - (antic * 0.07 + land * 0.05);
          scaleY = 1 + air * 0.11 - antic * 0.14 - land * 0.11;
          scaleX = 1 - air * 0.07 + antic * 0.12 + land * 0.09;
          scaleZ = scaleX;
          rotZ += Math.sin(smoothstep(0.18, 0.78, p) * Math.PI * 2) * 0.08 * env;
        } else if (activeMove === "happy") {
          isHappy = true;
          const hop = Math.abs(Math.sin(p * Math.PI * 2)) * env;
          posY += hop * 0.22;
          scaleY = 1 + hop * 0.09;
          scaleX = 1 - hop * 0.06;
          scaleZ = scaleX;
          rotZ += Math.sin(p * Math.PI * 2) * 0.08 * env;
        } else if (activeMove === "peek") {
          const sway = Math.sin(p * Math.PI * 2) * env;
          rotY += sway * 0.42;
          rotZ -= sway * 0.12;
        } else if (activeMove === "wink") {
          winkRight = p > 0.15 && p < 0.8;
          rotZ += env * 0.12;
        }

        if (p >= 1) {
          activeMove = null;
        }
      }

      // Natural blink
      if (blinkStart < 0 && now >= nextBlinkAt) {
        blinkStart = now;
        nextBlinkAt = now + 2.8 + Math.random() * 2.2;
      }
      let eyeScaleY = 1;
      if (blinkStart >= 0) {
        const bp = (now - blinkStart) / 0.16;
        if (bp >= 1) {
          blinkStart = -1;
        } else {
          eyeScaleY = Math.max(0.08, 1 - Math.sin(bp * Math.PI));
        }
      }

      leftEye.visible = !isHappy;
      rightEye.visible = !isHappy;
      happyLeft.visible = isHappy;
      happyRight.visible = isHappy;
      leftEye.scale.y = eyeScaleY;
      rightEye.scale.y = winkRight ? 0.12 : eyeScaleY;

      // Frame-rate-independent smoothing eliminates all micro-stutters
      const blend = 1 - Math.exp(-18 * dt);
      curY += (posY - curY) * blend;
      curSX += (scaleX - curSX) * blend;
      curSY += (scaleY - curSY) * blend;
      curSZ += (scaleZ - curSZ) * blend;

      rig.position.y = curY;
      rig.scale.set(curSX, curSY, curSZ);
      rig.rotation.x += (rotX - rig.rotation.x) * blend;
      rig.rotation.y += (rotY - rig.rotation.y) * blend;
      rig.rotation.z += (rotZ - rig.rotation.z) * blend;

      // Ground shadow reacts smoothly to curY
      const shadowScale = Math.max(0.65, 1 - curY * 0.75);
      shadowMesh.scale.set(shadowScale, shadowScale, 1);
      shadowMat.opacity = Math.max(0.35, 1 - curY * 0.9);

      renderer.render(scene, camera);
    }

    function cleanup() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      if (renderer) {
        renderer.dispose();
      }
      bodyGeo.dispose();
      bodyMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
    }

    rafId = requestAnimationFrame(animate);
  })();

  return wrap;
}
