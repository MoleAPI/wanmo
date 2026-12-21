import { trackEvent } from "@/lib/analytics";
import { useCallback, useRef } from "react";

export function useSignupStart(method: "password" | "email_link") {
  const started = useRef(false);
  return useCallback(() => {
    if (started.current) return;
    started.current = true;
    trackEvent("signup_start", { method });
  }, [method]);
}
