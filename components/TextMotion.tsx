"use client";

/**
 * « Blur In » text motion — rebuilt from the settings exported by
 * Uberdesigner Text Motion Studio (the Studio's own core files were not part
 * of the export). Words appear one after another: blurred and slightly
 * enlarged, they settle sharp. Needs gsap. Font: Instrument Sans.
 */
import { createElement, useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";

export type MotionConfig = {
  anim: {
    duration: number;
    delay: number;
    stagger: number;
    ease: string; // gsap ease, e.g. "power2.out"
    scale: number; // start scale
    opacity: number; // start opacity
    blur: number; // start blur, in em
  };
  reducedMotion: "fade" | "none";
};

/** Settings from the Studio export (blur-in, power2 out, stagger 0.1 s). */
export const motionConfig: MotionConfig = {
  anim: {
    duration: 1.4,
    delay: 0.1,
    stagger: 0.1,
    ease: "power2.out",
    scale: 1.06,
    opacity: 0,
    blur: 0.35,
  },
  reducedMotion: "fade",
};

export type MotionController = {
  play: () => void;
  restart: () => void;
  reverse: () => void;
};

type Props = {
  /** Text to animate; line breaks with \n. */
  text: string;
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div" | "span";
  className?: string;
  config?: MotionConfig;
  /** Change this value to replay the animation (e.g. when the text reappears). */
  replayKey?: unknown;
  /** Wait (text hidden) until this becomes true, e.g. when a loading screen is gone. */
  start?: boolean;
  onReady?: (controller: MotionController) => void;
};

export default function TextMotion({
  text,
  as = "h1",
  className,
  config = motionConfig,
  replayKey,
  start = true,
  onReady,
}: Props) {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = el.querySelectorAll<HTMLElement>(".tm-word");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = config.anim;
    if (!start) {
      gsap.set(words, { opacity: 0 });
      return;
    }

    const tl = gsap.timeline({ delay: a.delay });
    if (reduced && config.reducedMotion === "fade") {
      tl.fromTo(words, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "none" });
    } else if (!reduced) {
      tl.fromTo(
        words,
        { opacity: a.opacity, scale: a.scale, filter: `blur(${a.blur}em)` },
        {
          opacity: 1,
          scale: 1,
          filter: "blur(0em)",
          duration: a.duration,
          ease: a.ease,
          stagger: a.stagger,
          clearProps: "filter",
        },
      );
    } else {
      gsap.set(words, { opacity: 1, scale: 1, filter: "none" });
    }
    onReady?.({ play: () => tl.play(), restart: () => tl.restart(true), reverse: () => tl.reverse() });
    return () => {
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, config, replayKey, start]);

  // Words stay real text in the markup (SEO, no-JS); each is an inline-block so it can scale.
  const lines = text.split("\n");
  const children = lines.flatMap((line, li) => {
    const words = line.split(" ").filter(Boolean);
    const nodes = words.map((w, wi) =>
      createElement(
        "span",
        { key: `${li}-${wi}`, className: "tm-word inline-block will-change-[filter,transform,opacity]" },
        w,
        wi < words.length - 1 ? " " : null,
      ),
    );
    return li < lines.length - 1 ? [...nodes, createElement("br", { key: `br-${li}` })] : nodes;
  });

  return createElement(as, { ref, className: `tm ${className ?? ""}` }, ...children);
}
