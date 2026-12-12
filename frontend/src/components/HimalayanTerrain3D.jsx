import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Mountain, Compass } from "lucide-react";
import { usePreferences } from "../context/PreferencesContext";

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getElevationHeight(x, y, peakScale) {
  const mainMassif =
    Math.exp(-((x - 0.6) * (x - 0.6) * 0.14 + (y + 0.5) * (y + 0.5) * 0.24)) *
    2.55 *
    peakScale;
  const westPeak =
    Math.exp(-((x + 3.1) * (x + 3.1) * 0.18 + (y + 0.8) * (y + 0.8) * 0.28)) *
    1.85 *
    peakScale;
  const eastRidge =
    Math.exp(-((x - 3.6) * (x - 3.6) * 0.16 + (y + 0.3) * (y + 0.3) * 0.26)) *
    1.65 *
    peakScale;
  const foothillWaves =
    Math.sin(x * 0.72 + y * 0.45) * 0.24 +
    Math.cos(x * 1.35 - y * 0.9) * 0.14 +
    Math.sin(x * 2.2 + y * 1.9) * 0.06;
  const frontFade = clamp((2.9 - y) / 5.4, 0.12, 1.0);
  return Math.max(
    0.05,
    (mainMassif + westPeak + eastRidge + foothillWaves + 0.35) * frontFade
  );
}

function StaticTopoFallback({ destination, elevationM, distanceKm, region }) {
  return (
    <div
      className="relative flex h-52 w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#162A2C]/15 bg-[#162A2C] p-5 text-[#FAF8F3] sm:h-60"
      aria-label={`Topographic elevation profile for ${destination}`}
    >
      <svg
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        aria-hidden="true"
      >
        <path
          d="M0,185 L120,122 L245,154 L405,64 L545,134 L675,88 L800,148 L800,220 L0,220 Z"
          fill="#1F5E3B"
          fillOpacity="0.48"
        />
        <path
          d="M0,198 L150,142 L290,168 L440,92 L585,152 L715,112 L800,164"
          fill="none"
          stroke="#C87D1E"
          strokeWidth="1.6"
        />
        <circle cx="405" cy="64" r="4.5" fill="#C87D1E" />
      </svg>

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C87D1E]">
          <Mountain className="h-3.5 w-3.5" />
          Topographic Profile
        </span>
        <span className="font-mono-num text-[11px] text-[#FAF8F3]/75">
          {region || "Eastern Himalayas"}
        </span>
      </div>

      <div className="relative z-10 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-white">{destination}</h3>
          <p className="text-xs text-[#FAF8F3]/70">
            Static ridge view (reduced motion or high-contrast mode)
          </p>
        </div>
        <div className="flex items-center gap-5 text-right">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[#FAF8F3]/60">
              Elevation
            </span>
            <span className="font-mono-num text-sm font-semibold text-[#C87D1E]">
              {elevationM ? `${Number(elevationM).toLocaleString("en-IN")} m` : "1,650 m"}
            </span>
          </div>
          {distanceKm ? (
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#FAF8F3]/60">
                Road Distance
              </span>
              <span className="font-mono-num text-sm font-semibold text-white">
                {distanceKm} km
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function HimalayanTerrain3D({
  destination = "Darjeeling",
  region = "Eastern Himalayas",
  elevationM = 2042,
  distanceKm = null,
}) {
  const { reduceMotion, highContrast } = usePreferences();
  const mountRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const safeElevation = Math.max(100, Number(elevationM) || 1650);
  const peakScale = clamp(0.65 + (safeElevation / 2600) * 0.55, 0.7, 1.25);

  useEffect(() => {
    if (reduceMotion || highContrast || webglFailed) return undefined;
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    const canvas = renderer.domElement;
    function handleContextLost(e) {
      e.preventDefault();
      setWebglFailed(true);
    }
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    // Prevent duplicate canvas mounts under React StrictMode
    container.replaceChildren();

    const width = Math.max(container.clientWidth || 640, 280);
    const height = Math.max(container.clientHeight || 220, 180);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x162a2c, 1);
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x162a2c, 0.068);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0, 3.35, 7.6);
    camera.lookAt(0, 0.7, -0.4);

    const ambient = new THREE.AmbientLight(0xfaf8f3, 0.62);
    scene.add(ambient);

    const sunLight = new THREE.DirectionalLight(0xffeed4, 1.35);
    sunLight.position.set(5.5, 7.5, 4.5);
    scene.add(sunLight);

    const forestRim = new THREE.DirectionalLight(0x1f5e3b, 0.85);
    forestRim.position.set(-6.0, 3.0, -3.5);
    scene.add(forestRim);

    const terrainGroup = new THREE.Group();
    scene.add(terrainGroup);

    const geo = new THREE.PlaneGeometry(14, 8, 56, 34);
    const pos = geo.attributes.position;
    let maxPeak = { x: 0.6, y: 0, z: -0.5 };

    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const h = getElevationHeight(vx, vy, peakScale);
      pos.setZ(i, h);
      if (h > maxPeak.y) {
        maxPeak = { x: vx, y: h, z: -vy };
      }
    }
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();

    const solidMat = new THREE.MeshStandardMaterial({
      color: 0x1d3a3c,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true,
    });
    const terrainMesh = new THREE.Mesh(geo, solidMat);
    terrainGroup.add(terrainMesh);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xc87d1e,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const wireMesh = new THREE.Mesh(geo, wireMat);
    wireMesh.position.y = 0.025;
    terrainGroup.add(wireMesh);

    const beaconTopY = maxPeak.y + 0.85;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(maxPeak.x, maxPeak.y, maxPeak.z),
      new THREE.Vector3(maxPeak.x, beaconTopY, maxPeak.z),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xc87d1e,
      transparent: true,
      opacity: 0.9,
    });
    const beaconLine = new THREE.Line(lineGeo, lineMat);
    terrainGroup.add(beaconLine);

    const sphereGeo = new THREE.SphereGeometry(0.11, 16, 16);
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0xc87d1e });
    const beaconTip = new THREE.Mesh(sphereGeo, sphereMat);
    beaconTip.position.set(maxPeak.x, beaconTopY, maxPeak.z);
    terrainGroup.add(beaconTip);

    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfaf8f3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const beaconRing = new THREE.Mesh(ringGeo, ringMat);
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.set(maxPeak.x, maxPeak.y + 0.06, maxPeak.z);
    terrainGroup.add(beaconRing);

    let targetRotY = 0;
    let targetRotX = 0;

    function handlePointerMove(e) {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRotY = nx * 0.22;
      targetRotX = ny * 0.08;
    }

    function handlePointerLeave() {
      targetRotY = 0;
      targetRotX = 0;
    }

    container.addEventListener("pointermove", handlePointerMove);
    container.addEventListener("pointerleave", handlePointerLeave);

    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(entry.contentRect.width, 280);
          const h = Math.max(entry.contentRect.height, 180);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });
      resizeObserver.observe(container);
    }

    let frameId = 0;
    const clock = new THREE.Clock();

    function animate() {
      frameId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      const ambientYaw = Math.sin(t * 0.28) * 0.08;
      terrainGroup.rotation.y += (targetRotY + ambientYaw - terrainGroup.rotation.y) * 0.05;
      terrainGroup.rotation.x += (targetRotX - terrainGroup.rotation.x) * 0.05;

      const pulse = 1 + Math.sin(t * 2.6) * 0.16;
      beaconRing.scale.set(pulse, pulse, 1);
      ringMat.opacity = 0.35 + (1 - Math.sin(t * 2.6) * 0.5) * 0.25;

      renderer.render(scene, camera);
    }
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      canvas.removeEventListener("webglcontextlost", handleContextLost, false);
      container.removeEventListener("pointermove", handlePointerMove);
      container.removeEventListener("pointerleave", handlePointerLeave);
      if (resizeObserver) resizeObserver.disconnect();

      geo.dispose();
      solidMat.dispose();
      wireMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [peakScale, reduceMotion, highContrast, webglFailed]);

  if (reduceMotion || highContrast || webglFailed) {
    return (
      <StaticTopoFallback
        destination={destination}
        elevationM={safeElevation}
        distanceKm={distanceKm}
        region={region}
      />
    );
  }

  return (
    <div
      className="relative h-52 w-full overflow-hidden rounded-2xl border border-[#162A2C]/15 bg-[#162A2C] shadow-sm sm:h-60"
      aria-label={`Interactive 3D mountain ridge relief for ${destination}`}
    >
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-[#162A2C]/85 to-transparent px-5 pt-4 pb-6 text-[#FAF8F3]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C87D1E]">
          <Mountain className="h-3.5 w-3.5" />
          3D Ridge Relief
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#FAF8F3]/75">
          <Compass className="h-3.5 w-3.5 text-[#C87D1E]" />
          Move pointer to tilt
        </span>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-[#162A2C]/92 via-[#162A2C]/55 to-transparent px-5 pt-8 pb-4 text-[#FAF8F3]">
        <div>
          <p className="text-[11px] font-medium text-[#FAF8F3]/70">
            {region || "Eastern Himalayas"}
          </p>
          <h3 className="font-display text-lg font-bold leading-tight text-white sm:text-xl">
            {destination}
          </h3>
        </div>

        <div className="flex items-center gap-5 text-right">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[#FAF8F3]/60">
              Elevation
            </span>
            <span className="font-mono-num text-sm font-semibold text-[#C87D1E]">
              {safeElevation.toLocaleString("en-IN")} m
            </span>
          </div>
          {distanceKm ? (
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#FAF8F3]/60">
                Road Distance
              </span>
              <span className="font-mono-num text-sm font-semibold text-white">
                {distanceKm} km
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
