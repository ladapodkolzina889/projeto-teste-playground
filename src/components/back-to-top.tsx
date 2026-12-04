import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
export function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const update = () => setVisible(window.scrollY > 450);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  if (!visible) return null;
  return <Button type="button" size="icon" className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] right-4 z-40 size-12 rounded-full bg-primary text-primary-foreground shadow-lg sm:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] sm:right-6" aria-label="Voltar ao topo" title="Voltar ao topo" onClick={() => {
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    document.querySelector<HTMLElement>("header a")?.focus({ preventScroll: true });
  }}><ArrowUp aria-hidden /></Button>;
}
