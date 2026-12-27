"use client";

import { useEffect, useRef, useState } from "react";

// A 9:16 video that plays muted only while it is on screen, and never with Reduce Motion on.
function useAutoPlay(sound: boolean) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 });
    watch.observe(el);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => {
      watch.disconnect();
      motion.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible && (!still || sound)) el.play().catch(() => {});
    else el.pause();
  }, [visible, still, sound]);

  return ref;
}

export function AboutReel({ src, poster, label, tag, className = "" }: { src: string; poster: string; label: string; tag: string; className?: string }) {
  const ref = useAutoPlay(false);
  return (
    <div className={`ab-frame ab-reel ${className}`}>
      <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-label={label} />
      <span className="ab-tag">{tag}</span>
    </div>
  );
}

// The founder's story: muted until the visitor asks for sound, then it restarts from the top.
export function StoryVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const [sound, setSound] = useState(false);
  const ref = useAutoPlay(sound);

  const toggle = () => {
    const el = ref.current;
    const next = !sound;
    if (el) {
      el.muted = !next;
      if (next) {
        el.currentTime = 0;
        el.play().catch(() => {});
      }
    }
    setSound(next);
  };

  return (
    <div className="ab-story-media">
      <div className="ab-frame ab-reel ab-story-reel">
        <video ref={ref} src={src} poster={poster} muted={!sound} loop playsInline preload="metadata" aria-label={label} />
        <span className="ab-tag">How MRIGA started</span>
      </div>
      <button type="button" className="btn ab-sound" aria-pressed={sound} onClick={toggle}>{sound ? "Mute the story" : "Play the story with sound"}</button>
    </div>
  );
}
