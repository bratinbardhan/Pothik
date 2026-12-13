import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { usePreferences } from "../context/PreferencesContext";

const TONE_PALETTES = {
  "pine-gold": {
    wireHex: 0xfbf9f4,
    wireOpacity: 0.22,
    ridgeHex: 0xc97a1b,
    ringOuterHex: 0xc97a1b,
    ringInnerHex: 0xfbf9f4,
    particleHex: 0xc97a1b,
    coreHex: 0x132625,
    svgPrimary: "#C97A1B",
    svgSecondary: "#1B5E3F",
  },
  amber: {
    wireHex: 0xfbf9f4,
    wireOpacity: 0.2,
    ridgeHex: 0xc97a1b,
    ringOuterHex: 0xc97a1b,
    ringInnerHex: 0xfbf9f4,
    particleHex: 0xfbf9f4,
    coreHex: 0x132625,
    svgPrimary: "#C97A1B",
    svgSecondary: "#C97A1B",
  },
  vermilion: {
    wireHex: 0xfbf9f4,
    wireOpacity: 0.2,
    ridgeHex: 0xb83227,
    ringOuterHex: 0xb83227,
    ringInnerHex: 0xc97a1b,
    particleHex: 0xb83227,
    coreHex: 0x132625,
    svgPrimary: "#B83227",
    svgSecondary: "#C97A1B",
  },
};

export function HolographicCompassFallback({
  tone = "pine-gold",
  statusCode = "",
  className = "",
}) {
  const palette = TONE_PALETTES[tone] || TONE_PALETTES["pine-gold"];

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center ${className}`}
      role="img"
      aria-label={`Himalayan brass compass and summit crest${statusCode ? ` for status ${statusCode}` : ""}`}
    >
      <svg
        viewBox="0 0 320 260"
        className="h-full w-full max-w-[320px]"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="160"
          cy="130"
          r="98"
          stroke={palette.svgPrimary}
          strokeWidth="1.15"
          strokeOpacity="0.55"
          strokeDasharray="4 6"
        />
        <circle
          cx="160"
          cy="130"
          r="76"
          stroke="#FBF9F4"
          strokeWidth="0.9"
          strokeOpacity="0.22"
        />
        <path
          d="M160,22 V36 M160,224 V238 M52,130 H66 M254,130 H268"
          stroke={palette.svgPrimary}
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M64,174 L120,94 L154,136 L190,82 L256,174 Z"
          fill={palette.svgSecondary}
          fillOpacity="0.14"
          stroke="#FBF9F4"
          strokeOpacity="0.72"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M120,94 L134,174 M190,82 L180,174 M90,136 L228,136"
          stroke={palette.svgPrimary}
          strokeWidth="0.9"
          strokeOpacity="0.55"
        />
        <circle cx="212" cy="70" r="5" fill={palette.svgPrimary} />
        <line
          x1="54"
          y1="182"
          x2="266"
          y2="182"
          stroke={palette.svgPrimary}
          strokeWidth="1.1"
          strokeOpacity="0.65"
        />
      </svg>
    </div>
  );
}

export default function HolographicSummit3D({
  tone = "pine-gold",
  statusCode = "",
  className = "",
}) {
  const { reduceMotion, highContrast } = usePreferences() || {};
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const useFallback = Boolean(reduceMotion) || Boolean(highContrast) || webglFailed;

  useEffect(() => {
    if (useFallback) return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    const palette = TONE_PALETTES[tone] || TONE_PALETTES["pine-gold"];
    container.replaceChildren();

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const initW = Math.max(220, container.clientWidth || 360);
    const initH = Math.max(200, container.clientHeight || 300);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.setClearColor(0x132625, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 100);
    camera.position.set(0, 2.75, 7.2);
    camera.lookAt(0, 0.15, 0);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const geometriesToDispose = [];
    const materialsToDispose = [];

    // 1. Procedural Twin-Peak Himalayan Massif (Soft Core + Fine Warm-Ivory Contours)
    const planeGeo = new THREE.PlaneGeometry(4.2, 3.4, 20, 16);
    planeGeo.rotateX(-Math.PI / 2);
    const posAttr = planeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const peakA = 1.42 * Math.exp(-((x + 0.62) ** 2 * 1.15 + (z + 0.08) ** 2 * 1.35));
      const peakB = 1.12 * Math.exp(-((x - 0.82) ** 2 * 1.35 + (z - 0.16) ** 2 * 1.4));
      const ridge = 0.3 * Math.exp(-((z * 0.9) ** 2) - (x * 0.4) ** 2);
      const edgeFade = Math.max(0, 1 - (x * x) / 4.8 - (z * z) / 3.4);
      const y = (peakA + peakB + ridge) * edgeFade - 0.44;
      posAttr.setY(i, y);
    }
    planeGeo.computeVertexNormals();
    geometriesToDispose.push(planeGeo);

    const coreMat = new THREE.MeshBasicMaterial({
      color: palette.coreHex,
      transparent: true,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    materialsToDispose.push(coreMat);
    rootGroup.add(new THREE.Mesh(planeGeo, coreMat));

    const wireGeo = new THREE.WireframeGeometry(planeGeo);
    geometriesToDispose.push(wireGeo);
    const wireMat = new THREE.LineBasicMaterial({
      color: palette.wireHex,
      transparent: true,
      opacity: palette.wireOpacity,
    });
    materialsToDispose.push(wireMat);
    rootGroup.add(new THREE.LineSegments(wireGeo, wireMat));

    // Crisp illuminated summit ridge line
    const crestPts = [];
    for (let s = 0; s <= 32; s += 1) {
      const t = s / 32;
      const x = -1.65 + t * 3.3;
      const z = -0.04 + Math.sin(t * Math.PI) * 0.1;
      const peakA = 1.42 * Math.exp(-((x + 0.62) ** 2 * 1.15 + (z + 0.08) ** 2 * 1.35));
      const peakB = 1.12 * Math.exp(-((x - 0.82) ** 2 * 1.35 + (z - 0.16) ** 2 * 1.4));
      const ridge = 0.3 * Math.exp(-((z * 0.9) ** 2) - (x * 0.4) ** 2);
      const edgeFade = Math.max(0, 1 - (x * x) / 4.8 - (z * z) / 3.4);
      const y = (peakA + peakB + ridge) * edgeFade - 0.41;
      crestPts.push(new THREE.Vector3(x, y, z));
    }
    const crestGeo = new THREE.BufferGeometry().setFromPoints(crestPts);
    geometriesToDispose.push(crestGeo);
    const crestMat = new THREE.LineBasicMaterial({
      color: palette.ridgeHex,
      transparent: true,
      opacity: 0.95,
    });
    materialsToDispose.push(crestMat);
    rootGroup.add(new THREE.Line(crestGeo, crestMat));

    // 2. Counter-Rotating Brass Azimuth Compass Rings
    const outerRingGroup = new THREE.Group();
    outerRingGroup.position.y = -0.4;
    rootGroup.add(outerRingGroup);

    const outerTorusGeo = new THREE.TorusGeometry(2.25, 0.012, 10, 80);
    outerTorusGeo.rotateX(Math.PI / 2);
    geometriesToDispose.push(outerTorusGeo);
    const outerTorusMat = new THREE.MeshBasicMaterial({
      color: palette.ringOuterHex,
      transparent: true,
      opacity: 0.68,
    });
    materialsToDispose.push(outerTorusMat);
    outerRingGroup.add(new THREE.Mesh(outerTorusGeo, outerTorusMat));

    const tickCoords = [];
    for (let k = 0; k < 24; k += 1) {
      const ang = (k / 24) * Math.PI * 2;
      const isCardinal = k % 6 === 0;
      const r0 = isCardinal ? 2.04 : 2.15;
      const r1 = 2.32;
      tickCoords.push(
        Math.cos(ang) * r0, 0, Math.sin(ang) * r0,
        Math.cos(ang) * r1, 0, Math.sin(ang) * r1
      );
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickCoords, 3));
    geometriesToDispose.push(tickGeo);
    const tickMat = new THREE.LineBasicMaterial({
      color: palette.ringOuterHex,
      transparent: true,
      opacity: 0.55,
    });
    materialsToDispose.push(tickMat);
    outerRingGroup.add(new THREE.LineSegments(tickGeo, tickMat));

    const innerRingGroup = new THREE.Group();
    innerRingGroup.position.y = 0.62;
    innerRingGroup.rotation.x = 0.2;
    innerRingGroup.rotation.z = -0.12;
    rootGroup.add(innerRingGroup);

    const innerTorusGeo = new THREE.TorusGeometry(1.52, 0.008, 8, 64);
    innerTorusGeo.rotateX(Math.PI / 2);
    geometriesToDispose.push(innerTorusGeo);
    const innerTorusMat = new THREE.MeshBasicMaterial({
      color: palette.ringInnerHex,
      transparent: true,
      opacity: 0.34,
    });
    materialsToDispose.push(innerTorusMat);
    innerRingGroup.add(new THREE.Mesh(innerTorusGeo, innerTorusMat));

    // 3. Subtle Floating Mist Particles (<= 84 vertices)
    const particleCount = 84;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 0.8 + ((i * 73) % 100) / 52;
      const angle = (i / particleCount) * Math.PI * 2 * 3.1;
      pPositions[i * 3] = Math.cos(angle) * radius;
      pPositions[i * 3 + 1] = -0.25 + ((i * 37) % 100) / 55;
      pPositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    geometriesToDispose.push(pGeo);

    const pMat = new THREE.PointsMaterial({
      color: palette.particleHex,
      size: 0.036,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    materialsToDispose.push(pMat);
    const particles = new THREE.Points(pGeo, pMat);
    rootGroup.add(particles);

    // Subtle pointer parallax
    let targetRotX = 0.06;
    let targetRotY = 0;

    function handlePointerMove(e) {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = nx * 0.24;
      targetRotX = 0.06 + ny * 0.12;
    }

    function handlePointerLeave() {
      targetRotX = 0.06;
      targetRotY = 0;
    }

    container.addEventListener("pointermove", handlePointerMove, { passive: true });
    container.addEventListener("pointerleave", handlePointerLeave, { passive: true });

    const canvas = renderer.domElement;
    function handleContextLost(e) {
      e.preventDefault();
      setWebglFailed(true);
    }
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        const w = Math.max(180, container.clientWidth || initW);
        const h = Math.max(160, container.clientHeight || initH);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(container);
    }

    let rafId = 0;
    let running = !document.hidden;
    const clock = new THREE.Clock();

    function renderFrame() {
      if (!running) return;
      rafId = window.requestAnimationFrame(renderFrame);
      const t = clock.getElapsedTime();

      rootGroup.rotation.y += (targetRotY + Math.sin(t * 0.24) * 0.16 - rootGroup.rotation.y) * 0.04;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.04;
      outerRingGroup.rotation.y = t * 0.14;
      innerRingGroup.rotation.y = -t * 0.2;
      particles.rotation.y = t * 0.05;
      particles.position.y = Math.sin(t * 0.6) * 0.04;

      renderer.render(scene, camera);
    }

    function handleVisibility() {
      if (document.hidden) {
        running = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!running) {
        running = true;
        clock.getDelta();
        renderFrame();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    if (running) {
      renderFrame();
    } else {
      renderer.render(scene, camera);
    }

    return () => {
      running = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      if (resizeObserver) resizeObserver.disconnect();

      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [tone, useFallback]);

  if (useFallback) {
    return (
      <HolographicCompassFallback
        tone={tone}
        statusCode={statusCode}
        className={className}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative h-full w-full ${className}`}
      role="img"
      aria-label={`Interactive 3D Himalayan summit and azimuth compass${statusCode ? ` for status ${statusCode}` : ""}`}
    />
  );
}
