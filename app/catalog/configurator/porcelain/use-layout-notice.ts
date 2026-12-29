import { useCallback, useEffect, useState } from "react";

export const layoutNoticeDuration = 4000;

export function useLayoutNotice(defaultDuration: number | null = null) {
  const [notice, setNotice] = useState<{text: string; duration: number | null} | null>(null);
  const notify = useCallback((text: string, duration = defaultDuration) => {
    setNotice(text ? {text, duration} : null);
  }, [defaultDuration]);

  useEffect(() => {
    if (!notice || notice.duration === null) return;
    const timer = window.setTimeout(() => {
      setNotice(current => current === notice ? null : current);
    }, notice.duration);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return [notice?.text ?? "", notify] as const;
}
