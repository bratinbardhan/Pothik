import React from "react";
import { usePreferences } from "../context/PreferencesContext";

const PETALS = [
  { id: 1, left: "3%", size: 15, delay: "0s", dur: "14s", sway: "4.2s", opacity: 0.55, tint: "#F3B6C2" },
  { id: 2, left: "9%", size: 12, delay: "-4s", dur: "17s", sway: "5.1s", opacity: 0.45, tint: "#F8CED7" },
  { id: 3, left: "16%", size: 18, delay: "-8s", dur: "15s", sway: "4.6s", opacity: 0.5, tint: "#EFA1B3" },
  { id: 4, left: "23%", size: 13, delay: "-2s", dur: "19s", sway: "5.8s", opacity: 0.42, tint: "#F5C4CF" },
  { id: 5, left: "31%", size: 16, delay: "-11s", dur: "16s", sway: "4.9s", opacity: 0.48, tint: "#F3B6C2" },
  { id: 6, left: "39%", size: 11, delay: "-6s", dur: "20s", sway: "6.0s", opacity: 0.38, tint: "#FAD9E0" },
  { id: 7, left: "47%", size: 17, delay: "-13s", dur: "15.5s", sway: "4.4s", opacity: 0.46, tint: "#EFA1B3" },
  { id: 8, left: "54%", size: 14, delay: "-3s", dur: "18s", sway: "5.4s", opacity: 0.44, tint: "#F5C4CF" },
  { id: 9, left: "62%", size: 16, delay: "-9s", dur: "14.5s", sway: "4.5s", opacity: 0.52, tint: "#F3B6C2" },
  { id: 10, left: "69%", size: 12, delay: "-1s", dur: "19.5s", sway: "5.6s", opacity: 0.4, tint: "#F8CED7" },
  { id: 11, left: "76%", size: 18, delay: "-7s", dur: "16.5s", sway: "4.8s", opacity: 0.5, tint: "#EFA1B3" },
  { id: 12, left: "83%", size: 13, delay: "-12s", dur: "17.5s", sway: "5.2s", opacity: 0.45, tint: "#F5C4CF" },
  { id: 13, left: "90%", size: 15, delay: "-5s", dur: "15s", sway: "4.3s", opacity: 0.54, tint: "#F3B6C2" },
  { id: 14, left: "95%", size: 12, delay: "-10s", dur: "18.5s", sway: "5.5s", opacity: 0.42, tint: "#FAD9E0" },
  { id: 15, left: "12%", size: 14, delay: "-14s", dur: "21s", sway: "6.2s", opacity: 0.36, tint: "#F8CED7" },
  { id: 16, left: "44%", size: 13, delay: "-16s", dur: "22s", sway: "6.4s", opacity: 0.35, tint: "#F5C4CF" },
  { id: 17, left: "72%", size: 15, delay: "-15s", dur: "19s", sway: "5.3s", opacity: 0.4, tint: "#F3B6C2" },
  { id: 18, left: "87%", size: 17, delay: "-2.5s", dur: "16s", sway: "4.7s", opacity: 0.48, tint: "#EFA1B3" },
];

export default function CherryBlossomBg() {
  const { reduceMotion, highContrast } = usePreferences();

  if (reduceMotion || highContrast) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle misty Himalayan sky wash */}
      <div
        className="absolute inset-x-0 top-0 h-80 opacity-45"
        style={{
          background:
            "radial-gradient(ellipse at 20% 0%, rgba(212,136,34,0.10), transparent 60%), radial-gradient(ellipse at 85% 5%, rgba(46,111,64,0.09), transparent 55%)",
        }}
      />

      {/* Falling Himalayan Cherry Blossom Petals (Prunus cerasoides) */}
      {PETALS.map((p) => (
        <span
          key={p.id}
          className="pothik-petal-wrap"
          style={{
            left: p.left,
            animationDuration: p.dur,
            animationDelay: p.delay,
          }}
        >
          <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 24 24"
            className="pothik-petal-sway"
            style={{
              animationDuration: p.sway,
              opacity: p.opacity,
            }}
          >
            <path
              d="M12 2C15.8 5.2 19.2 9.4 18.4 14.6C17.8 18.6 14.9 21.5 12 22C9.1 21.5 6.2 18.6 5.6 14.6C4.8 9.4 8.2 5.2 12 2Z"
              fill={p.tint}
            />
            <path
              d="M12 3.5C13.6 7 14.4 12 12 20.5"
              stroke="#FFFFFF"
              strokeOpacity="0.55"
              strokeWidth="1"
              fill="none"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}
