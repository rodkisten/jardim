import { useEffect, useRef, useState } from "react";

export function useWritingPreferences() {
  const [immersive, setImmersive] = useState(false);
  const [writingFont, setWritingFont] = useState(() => {
    try {
      return localStorage.getItem("jardim-writing-font") || "editorial";
    } catch {
      return "editorial";
    }
  });
  const [writingSize, setWritingSize] = useState(() => {
    try {
      return Number(localStorage.getItem("jardim-writing-size")) || 18;
    } catch {
      return 18;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("jardim-writing-font", writingFont);
      localStorage.setItem("jardim-writing-size", String(writingSize));
    } catch {
      /* Preferences remain available for this session. */
    }
  }, [writingFont, writingSize]);
  const immersiveButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!immersive) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented)
        setImmersive(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", escape);
    };
  }, [immersive]);
  return {
    immersive,
    setImmersive,
    writingFont,
    setWritingFont,
    writingSize,
    setWritingSize,
    immersiveButton,
  };
}
