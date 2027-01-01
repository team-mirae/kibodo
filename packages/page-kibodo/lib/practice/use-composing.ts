import { useEffect, useState } from "react";

/**
 * Whether an input method is composing characters. Lessons compose them on
 * their own from the physical keys, so the input method has to be off.
 */
export function useComposing(): boolean {
  const [composing, setComposing] = useState(false);
  useEffect(() => {
    const handleStart = () => {
      setComposing(true);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      // Any key which the input method did not take for itself.
      if (!event.isComposing && event.key !== "Process") {
        setComposing(false);
      }
    };
    window.addEventListener("compositionstart", handleStart, true);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("compositionstart", handleStart, true);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);
  return composing;
}
