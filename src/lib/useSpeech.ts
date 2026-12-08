import { useEffect, useRef, useState } from "react";
import type { Settings } from "../types";

/** Read text out loud: ILMU TTS first, browser speech as a fallback. */
export function useSpeech(language: Settings["language"]) {
  const [speaking, setSpeaking] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakingRef = useRef(false);
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);

  // Stop any audio when the screen unmounts.
  useEffect(() => () => {
    audioRef.current?.pause();
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  }, []);

  function stop() {
    audioRef.current?.pause();
    audioRef.current = null;
    if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    speakingRef.current = false;
    setSpeaking(false);
  }

  function browserSpeak(text: string) {
    if (typeof speechSynthesis === "undefined") return setSpeaking(false);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = language === "bm" ? "ms-MY" : "en-MY";
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function toggle(text: string) {
    if (speaking) return stop();
    speakingRef.current = true;
    setSpeaking(true);
    const audio = new Audio();
    audioRef.current = audio;
    fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: "coral" }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("tts failed");
        return res.blob();
      })
      .then((blob) => {
        if (!speakingRef.current || audioRef.current !== audio) return;
        audio.src = URL.createObjectURL(blob);
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          audioRef.current = null;
          browserSpeak(text);
        };
        return audio.play();
      })
      .catch(() => {
        if (speakingRef.current) {
          audioRef.current = null;
          browserSpeak(text);
        }
      });
  }

  return { speaking, toggle, stop };
}
