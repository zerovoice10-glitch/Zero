import React, { useCallback, useEffect, useId, useRef } from 'react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

interface SheetStackEntry {
  id: string;
  dismissFromPopState: () => void;
}

// Module-level LIFO stack to cleanly coordinate phone Back button & scroll lock across all sheets
const openSheetStack: SheetStackEntry[] = [];
const sheetStackListeners = new Set<(count: number) => void>();
let sheetSeq = 0;
let pendingProgrammaticBacks = 0;
let popStateListenerAttached = false;

function notifySheetStackListeners() {
  const count = openSheetStack.length;
  sheetStackListeners.forEach((listener) => listener(count));
}

export function subscribeOpenSheetCount(
  listener: (count: number) => void
): () => void {
  sheetStackListeners.add(listener);
  listener(openSheetStack.length);
  return () => {
    sheetStackListeners.delete(listener);
  };
}

function handleGlobalPopState() {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    return;
  }

  const topEntry = openSheetStack[openSheetStack.length - 1];
  if (!topEntry) return;

  const currentStateId = window.history.state?.__khamarSheetId as
    | string
    | undefined;
  if (currentStateId !== topEntry.id) {
    openSheetStack.pop();
    syncBodyScrollLock();
    notifySheetStackListeners();
    topEntry.dismissFromPopState();
  }
}

function ensureGlobalPopStateListener() {
  if (popStateListenerAttached || typeof window === 'undefined') return;
  window.addEventListener('popstate', handleGlobalPopState);
  popStateListenerAttached = true;
}

function syncBodyScrollLock() {
  if (typeof document === 'undefined') return;
  document.body.style.overflow = openSheetStack.length > 0 ? 'hidden' : '';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function hasScrolledInnerContainer(
  target: EventTarget | null,
  boundary: HTMLElement | null
): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      node.scrollHeight > node.clientHeight &&
      node.scrollTop > 0
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  headerRight,
  children,
  footer,
}: BottomSheetProps) {
  const titleId = useId();
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const closingRef = useRef(false);
  const closeTimerRef = useRef<number | null>(null);
  const sheetIdRef = useRef<string | null>(null);
  const closedByPopStateRef = useRef(false);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const triggerDismiss = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    clearCloseTimer();

    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    const reduced = prefersReducedMotion();

    if (reduced || !sheetEl || !backdropEl) {
      onCloseRef.current();
      return;
    }

    sheetEl.style.transition =
      'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)';
    sheetEl.style.transform = 'translate3d(0, 100%, 0)';
    backdropEl.style.transition = 'opacity 180ms ease-out';
    backdropEl.style.opacity = '0';

    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onCloseRef.current();
    }, 180);
  }, []);

  // Entry slide-up animation
  useEffect(() => {
    if (!open) {
      closingRef.current = false;
      clearCloseTimer();
      return;
    }

    closingRef.current = false;
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (!sheetEl || !backdropEl) return;

    if (prefersReducedMotion()) {
      sheetEl.style.transition = 'none';
      sheetEl.style.transform = 'translate3d(0, 0, 0)';
      backdropEl.style.transition = 'none';
      backdropEl.style.opacity = '1';
      return;
    }

    sheetEl.style.transition = 'none';
    sheetEl.style.transform = 'translate3d(0, 36px, 0)';
    backdropEl.style.transition = 'none';
    backdropEl.style.opacity = '0';

    const rafId = window.requestAnimationFrame(() => {
      if (!sheetRef.current || !backdropRef.current) return;
      sheetRef.current.style.transition =
        'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)';
      sheetRef.current.style.transform = 'translate3d(0, 0, 0)';
      backdropRef.current.style.transition = 'opacity 180ms ease-out';
      backdropRef.current.style.opacity = '1';
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      clearCloseTimer();
    };
  }, [open]);

  // Phone hardware/gesture Back button + Escape key + Body scroll lock
  useEffect(() => {
    if (!open) return;

    ensureGlobalPopStateListener();

    const id = `sheet_${++sheetSeq}`;
    sheetIdRef.current = id;
    closedByPopStateRef.current = false;

    const entry: SheetStackEntry = {
      id,
      dismissFromPopState: () => {
        closedByPopStateRef.current = true;
        triggerDismiss();
      },
    };
    openSheetStack.push(entry);
    syncBodyScrollLock();
    notifySheetStackListeners();

    // Reuse an immediately-orphaned sentinel when swapping sheets in the same tick
    const existingState =
      window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {};
    const existingSheetId = existingState.__khamarSheetId as string | undefined;
    const isExistingStillOpen =
      existingSheetId !== undefined &&
      openSheetStack.some((item) => item.id === existingSheetId);

    try {
      if (existingSheetId && !isExistingStillOpen) {
        window.history.replaceState(
          { ...existingState, __khamarSheetId: id },
          ''
        );
      } else {
        window.history.pushState({ ...existingState, __khamarSheetId: id }, '');
      }
    } catch {
      // Ignore history API restrictions in sandboxed frames
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const top = openSheetStack[openSheetStack.length - 1];
      if (top?.id === id) {
        e.preventDefault();
        triggerDismiss();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('keydown', handleKey);

      const idx = openSheetStack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        openSheetStack.splice(idx, 1);
      }
      syncBodyScrollLock();
      notifySheetStackListeners();

      if (!closedByPopStateRef.current) {
        // Defer check by a microtask so a sibling sheet opening in the same render can reuse this entry
        queueMicrotask(() => {
          if (window.history.state?.__khamarSheetId === id) {
            pendingProgrammaticBacks += 1;
            window.history.back();
          }
        });
      }
      sheetIdRef.current = null;
    };
  }, [open, triggerDismiss]);

  // Touch pull-down-to-dismiss anywhere on the sheet (header/handle or body when scrolled to top)
  useEffect(() => {
    if (!open) return;
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    let tracking = false;
    let dragging = false;
    let startedInDragZone = false;
    let startX = 0;
    let startY = 0;
    let anchorY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocity = 0;
    let currentOffset = 0;

    const resetTransform = () => {
      const backdropEl = backdropRef.current;
      if (sheetRef.current) {
        sheetRef.current.style.transition =
          'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)';
        sheetRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      if (backdropEl) {
        backdropEl.style.transition = 'opacity 180ms ease-out';
        backdropEl.style.opacity = '1';
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (closingRef.current || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT') {
        const inputType = (target as HTMLInputElement).type;
        if (inputType === 'range') return;
      }

      const touch = e.touches[0];
      startedInDragZone = Boolean(target?.closest('[data-sheet-drag-zone="true"]'));

      const bodyEl = bodyRef.current;
      const bodyAtTop = !bodyEl || bodyEl.scrollTop <= 1;
      const innerScrolled =
        !startedInDragZone && hasScrolledInnerContainer(target, bodyEl);

      if (!startedInDragZone && (!bodyAtTop || innerScrolled)) {
        tracking = false;
        return;
      }

      tracking = true;
      dragging = false;
      startX = touch.clientX;
      startY = touch.clientY;
      anchorY = touch.clientY;
      lastY = touch.clientY;
      lastTime = performance.now();
      velocity = 0;
      currentOffset = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || closingRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!dragging) {
        // Horizontal gesture — let browser/control handle it
        if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 8) {
          tracking = false;
          return;
        }

        if (startedInDragZone) {
          if (dy > 5 && dy > Math.abs(dx)) {
            dragging = true;
            anchorY = touch.clientY;
          } else if (dy < -8) {
            tracking = false;
            return;
          } else {
            return;
          }
        } else {
          // Inside scrollable body
          if (dy < -4) {
            tracking = false;
            return;
          }
          const bodyEl = bodyRef.current;
          const bodyAtTop = !bodyEl || bodyEl.scrollTop <= 0;
          if (!bodyAtTop) {
            tracking = false;
            return;
          }
          if (dy > 8 && dy > Math.abs(dx)) {
            dragging = true;
            anchorY = touch.clientY;
          } else {
            return;
          }
        }
      }

      // Active downward pull: prevent native scroll / pull-to-refresh
      if (e.cancelable) {
        e.preventDefault();
      }

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (touch.clientY - lastY) / dt;
      lastY = touch.clientY;
      lastTime = now;

      currentOffset = Math.max(0, touch.clientY - anchorY);
      const sheetHeight = Math.max(240, sheetEl.getBoundingClientRect().height);

      sheetEl.style.transition = 'none';
      sheetEl.style.transform = `translate3d(0, ${currentOffset}px, 0)`;

      const backdropEl = backdropRef.current;
      if (backdropEl) {
        backdropEl.style.transition = 'none';
        const nextOpacity = Math.max(0.12, 1 - currentOffset / (sheetHeight * 1.05));
        backdropEl.style.opacity = String(nextOpacity);
      }
    };

    const finishTouch = () => {
      if (!tracking) return;
      tracking = false;

      if (!dragging) return;
      dragging = false;

      const sheetHeight = Math.max(240, sheetEl.getBoundingClientRect().height);
      const distanceThreshold = Math.min(100, sheetHeight * 0.24);
      const shouldDismiss =
        currentOffset >= distanceThreshold ||
        (velocity > 0.48 && currentOffset >= 28);

      if (shouldDismiss) {
        triggerDismiss();
      } else {
        resetTransform();
      }
    };

    sheetEl.addEventListener('touchstart', onTouchStart, { passive: true });
    sheetEl.addEventListener('touchmove', onTouchMove, { passive: false });
    sheetEl.addEventListener('touchend', finishTouch, { passive: true });
    sheetEl.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      sheetEl.removeEventListener('touchstart', onTouchStart);
      sheetEl.removeEventListener('touchmove', onTouchMove);
      sheetEl.removeEventListener('touchend', finishTouch);
      sheetEl.removeEventListener('touchcancel', finishTouch);
    };
  }, [open, triggerDismiss]);

  // Desktop mouse pull-down from the drag handle / header bar
  const handleHeaderMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0 || closingRef.current) return;
    const sheetEl = sheetRef.current;
    if (!sheetEl) return;

    const startY = e.clientY;
    let dragging = false;
    let anchorY = startY;
    let lastY = startY;
    let lastTime = performance.now();
    let velocity = 0;
    let currentOffset = 0;

    const onMouseMove = (moveEvent: MouseEvent) => {
      const dy = moveEvent.clientY - startY;
      if (!dragging) {
        if (dy > 5) {
          dragging = true;
          anchorY = moveEvent.clientY;
        } else {
          return;
        }
      }

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (moveEvent.clientY - lastY) / dt;
      lastY = moveEvent.clientY;
      lastTime = now;

      currentOffset = Math.max(0, moveEvent.clientY - anchorY);
      const sheetHeight = Math.max(240, sheetEl.getBoundingClientRect().height);

      sheetEl.style.transition = 'none';
      sheetEl.style.transform = `translate3d(0, ${currentOffset}px, 0)`;

      if (backdropRef.current) {
        backdropRef.current.style.transition = 'none';
        const nextOpacity = Math.max(0.12, 1 - currentOffset / (sheetHeight * 1.05));
        backdropRef.current.style.opacity = String(nextOpacity);
      }
    };

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);

      if (!dragging) return;
      const sheetHeight = Math.max(240, sheetEl.getBoundingClientRect().height);
      const distanceThreshold = Math.min(100, sheetHeight * 0.24);
      const shouldDismiss =
        currentOffset >= distanceThreshold ||
        (velocity > 0.48 && currentOffset >= 28);

      if (shouldDismiss) {
        triggerDismiss();
      } else {
        sheetEl.style.transition =
          'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)';
        sheetEl.style.transform = 'translate3d(0, 0, 0)';
        if (backdropRef.current) {
          backdropRef.current.style.transition = 'opacity 180ms ease-out';
          backdropRef.current.style.opacity = '1';
        }
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  if (!open) return null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-sm will-change-[opacity]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerDismiss();
        }
      }}
    >
      <div
        ref={sheetRef}
        className="w-full lg:max-w-lg bg-white rounded-t-3xl lg:rounded-2xl border border-[#E3E7DF] max-h-[90vh] flex flex-col shadow-xl will-change-transform"
      >
        {/* Pull-Down Handle & Header Drag Zone (No X button) */}
        <div
          data-sheet-drag-zone="true"
          onMouseDown={handleHeaderMouseDown}
          className="shrink-0 select-none touch-none cursor-grab active:cursor-grabbing border-b border-[#E3E7DF]"
        >
          <div className="pt-3 pb-1.5 flex justify-center">
            <div className="w-11 h-1.5 bg-[#C9D2C4] rounded-full" />
          </div>

          <div className="px-5 pt-1 pb-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-lg font-bold text-[#17201A] leading-snug truncate"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="text-xs text-[#556358] mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>
            {headerRight && (
              <div
                className="shrink-0"
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
              >
                {headerRight}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Body (overscroll-contain prevents browser pull-to-refresh clash) */}
        <div
          ref={bodyRef}
          className="px-5 py-4 overflow-y-auto overscroll-contain flex-1 space-y-4"
        >
          {children}
        </div>

        {/* Pinned Footer */}
        {footer && (
          <div className="px-5 py-3.5 pb-safe border-t border-[#E3E7DF] bg-[#FAFBF9] rounded-b-none lg:rounded-b-2xl shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
