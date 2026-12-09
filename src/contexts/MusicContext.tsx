"use client";

// One background track for the whole site. It lives in the root layout, so it
// keeps playing across client-side navigation; a full reload stops it. The
// file is only fetched when someone turns the music on, and browsers only let
// sound start from a click, so `toggle` must be called from one.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

export type MusicStatus = "off" | "loading" | "playing" | "paused";

interface MusicContextValue {
  status: MusicStatus;
  toggle: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const VOLUME = 0.5;
const FADE_MS = 700;

export function MusicProvider({
  src,
  title,
  children,
}: {
  src: string;
  title: string;
  children: ReactNode;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRef = useRef<number | null>(null);
  const [status, setStatus] = useState<MusicStatus>("off");

  // iOS ignores volume changes, so there it simply starts and stops
  const fade = useCallback((audio: HTMLAudioElement, to: number, done?: () => void) => {
    if (fadeRef.current !== null) cancelAnimationFrame(fadeRef.current);
    const from = audio.volume;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / FADE_MS);
      audio.volume = from + (to - from) * t;
      if (t < 1) {
        fadeRef.current = requestAnimationFrame(step);
      } else {
        fadeRef.current = null;
        done?.();
      }
    };
    fadeRef.current = requestAnimationFrame(step);
  }, []);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // Frames do not run in a hidden tab, so skip the fade there
    if (document.hidden) {
      audio.pause();
    } else {
      fade(audio, 0, () => audio.pause());
    }
    setStatus("paused");
  }, [fade]);

  const play = useCallback(() => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio(src);
      audio.loop = true;
      audio.preload = "auto";
      // Keep the button in step when the OS or headphones pause or resume it
      audio.addEventListener("waiting", () => setStatus("loading"));
      audio.addEventListener("playing", () => setStatus("playing"));
      audio.addEventListener("pause", () => setStatus("paused"));
      audioRef.current = audio;
    }

    const current = audio;
    current.volume = 0;
    setStatus("loading");
    current
      .play()
      .then(() => {
        setStatus("playing");
        fade(current, VOLUME);
        setMediaSession(title, current);
      })
      .catch((error: DOMException) => {
        // Turned off again before it started: nothing to report
        if (error.name === "AbortError") return;
        // A missing or unreadable file leaves the element unusable: start over next time
        if (error.name === "NotSupportedError") audioRef.current = null;
        setStatus(current.currentTime > 0 ? "paused" : "off");
        toast.error("Chưa phát được nhạc nền, bạn thử lại sau nhé.");
      });
  }, [src, title, fade]);

  const toggle = useCallback(() => {
    if (status === "playing" || status === "loading") pause();
    else play();
  }, [status, play, pause]);

  // The root layout stays mounted, but clean up anyway (hot reload, tests)
  useEffect(
    () => () => {
      if (fadeRef.current !== null) cancelAnimationFrame(fadeRef.current);
      audioRef.current?.pause();
    },
    [],
  );

  const value = useMemo(() => ({ status, toggle }), [status, toggle]);
  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}

/**
 * Lock screen and headset controls, where the browser supports them. They act
 * on the element directly; its play and pause events update the button.
 */
function setMediaSession(title: string, audio: HTMLAudioElement) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title,
    artist: "Daily Lunch",
    artwork: [{ src: "/logo/Dailylunchlogo.png", type: "image/png" }],
  });
  navigator.mediaSession.setActionHandler("play", () => {
    audio.volume = VOLUME;
    void audio.play().catch(() => {});
  });
  navigator.mediaSession.setActionHandler("pause", () => audio.pause());
}

export function useMusic() {
  const context = useContext(MusicContext);
  if (!context) throw new Error("useMusic must be used inside MusicProvider");
  return context;
}
