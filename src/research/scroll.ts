/** Scroll helpers for the research survey. Pure math is separate so it can be unit tested. */
export const SCROLL_TOP_GAP = 12;

/** Document Y position that puts an element `gap` px below the top of the viewport. */
export function scrollTargetTop(rectTop: number, scrollY: number, gap = SCROLL_TOP_GAP): number {
  return Math.max(0, Math.round(rectTop + scrollY - gap));
}

/** IDs in `next` that were not in `prev`, in `next` order. */
export function newlyRevealed(prev: readonly string[], next: readonly string[]): string[] {
  const seen = new Set(prev);
  return next.filter(id => !seen.has(id));
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** Scrolls so `el` starts near the top of the viewport. Never moves focus. */
export function scrollElementToTop(el: Element, behavior: 'instant' | 'smooth' = 'instant'): void {
  const top = scrollTargetTop(el.getBoundingClientRect().top, window.scrollY);
  window.scrollTo({ top, behavior: behavior === 'smooth' && !prefersReducedMotion() ? 'smooth' : 'instant' });
}

/** Minimum container height (px) so the target can reach the top of the viewport even on short pages. */
export function minHeightForTop(targetDocTop: number, containerDocTop: number, viewportHeight: number): number {
  return Math.max(0, Math.round(targetDocTop + viewportHeight - containerDocTop));
}

/** Keeps the progress position consistent: pads short pages so the browser doesn't clamp the scroll. */
export function reserveScrollRoom(el: Element, container: HTMLElement): void {
  const targetDocTop = scrollTargetTop(el.getBoundingClientRect().top, window.scrollY);
  const containerDocTop = container.getBoundingClientRect().top + window.scrollY;
  container.style.minHeight = `${minHeightForTop(targetDocTop, containerDocTop, window.innerHeight)}px`;
}
