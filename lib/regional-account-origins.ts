export function regionalBrowserOriginAllowed(actual: string | null, canonical: string | undefined) {
  if (!actual || !canonical) return false;
  if (actual === canonical) return true;
  return canonical === "https://roomdesign.com.ru" && actual === "https://www.roomdesign.com.ru";
}
