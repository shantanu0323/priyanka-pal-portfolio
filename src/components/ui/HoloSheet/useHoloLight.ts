import { useEffect, type RefObject } from "react";

/**
 * Drives `--mx` / `--my` (percent) on an element for holographic reflections. The light eases
 * toward its target every frame — the cursor while hovered, a slow idle drift otherwise — so
 * hovering in and out never snaps. Only animates while the element is on screen.
 */
export function useHoloLight(
  ref: RefObject<HTMLElement | null>,
  onFirstVisible?: () => void,
  { onParent = false }: { onParent?: boolean } = {}
) {
  useEffect(() => {
    const el = onParent ? ref.current?.parentElement : ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const phase = Math.random() * Math.PI * 2;
    let x = 50;
    let y = 40;
    let hover: [number, number] | null = null;
    let visible = false;
    let seen = false;
    let raf = 0;

    const tick = (t: number) => {
      const k = t / 9000 + phase;
      const [tx, ty] = hover ?? [50 + 35 * Math.sin(k), 35 + 25 * Math.sin(k * 1.3 + 1)];
      const ease = hover ? 0.14 : 0.03;
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      el.style.setProperty("--mx", `${x.toFixed(2)}%`);
      el.style.setProperty("--my", `${y.toFixed(2)}%`);
      raf = visible ? requestAnimationFrame(tick) : 0;
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      hover = [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
    };
    const onLeave = () => {
      hover = null;
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) return;
      if (!seen) {
        seen = true;
        onFirstVisible?.();
      }
      if (!raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);

    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
    // onFirstVisible is intentionally read once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, onParent]);
}
