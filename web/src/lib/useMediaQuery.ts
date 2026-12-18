import { useEffect, useState } from "react";
export const DESKTOP_QUERY = "(min-width: 1024px)";
/** true khi media query đang khớp (cập nhật khi đổi cỡ cửa sổ). */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return match;
}
