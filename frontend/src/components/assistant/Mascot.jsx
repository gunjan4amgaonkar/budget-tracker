import { useEffect, useRef, useState } from "react";

/**
 * Noto: an original cartoon rupee note with eyes. The eyes follow the pointer and blink, and the mouth moves
 * while Noto is "speaking". mood: "idle" | "thinking" | "speaking".
 */
export default function Mascot({ size = 56, mood = "idle", className = "" }) {
  const ref = useRef(null);
  const [look, setLook] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const move = (e) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 160) * 3;
      setLook({ x: (dx / dist) * reach, y: (dy / dist) * reach });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const eye = mood === "thinking" ? { x: 2.2, y: -2.4 } : look;
  return (
    <svg
      ref={ref}
      viewBox="0 0 120 80"
      width={size}
      height={(size * 80) / 120}
      className={`noto ${mood === "speaking" ? "noto-speaking" : ""} ${className}`}
      role="img"
      aria-label="Noto, the rupee note assistant"
    >
      <rect x="3" y="6" width="114" height="68" rx="10" className="noto-body" />
      <rect x="9" y="12" width="102" height="56" rx="6" className="noto-frame" />
      <circle cx="19" cy="22" r="4" className="noto-frame" />
      <circle cx="101" cy="58" r="9" className="noto-badge" />
      <text x="101" y="62.5" textAnchor="middle" className="noto-rupee">₹</text>
      <g className="noto-eyes">
        <g className="noto-eye">
          <ellipse cx="46" cy="33" rx="10" ry="11" className="noto-white" />
          <circle cx={46 + eye.x} cy={33 + eye.y} r="5" className="noto-pupil" />
          <circle cx={47.6 + eye.x} cy={31 + eye.y} r="1.5" className="noto-white" />
        </g>
        <g className="noto-eye">
          <ellipse cx="74" cy="33" rx="10" ry="11" className="noto-white" />
          <circle cx={74 + eye.x} cy={33 + eye.y} r="5" className="noto-pupil" />
          <circle cx={75.6 + eye.x} cy={31 + eye.y} r="1.5" className="noto-white" />
        </g>
      </g>
      <circle cx="32" cy="49" r="4" className="noto-cheek" />
      <circle cx="88" cy="49" r="4" className="noto-cheek" />
      {mood === "speaking" ? (
        <ellipse cx="60" cy="52" rx="7" ry="5" className="noto-mouth-open" />
      ) : (
        <path d="M51 49 Q60 58 69 49" className="noto-smile" />
      )}
    </svg>
  );
}
