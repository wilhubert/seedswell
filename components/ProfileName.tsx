"use client";

import { useEffect, useRef } from "react";

type ProfileNameProps = {
  username: string;
};

// The username must sit on one line beside the avatar, and CSS can't
// measure rendered text. This measures the name at its stylesheet
// size and shrinks it via the --name-scale custom property until it
// fits the leftover width; profile.css multiplies that scale into
// each breakpoint's font size (35px desktop, 25px mobile), so the
// 35px is a ceiling, not a fixed size.
export default function ProfileName({ username }: ProfileNameProps) {
  const nameRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = nameRef.current;
    if (!el) return;

    // Measure at scale 1, then fit linearly: rendered text width grows
    // proportionally with font-size, so clientWidth/scrollWidth is the
    // exact shrink factor.
    const fit = () => {
      el.style.setProperty("--name-scale", "1");
      if (el.scrollWidth > el.clientWidth) {
        const scale = el.clientWidth / el.scrollWidth;
        el.style.setProperty("--name-scale", scale.toFixed(4));
      }
    };

    fit();
    // Re-fit when the card's width changes — window resizes, and the
    // breakpoint swap between the 35px and 25px base sizes.
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [username]);

  return (
    <h1 className="profile-card__name" ref={nameRef}>
      @{username}
    </h1>
  );
}
