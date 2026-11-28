/* Holographic Bioluminescent 3D Butterfly Mascot (vendored Three.js)
 * Concentric cyan/violet/white wing-contour ribbons, glowing antennae,
 * soft volumetric halo, and spherical micro-particle aura.
 */

const V = new URL(import.meta.url).search;

let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = import(`../vendor/three.module.min.js${V}`);
  }
  return threePromise;
}

function createGlowTexture(THREE, innerHex = "rgba(255,255,255,1)", midHex = "rgba(180,220,255,0.45)") {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.65, "rgba(120,160,255,0.08)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createBeamTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "rgba(255,245,255,0.32)");
  grad.addColorStop(0.45, "rgba(170,210,255,0.10)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function isDarkTheme() {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "dark") return true;
  if (explicit === "light") return false;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * Sample a point on the upper forewing contour (u in [0, 1], scale s in (0, 1]).
 * Every contour starts & ends cleanly at the glowing thorax so concentric
 * wireframe ribbons fan outward identically to the holographic reference.
 */
function sampleForewing(u, s, side) {
  const phi = u * Math.PI;
  const sinP = Math.sin(phi);
  const sin2P = Math.sin(phi * 2);
  const x = side * (0.03 + s * (1.16 * sinP + 0.26 * sin2P));
  const y =
    0.04 +
    s * (1.02 * sinP * Math.cos(phi * 0.65 - 0.35) + 0.38 * sinP - 0.14 * (1 - Math.cos(phi)));
  const z = Math.sin(phi * 2) * 0.07 * s - Math.pow(s, 1.7) * 0.14;
  return [x, y, z];
}

/**
 * Sample a point on the lower swallowtail-style hindwing contour.
 */
function sampleHindwing(u, s, side) {
  const phi = u * Math.PI;
  const sinP = Math.sin(phi);
  const sin2P = Math.sin(phi * 2);
  const x = side * (0.02 + s * (0.74 * sinP + 0.16 * sin2P));
  const y =
    -0.06 -
    s * (0.32 * (1 - Math.cos(phi)) + 0.74 * sinP * (0.35 + 0.65 * Math.sin(phi * 0.72)));
  const z = -0.05 + Math.sin(phi) * 0.05 * s;
  return [x, y, z];
}

function getWingColor(THREE, s, dark) {
  // Inner warm white -> vivid violet/magenta -> electric cyan-aqua outer ridges
  const cWhite = new THREE.Color(dark ? 0xfff4f8 : 0x5c3a8a);
  const cViolet = new THREE.Color(dark ? 0xd966ff : 0x7c3aed);
  const cCyan = new THREE.Color(dark ? 0x45dcff : 0x0284c7);

  if (s < 0.36) {
    return cWhite.clone().lerp(cViolet, s / 0.36);
  }
  if (s < 0.72) {
    return cViolet.clone().lerp(cCyan, (s - 0.36) / 0.36);
  }
  const outerFade = dark ? 1.0 - ((s - 0.72) / 0.28) * 0.32 : 1.0;
  return cCyan.clone().multiplyScalar(outerFade);
}

const IDLE_MOVES = ["flutter", "glide", "peek", "flutter"];

export function StudySpriteMascot3D({ state = "idle", size = 220 } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "ss-mascot-3d-wrap";
  wrap.dataset.state = state;
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.setAttribute("role", "img");
  wrap.setAttribute("aria-label", "StudySprite 3D holographic butterfly mascot");

  const reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function mountFallback() {
    const { StudySpriteMascot } = await import(`./StudySpriteMascot.js${V}`);
    if (!wrap.isConnected) return;
    wrap.innerHTML = "";
    wrap.appendChild(StudySpriteMascot({ state, size }));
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
      wrap.appendChild(canvas);
    } catch {
      await mountFallback();
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30);
    camera.position.set(0, 0.05, 4.35);

    const glowTex = createGlowTexture(THREE, "rgba(255,255,255,1)", "rgba(180,220,255,0.5)");
    const softVioletGlow = createGlowTexture(THREE, "rgba(240,170,255,0.95)", "rgba(130,190,255,0.38)");
    const beamTex = createBeamTexture(THREE);

    const rig = new THREE.Group();
    scene.add(rig);

    const dark = isDarkTheme();
    const blendMode = dark ? THREE.AdditiveBlending : THREE.NormalBlending;

    // Overhead soft volumetric beam (visible in dark mode for studio stage aura)
    const beamGeo = new THREE.CylinderGeometry(0.16, 1.35, 3.0, 32, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      opacity: dark ? 0.24 : 0.04,
      blending: blendMode,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(0, 0.65, -0.35);
    scene.add(beamMesh);

    const disposables = [glowTex, softVioletGlow, beamTex, beamGeo, beamMat];

    function buildWingGroup(side) {
      const wingGroup = new THREE.Group();

      // 1. Concentric glowing contour ribbons (forewing + hindwing)
      const ringCount = 24;
      const segs = 68;
      for (let r = 1; r <= ringCount; r++) {
        const s = r / ringCount;
        const col = getWingColor(THREE, s, dark);
        const opacity = dark ? 0.16 + Math.sin(s * Math.PI) * 0.42 : 0.26 + Math.sin(s * Math.PI) * 0.35;

        // Forewing contour loop
        const forePts = [];
        for (let i = 0; i <= segs; i++) {
          const [x, y, z] = sampleForewing(i / segs, s, side);
          forePts.push(new THREE.Vector3(x, y, z));
        }
        const foreGeo = new THREE.BufferGeometry().setFromPoints(forePts);
        const lineMat = new THREE.LineBasicMaterial({
          color: col,
          transparent: true,
          opacity,
          blending: blendMode,
          depthWrite: false,
        });
        wingGroup.add(new THREE.Line(foreGeo, lineMat));
        disposables.push(foreGeo, lineMat);

        // Hindwing contour loop (fewer nested loops keeps silhouette crisp)
        if (r % 2 === 0 || r > 14) {
          const hindPts = [];
          for (let i = 0; i <= 52; i++) {
            const [x, y, z] = sampleHindwing(i / 52, s, side);
            hindPts.push(new THREE.Vector3(x, y, z));
          }
          const hindGeo = new THREE.BufferGeometry().setFromPoints(hindPts);
          const hindMat = new THREE.LineBasicMaterial({
            color: col,
            transparent: true,
            opacity: opacity * 0.9,
            blending: blendMode,
            depthWrite: false,
          });
          wingGroup.add(new THREE.Line(hindGeo, hindMat));
          disposables.push(hindGeo, hindMat);
        }
      }

      // 2. Dense bioluminescent particle cloud filling the wing planes
      const pCount = size >= 120 ? 1800 : 750;
      const positions = new Float32Array(pCount * 3);
      const colors = new Float32Array(pCount * 3);

      for (let i = 0; i < pCount; i++) {
        const isHind = i % 3 === 0;
        const u = Math.random();
        // Bias particle density toward inner glow and outer crisp ridges
        const raw = Math.random();
        const s = raw < 0.5 ? Math.pow(raw * 2, 0.75) * 0.7 : 0.7 + (raw - 0.5) * 0.6;
        const [bx, by, bz] = isHind
          ? sampleHindwing(u, s, side)
          : sampleForewing(u, s, side);

        positions[i * 3] = bx + (Math.random() - 0.5) * 0.025;
        positions[i * 3 + 1] = by + (Math.random() - 0.5) * 0.025;
        positions[i * 3 + 2] = bz + (Math.random() - 0.5) * 0.03;

        const c = getWingColor(THREE, s, dark);
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      pGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const pMat = new THREE.PointsMaterial({
        size: size >= 120 ? 0.048 : 0.095,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: dark ? 0.78 : 0.72,
        blending: blendMode,
        depthWrite: false,
      });
      wingGroup.add(new THREE.Points(pGeo, pMat));
      disposables.push(pGeo, pMat);

      return wingGroup;
    }

    const leftWing = buildWingGroup(-1);
    const rightWing = buildWingGroup(1);
    rig.add(leftWing, rightWing);

    // 3. Glowing Thorax & Abdomen Core + Halo
    const bodyGroup = new THREE.Group();
    rig.add(bodyGroup);

    const coreGeo = new THREE.SphereGeometry(0.085, 20, 16);
    coreGeo.scale(0.85, 4.4, 0.85);
    const coreMat = new THREE.MeshBasicMaterial({
      color: dark ? 0xffffff : 0x5b21b6,
      transparent: true,
      opacity: 0.96,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, -0.05, 0.02);
    bodyGroup.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    const coreHaloMat = new THREE.SpriteMaterial({
      map: softVioletGlow,
      color: dark ? 0xffebff : 0x8b5cf6,
      transparent: true,
      opacity: dark ? 0.88 : 0.45,
      blending: blendMode,
      depthWrite: false,
    });
    const coreHalo = new THREE.Sprite(coreHaloMat);
    coreHalo.scale.set(0.62, 1.35, 1);
    coreHalo.position.set(0, -0.02, 0.02);
    bodyGroup.add(coreHalo);
    disposables.push(coreHaloMat);

    // 4. Twin Luminous Antennae with Glowing Orb Tips
    for (const side of [-1, 1]) {
      const antCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0.16, 0.03),
        new THREE.Vector3(side * 0.14, 0.45, 0.12),
        new THREE.Vector3(side * 0.34, 0.76, 0.2)
      );
      const antGeo = new THREE.TubeGeometry(antCurve, 20, 0.018, 8, false);
      const antMat = new THREE.MeshBasicMaterial({
        color: dark ? 0xffffff : 0x4c1d95,
        transparent: true,
        opacity: 0.95,
      });
      bodyGroup.add(new THREE.Mesh(antGeo, antMat));
      disposables.push(antGeo, antMat);

      const tipGeo = new THREE.SphereGeometry(0.038, 12, 10);
      const tipMesh = new THREE.Mesh(tipGeo, antMat);
      tipMesh.position.set(side * 0.34, 0.76, 0.2);
      bodyGroup.add(tipMesh);
      disposables.push(tipGeo);

      const tipHaloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: dark ? 0xffffff : 0x38bdf8,
        transparent: true,
        opacity: dark ? 0.95 : 0.55,
        blending: blendMode,
        depthWrite: false,
      });
      const tipHalo = new THREE.Sprite(tipHaloMat);
      tipHalo.scale.set(0.32, 0.32, 1);
      tipHalo.position.set(side * 0.34, 0.76, 0.2);
      bodyGroup.add(tipHalo);
      disposables.push(tipHaloMat);
    }

    // 5. Spherical Ambient Micro-Particle Aura around the butterfly
    const auraCount = size >= 120 ? 520 : 120;
    const auraPos = new Float32Array(auraCount * 3);
    const auraCol = new Float32Array(auraCount * 3);
    for (let i = 0; i < auraCount; i++) {
      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const rad = 1.25 + Math.random() * 0.52;
      auraPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      auraPos[i * 3 + 1] = rad * Math.cos(phi) * 0.92;
      auraPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);

      const c = new THREE.Color(
        dark ? (i % 2 === 0 ? 0x9deeff : 0xdcb4ff) : i % 2 === 0 ? 0x0284c7 : 0x7c3aed
      );
      auraCol[i * 3] = c.r;
      auraCol[i * 3 + 1] = c.g;
      auraCol[i * 3 + 2] = c.b;
    }
    const auraGeo = new THREE.BufferGeometry();
    auraGeo.setAttribute("position", new THREE.BufferAttribute(auraPos, 3));
    auraGeo.setAttribute("color", new THREE.BufferAttribute(auraCol, 3));
    const auraMat = new THREE.PointsMaterial({
      size: size >= 120 ? 0.036 : 0.06,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: dark ? 0.48 : 0.32,
      blending: blendMode,
      depthWrite: false,
    });
    const auraPoints = new THREE.Points(auraGeo, auraMat);
    scene.add(auraPoints);
    disposables.push(auraGeo, auraMat);

    // Subtle cursor tracking
    let targetLookX = 0;
    let targetLookY = 0;
    const onPointerMove = (e) => {
      const rect = wrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      targetLookX = Math.max(-1, Math.min(1, (e.clientX - cx) / 400));
      targetLookY = Math.max(-1, Math.min(1, (e.clientY - cy) / 400));
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let activeMove = null;
    let moveStart = 0;
    let moveDuration = 1.1;
    let moveIdx = 0;
    let nextMoveAt = performance.now() / 1000 + 1.4;
    let burstPulse = 0;

    function startMove(name) {
      activeMove = name;
      moveStart = performance.now() / 1000;
      moveDuration = name === "flutter" ? 0.95 : 1.15;
    }

    wrap.addEventListener("click", () => {
      burstPulse = 1;
      startMove("flutter");
    });

    let rafId = 0;
    const clockStart = performance.now() / 1000;
    let prevNow = clockStart;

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

      if (!activeMove && now >= nextMoveAt) {
        const move = IDLE_MOVES[moveIdx % IDLE_MOVES.length];
        moveIdx += 1;
        startMove(move);
        nextMoveAt =
          currentState === "idle"
            ? now + 1.5 + Math.random() * 1.4
            : now + 0.7 + Math.random() * 0.6;
      }

      // Energetic 3D wing-flap + hover
      let flapFreq = currentState === "thinking" ? 7.8 : currentState === "talking" ? 8.8 : 4.8;
      let flapAmp = currentState === "thinking" ? 0.56 : currentState === "talking" ? 0.62 : 0.44;
      let posY = Math.sin(t * 2.8) * 0.07;
      let rotX = 0.22 + targetLookY * 0.16;
      let rotY = targetLookX * 0.34 + Math.sin(t * 1.1) * 0.12;
      let rotZ = -targetLookX * 0.08 + Math.sin(t * 1.4) * 0.04;

      if (activeMove) {
        const p = Math.min(1, (now - moveStart) / moveDuration);
        const env = Math.sin(p * Math.PI);
        if (activeMove === "flutter") {
          flapFreq += 5.5 * env;
          flapAmp += 0.25 * env;
          posY += env * 0.16;
        } else if (activeMove === "glide") {
          flapAmp *= 1 - 0.55 * env;
          posY += Math.sin(p * Math.PI * 2) * 0.12;
          rotZ += Math.sin(p * Math.PI * 2) * 0.16 * env;
        } else if (activeMove === "peek") {
          rotY += Math.sin(p * Math.PI * 2) * 0.38 * env;
        }
        if (p >= 1) activeMove = null;
      }

      const flap = Math.sin(t * flapFreq) * flapAmp;
      // Fold wings gently back & forward in 3D space
      leftWing.rotation.y = 0.26 + flap;
      rightWing.rotation.y = -0.26 - flap;
      leftWing.rotation.z = flap * 0.14;
      rightWing.rotation.z = -flap * 0.14;

      const blend = 1 - Math.exp(-12 * dt);
      rig.position.y += (posY - rig.position.y) * blend;
      rig.rotation.x += (rotX - rig.rotation.x) * blend;
      rig.rotation.y += (rotY - rig.rotation.y) * blend;
      rig.rotation.z += (rotZ - rig.rotation.z) * blend;

      // Aura rotation & click shimmer
      burstPulse = Math.max(0, burstPulse - dt * 1.8);
      auraPoints.rotation.y = t * 0.18;
      auraPoints.rotation.x = Math.sin(t * 0.25) * 0.12;
      const auraScale = 1 + burstPulse * 0.14;
      auraPoints.scale.set(auraScale, auraScale, auraScale);
      coreHalo.scale.set(0.62 + burstPulse * 0.28, 1.35 + burstPulse * 0.35, 1);

      renderer.render(scene, camera);
    }

    function cleanup() {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      if (renderer) renderer.dispose();
      for (const item of disposables) {
        if (item && typeof item.dispose === "function") item.dispose();
      }
    }

    rafId = requestAnimationFrame(animate);
  })();

  return wrap;
}
