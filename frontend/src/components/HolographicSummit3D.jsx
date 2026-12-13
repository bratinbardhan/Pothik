import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { usePreferences } from "../context/PreferencesContext";

const TONE_PALETTES = {
  "pine-gold": {
    wireHex: 0x1b5e3f,
    ridgeHex: 0xc97a1b,
    ringOuterHex: 0xc97a1b,
    ringInnerHex: 0xfbf9f4,
    particleHex: 0xc97a1b,
    coreHex: 0x132625,
    svgPrimary: "#C97A1B",
    svgSecondary: "#1B5E3F",
  },
  amber: {
    wireHex: 0xc97a1b,
    ridgeHex: 0xfbf9f4,
    ringOuterHex: 0xc97a1b,
    ringInnerHex: 0x1b5e3f,
    particleHex: 0xfbf9f4,
    coreHex: 0x132625,
    svgPrimary: "#C97A1B",
    svgSecondary: "#FBF9F4",
  },
  vermilion: {
    wireHex: 0xb83227,
    ridgeHex: 0xc97a1b,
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
      className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#132625] ${className}`}
      role="img"
      aria-label={`Himalayan brass compass and summit crest${statusCode ? ` for status ${statusCode}` : ""}`}
    >
      <svg
        viewBox="0 0 260 220"
        className="h-full w-full max-w-[260px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Outer Azimuth Compass Ring */}
        <circle
          cx="130"
          cy="110"
          r="84"
          stroke={palette.svgPrimary}
          strokeWidth="1.25"
          strokeOpacity="0.65"
          strokeDasharray="4 5"
        />
        <circle
          cx="130"
          cy="110"
          r="66"
          stroke="#FBF9F4"
          strokeWidth="1"
          strokeOpacity="0.32"
        />
        {/* Cardinal Brass Ticks */}
        <path
          d="M130,18 V30 M130,190 V202 M38,110 H50 M210,110 H222"
          stroke={palette.svgPrimary}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Wireframe Himalayan Massif */}
        <path
          d="M42,150 L92,76 L124,116 L156,64 L218,150 Z"
          fill={palette.svgSecondary}
          fillOpacity="0.16"
          stroke="#FBF9F4"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M92,76 L104,150 M156,64 L148,150 M68,114 L188,114 M56,132 L202,132"
          stroke={palette.svgPrimary}
          strokeWidth="0.95"
          strokeOpacity="0.65"
        />
        {/* Rising Himalayan Sun Dot */}
        <circle cx="176" cy="54" r="5" fill={palette.svgPrimary} />
        <line
          x1="34"
          y1="158"
          x2="226"
          y2="158"
          stroke={palette.svgPrimary}
          strokeWidth="1.2"
          strokeOpacity="0.8"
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
  const { reduceMotion, highContrast } = usePreferences();
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const useFallback = reduceMotion || highContrast || webglFailed;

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

    const initW = Math.max(180, container.clientWidth || 260);
    const initH = Math.max(160, container.clientHeight || 220);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.setClearColor(0x132625, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 100);
    camera.position.set(0, 2.35, 5.4);
    camera.lookAt(0, 0.25, 0);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const geometriesToDispose = [];
    const materialsToDispose = [];

    // 1. Procedural Twin-Peak Himalayan Massif (Solid Core + Glowing Wireframe)
    const planeGeo = new THREE.PlaneGeometry(4.4, 3.6, 22, 18);
    planeGeo.rotateX(-Math.PI / 2);
    const posAttr = planeGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      // Twin-peak Kanchenjunga silhouette + subtle foothill undulation
      const peakA = 1.48 * Math.exp(-((x + 0.65) ** 2 * 1.15 + (z + 0.1) ** 2 * 1.35));
      const peakB = 1.18 * Math.exp(-((x - 0.85) ** 2 * 1.35 + (z - 0.18) ** 2 * 1.4));
      const ridge = 0.34 * Math.exp(-((z * 0.9) ** 2) - (x * 0.38) ** 2);
      const ripple = 0.08 * Math.sin(x * 3.1) * Math.cos(z * 2.7);
      const edgeFade = Math.max(0, 1 - (x * x) / 5.4 - (z * z) / 3.8);
      const y = (peakA + peakB + ridge + ripple) * edgeFade - 0.42;
      posAttr.setY(i, y);
    }
    planeGeo.computeVertexNormals();
    geometriesToDispose.push(planeGeo);

    const coreMat = new THREE.MeshBasicMaterial({
      color: palette.coreHex,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    materialsToDispose.push(coreMat);
    const coreMesh = new THREE.Mesh(planeGeo, coreMat);
    rootGroup.add(coreMesh);

    const wireGeo = new THREE.WireframeGeometry(planeGeo);
    geometriesToDispose.push(wireGeo);
    const wireMat = new THREE.LineBasicMaterial({
      color: palette.wireHex,
      transparent: true,
      opacity: 0.78,
    });
    materialsToDispose.push(wireMat);
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    rootGroup.add(wireMesh);

    // Highlight summit crest ridge line
    const crestPts = [];
    for (let s = 0; s <= 28; s += 1) {
      const t = s / 28;
      const x = -1.7 + t * 3.4;
      const z = -0.05 + Math.sin(t * Math.PI) * 0.12;
      const peakA = 1.48 * Math.exp(-((x + 0.65) ** 2 * 1.15 + (z + 0.1) ** 2 * 1.35));
      const peakB = 1.18 * Math.exp(-((x - 0.85) ** 2 * 1.35 + (z - 0.18) ** 2 * 1.4));
      const ridge = 0.34 * Math.exp(-((z * 0.9) ** 2) - (x * 0.38) ** 2);
      const edgeFade = Math.max(0, 1 - (x * x) / 5.4 - (z * z) / 3.8);
      const y = (peakA + peakB + ridge) * edgeFade - 0.39;
      crestPts.push(new THREE.Vector3(x, y, z));
    }
    const crestGeo = new THREE.BufferGeometry().setFromPoints(crestPts);
    geometriesToDispose.push(crestGeo);
    const crestMat = new THREE.LineBasicMaterial({
      color: palette.ridgeHex,
      transparent: true,
      opacity: 0.92,
    });
    materialsToDispose.push(crestMat);
    const crestLine = new THREE.Line(crestGeo, crestMat);
    rootGroup.add(crestLine);

    // 2. Counter-Rotating Brass-Gold Azimuth Compass Rings
    const outerRingGroup = new THREE.Group();
    outerRingGroup.position.y = -0.35;
    rootGroup.add(outerRingGroup);

    const outerTorusGeo = new THREE.TorusGeometry(2.15, 0.014, 10, 72);
    outerTorusGeo.rotateX(Math.PI / 2);
    geometriesToDispose.push(outerTorusGeo);
    const outerTorusMat = new THREE.MeshBasicMaterial({
      color: palette.ringOuterHex,
      transparent: true,
      opacity: 0.72,
    });
    materialsToDispose.push(outerTorusMat);
    outerRingGroup.add(new THREE.Mesh(outerTorusGeo, outerTorusMat));

    // Cardinal azimuth ticks on outer compass ring
    const tickCoords = [];
    for (let k = 0; k < 24; k += 1) {
      const ang = (k / 24) * Math.PI * 2;
      const isCardinal = k % 6 === 0;
      const r0 = isCardinal ? 1.94 : 2.04;
      const r1 = 2.22;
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
      opacity: 0.65,
    });
    materialsToDispose.push(tickMat);
    outerRingGroup.add(new THREE.LineSegments(tickGeo, tickMat));

    const innerRingGroup = new THREE.Group();
    innerRingGroup.position.y = 0.65;
    innerRingGroup.rotation.x = 0.24;
    innerRingGroup.rotation.z = -0.14;
    rootGroup.add(innerRingGroup);

    const innerTorusGeo = new THREE.TorusGeometry(1.58, 0.01, 8, 64);
    innerTorusGeo.rotateX(Math.PI / 2);
    geometriesToDispose.push(innerTorusGeo);
    const innerTorusMat = new THREE.MeshBasicMaterial({
      color: palette.ringInnerHex,
      transparent: true,
      opacity: 0.42,
    });
    materialsToDispose.push(innerTorusMat);
    innerRingGroup.add(new THREE.Mesh(innerTorusGeo, innerTorusMat));

    // 3. Restrained Floating Himalayan Mist / Elevation Dust Particles (<= 110 points)
    const particleCount = 108;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 0.65 + ((i * 73) % 100) / 55;
      const angle = (i / particleCount) * Math.PI * 2 * 3.1;
      pPositions[i * 3] = Math.cos(angle) * radius;
      pPositions[i * 3 + 1] = -0.25 + ((i * 37) % 100) / 52;
      pPositions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    geometriesToDispose.push(pGeo);

    const pMat = new THREE.PointsMaterial({
      color: palette.particleHex,
      size: 0.042,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    materialsToDispose.push(pMat);
    const particles = new THREE.Points(pGeo, pMat);
    rootGroup.add(particles);

    // Subtle pointer parallax
    let targetRotX = 0.08;
    let targetRotY = 0;

    function handlePointerMove(e) {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = nx * 0.28;
      targetRotX = 0.08 + ny * 0.14;
    }

    function handlePointerLeave() {
      targetRotX = 0.08;
      targetRotY = 0;
    }

    container.addEventListener("pointermove", handlePointerMove, { passive: true });
    container.addEventListener("pointerleave", handlePointerLeave, { passive: true });

    // WebGL context-loss recovery -> switch cleanly to 2D fallback
    const canvas = renderer.domElement;
    function handleContextLost(e) {
      e.preventDefault();
      setWebglFailed(true);
    }
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    // ResizeObserver keeps projection crisp
    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        const w = Math.max(160, container.clientWidth || initW);
        const h = Math.max(140, container.clientHeight || initH);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(container);
    }

    // Pause animation loop cleanly when browser tab is hidden
    let rafId = 0;
    let running = !document.hidden;
    const clock = new THREE.Clock();

    function renderFrame() {
      if (!running) return;
      rafId = window.requestAnimationFrame(renderFrame);
      const t = clock.getElapsedTime();

      rootGroup.rotation.y += (targetRotY + Math.sin(t * 0.28) * 0.18 - rootGroup.rotation.y) * 0.04;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.04;
      outerRingGroup.rotation.y = t * 0.18;
      innerRingGroup.rotation.y = -t * 0.24;
      particles.rotation.y = t * 0.07;
      particles.position.y = Math.sin(t * 0.65) * 0.05;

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
      className={`relative h-full w-full overflow-hidden rounded-2xl bg-[#132625] ${className}`}
      role="img"
      aria-label={`Interactive 3D Himalayan holographic summit and azimuth compass${statusCode ? ` for status ${statusCode}` : ""}`}
    />
  );
}
