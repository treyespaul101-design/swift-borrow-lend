import { useEffect, useRef } from "react";

/** Signs out after 15 minutes without use, for shared or unattended devices. */
export function useIdleSignOut(signOut: () => unknown, minutes = 15) {
  const latest = useRef(signOut);
  latest.current = signOut;
  useEffect(() => {
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const events = ["pointerdown", "pointermove", "keydown", "scroll"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    const timer = window.setInterval(() => {
      if (Date.now() - last >= minutes * 60_000) { touch(); void latest.current(); }
    }, 30_000);
    return () => {
      window.clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
    };
  }, [minutes]);
}
