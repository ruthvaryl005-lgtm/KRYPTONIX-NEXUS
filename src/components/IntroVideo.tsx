"use client";

import { useState, useSyncExternalStore } from "react";

const KEY = "kryptonix-intro-seen";
const subscribe = () => () => {};

function shouldShow() {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return !window.sessionStorage.getItem(KEY);
  } catch {
    return false;
  }
}

export default function IntroVideo() {
  const eligible = useSyncExternalStore(subscribe, shouldShow, () => false);
  const [closed, setClosed] = useState(false);

  if (!eligible || closed) return null;

  const close = () => {
    try {
      window.sessionStorage.setItem(KEY, "1");
    } catch {}
    setClosed(true);
  };

  return (
    <div className="siteIntro" role="dialog" aria-modal="true" aria-label="Kryptonix Nexus introduction">
      <video src="/intro.mp4" autoPlay muted playsInline onEnded={close} onError={close} />
      <button type="button" onClick={close} autoFocus>Skip intro</button>
    </div>
  );
}
