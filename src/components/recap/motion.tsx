"use client";

// Scroll-triggered motion for the recap (plan Section 9). Everything plays once,
// when it enters the viewport, and never holds up scrolling. MotionConfig with
// reducedMotion "user" drops the movement for people who ask for less motion;
// count-ups check it themselves and show the final value straight away.
import { useEffect, useRef, type ReactNode } from "react";
import {
  domAnimation,
  LazyMotion,
  m,
  MotionConfig,
  useInView,
  useReducedMotion,
  type Variants,
} from "motion/react";
import { formatNumber, formatVndShort } from "@/lib/recap/format";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
// Start a little after the element's top edge comes into view
const VIEWPORT = { once: true, margin: "0px 0px -12% 0px" } as const;

const TAGS = {
  div: m.div,
  ul: m.ul,
  ol: m.ol,
  li: m.li,
  dl: m.dl,
  figure: m.figure,
  article: m.article,
  p: m.p,
};
type Tag = keyof typeof TAGS;

// LazyMotion with the DOM animation features keeps the bundle small; `m.*`
// components only work inside it
export function RecapMotion({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Fades and lifts its content in when it scrolls into view */
export function Reveal({
  as = "div",
  children,
  className,
  delay = 0,
  y = 24,
  "aria-label": ariaLabel,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  "aria-label"?: string;
}) {
  const Component = TAGS[as];
  return (
    <Component
      className={className}
      aria-label={ariaLabel}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.6, delay, ease: EASE_OUT }}
    >
      {children}
    </Component>
  );
}

const container: Variants = {
  hidden: {},
  show: (stagger: number) => ({ transition: { staggerChildren: stagger } }),
};

const item: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: EASE_OUT } },
};

/** A list whose StaggerItem children come in one after another */
export function Stagger({
  as = "div",
  children,
  className,
  stagger = 0.08,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  stagger?: number;
}) {
  const Component = TAGS[as];
  return (
    <Component
      className={className}
      variants={container}
      custom={stagger}
      initial="hidden"
      whileInView="show"
      viewport={VIEWPORT}
    >
      {children}
    </Component>
  );
}

export function StaggerItem({
  as = "div",
  children,
  className,
  title,
}: {
  as?: Tag;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const Component = TAGS[as];
  return (
    <Component className={className} variants={item} title={title}>
      {children}
    </Component>
  );
}

/** Lands like a stamp: a little too big, then settles */
export function Stamp({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, scale: 1.18 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={VIEWPORT}
      transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.15 }}
    >
      {children}
    </m.div>
  );
}

/** A chart bar that grows up from the baseline */
export function GrowBar({
  height,
  className,
  delay = 0,
}: {
  height: string;
  className?: string;
  delay?: number;
}) {
  return (
    <m.div
      className={className}
      style={{ height, originY: 1 }}
      initial={{ scaleY: 0 }}
      whileInView={{ scaleY: 1 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.7, delay, ease: EASE_OUT }}
    />
  );
}

const FORMATS = { number: formatNumber, vnd: formatVndShort };
const COUNT_MS = 1200;
const easeOutExpo = (t: number) => (t === 1 ? 1 : 1 - 2 ** (-10 * t));

/**
 * Counts up to `value` when it scrolls into view. The server HTML and screen
 * readers get the final value; only the visible copy is animated.
 */
export function CountUp({
  value,
  kind = "number",
}: {
  value: number;
  kind?: keyof typeof FORMATS;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, VIEWPORT);
  const reduce = useReducedMotion();
  const final = FORMATS[kind](value);

  useEffect(() => {
    const text = ref.current?.firstChild;
    if (!text || reduce || value === 0) return;

    const format = FORMATS[kind];
    if (!inView) {
      // Still below the fold: wait at zero
      text.nodeValue = format(0);
      return;
    }
    // A plain frame loop: cheaper than pulling in motion's value animator
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.min(1, (now - start) / COUNT_MS);
      text.nodeValue = format(Math.round(value * easeOutExpo(progress)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      text.nodeValue = format(value);
    };
  }, [inView, reduce, value, kind]);

  return (
    <>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden="true" className="tabular-nums">
        {final}
      </span>
    </>
  );
}
