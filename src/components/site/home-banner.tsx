"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type HomeBannerSlide = {
  src: string;
  alt: string;
};

export function HomeBanner({ slides }: { slides: HomeBannerSlide[] }) {
  const [index, setIndex] = useState(0);
  const count = slides.length;
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (count < 2 || paused || focused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [count, paused, focused, reducedMotion]);

  const go = (next: number) => {
    setIndex((next + count) % count);
  };

  return (
    <section
      className="home-banner"
      aria-roledescription="carousel"
      aria-label="Hydraulic equipment"
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => setFocused(event.currentTarget.contains(event.relatedTarget))}
    >
      {count > 0 && <div className="home-banner__viewport">
        {slides.map((slide, slideIndex) => (
          <img
            key={slide.src}
            src={slide.src}
            fetchPriority={slideIndex === 0 ? "high" : "auto"}
            loading={slideIndex === 0 ? "eager" : "lazy"}
            alt={slide.alt}
            className={slideIndex === index ? "is-active" : ""}
            aria-hidden={slideIndex === index ? undefined : true}
          />
        ))}
      </div>}
      <div className="site-container banner-caption">
        <h1>Hydraulic cylinders, power packs and screw jacks from Faridabad</h1>
        <Link className="site-btn-primary" href="/contact/">Request a quote</Link>
        {count > 1 ? (
          <div className="banner-controls">
            <button
              type="button"
              className="home-banner__nav home-banner__nav--prev"
              aria-label="Previous banner"
              onClick={() => go(index - 1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="home-banner__nav home-banner__nav--next"
              aria-label="Next banner"
              onClick={() => go(index + 1)}
            >
              ›
            </button>
            {!reducedMotion && <button type="button" onClick={() => { setPaused(current => !current); setFocused(false); }}>
              {paused ? "Play slides" : "Pause slides"}
            </button>}
            <div className="home-banner__dots" role="group" aria-label="Banner slides">
              {slides.map((slide, slideIndex) => (
                <button
                  key={slide.src}
                  type="button"
                  aria-label={`Banner ${slideIndex + 1}`}
                  aria-pressed={slideIndex === index}
                  className={slideIndex === index ? "is-active" : ""}
                  onClick={() => go(slideIndex)}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
