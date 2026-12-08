import { motion, useReducedMotion } from "motion/react";

export type AvatarMood = "idle" | "thinking" | "talking";

/**
 * Future You. Pass `animated` to bring the avatar to life:
 * - idle: slow breathing bob + blinking
 * - thinking: head tilts side to side, eyes look up
 * - talking: mouth opens and closes
 * Respects the user's "reduce motion" setting.
 */
export default function Avatar({
  size = 56,
  animated = false,
  mood = "idle",
}: {
  size?: number;
  animated?: boolean;
  mood?: AvatarMood;
}) {
  const reduce = useReducedMotion();
  const live = animated && !reduce;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="shrink-0 overflow-visible"
      style={{ minWidth: size }}
    >
      <circle cx="32" cy="32" r="30" fill="#d6f5e3" />

      {/* collar stays put */}
      <path d="M16 56 q16 -14 32 0 l0 4 -32 0 z" fill="#16a34a" />

      <motion.g
        style={{ originX: "32px", originY: "40px" }}
        animate={
          !live
            ? undefined
            : mood === "thinking"
              ? { rotate: [0, -7, 0, 7, 0], y: 0 }
              : { y: [0, -1.2, 0], rotate: 0 }
        }
        transition={
          mood === "thinking"
            ? { duration: 1.6, repeat: Infinity, ease: "easeInOut" }
            : { duration: 3, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <circle cx="32" cy="26" r="14" fill="#fcd5b5" />

        {/* eyes (blink) */}
        <motion.g
          style={{ originX: "32px", originY: "25px" }}
          animate={
            live
              ? mood === "thinking"
                ? { scaleY: 1, y: -1.5 }
                : { scaleY: [1, 1, 0.1, 1], y: 0 }
              : undefined
          }
          transition={
            mood === "thinking"
              ? { duration: 0.3 }
              : { duration: 4, times: [0, 0.92, 0.96, 1], repeat: Infinity }
          }
        >
          <circle cx="26" cy="25.5" r="1.6" fill="#3f2a1d" />
          <circle cx="38" cy="25.5" r="1.6" fill="#3f2a1d" />
        </motion.g>

        {/* glasses */}
        <circle cx="26" cy="25" r="5" fill="none" stroke="#16a34a" strokeWidth="2" />
        <circle cx="38" cy="25" r="5" fill="none" stroke="#16a34a" strokeWidth="2" />
        <line x1="31" y1="25" x2="33" y2="25" stroke="#16a34a" strokeWidth="2" />

        {/* mouth: smile, or open/close while talking */}
        {live && mood === "talking" ? (
          <motion.ellipse
            cx="32"
            cy="33"
            rx="3.5"
            ry="2.5"
            fill="#8a5a3b"
            style={{ originX: "32px", originY: "33px" }}
            animate={{ scaleY: [0.3, 1, 0.5, 0.9, 0.3] }}
            transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut" }}
          />
        ) : (
          <path d="M27 32 q5 4 10 0" fill="none" stroke="#8a5a3b" strokeWidth="2" strokeLinecap="round" />
        )}

        {/* salt-and-pepper hair */}
        <path d="M18 24 q3 -12 14 -12 q11 0 14 12 q-4 -6 -14 -6 q-10 0 -14 6" fill="#9ca3af" />
      </motion.g>
    </svg>
  );
}
