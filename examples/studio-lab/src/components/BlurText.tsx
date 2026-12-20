import { motion } from "motion/react";

interface BlurTextProps {
  text: string;
  className?: string;
  delayStep?: number;
  reduceMotion?: boolean;
}

/**
 * Adapted from React Bits BlurText (MIT + Commons Clause documented pattern).
 * Preserves semantic heading text via aria-label while animating individual words
 * with Motion. Falls back immediately to crisp static text under reduced motion.
 */
export function BlurText({
  text,
  className = "",
  delayStep = 0.06,
  reduceMotion = false,
}: BlurTextProps) {
  const words = text.split(" ");

  if (reduceMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className} aria-label={text}>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          aria-hidden="true"
          style={{ display: "inline-block", willChange: "transform, filter, opacity" }}
          initial={{ filter: "blur(8px)", opacity: 0, y: 18 }}
          animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
          transition={{
            duration: 0.52,
            delay: index * delayStep,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {word}
          {index < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </span>
  );
}
