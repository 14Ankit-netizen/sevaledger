import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const THRESHOLD = 64;
const MAX_PULL = 110;
const RESISTANCE = 0.5;
const HOLD = 56;

/**
 * Pull-to-refresh gesture wrapper for touch and mouse.
 * Only engages when the page is already scrolled to the top.
 */
export default function PullToRefresh({ onRefresh, children, className }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const mouseDragging = useRef(false);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  });

  const applyPull = useCallback((value) => {
    pullRef.current = value;
    setPull(value);
  }, []);

  const begin = useCallback((y) => {
    if (refreshingRef.current || window.scrollY > 0) return;
    startY.current = y;
  }, []);

  const move = useCallback(
    (y) => {
      if (startY.current === null) return;
      const distance = y - startY.current;
      if (distance <= 0 || window.scrollY > 0) {
        if (pullRef.current !== 0) applyPull(0);
        return;
      }
      applyPull(Math.min(distance * RESISTANCE, MAX_PULL));
    },
    [applyPull]
  );

  const finish = useCallback(async () => {
    if (startY.current === null) return;
    startY.current = null;
    if (pullRef.current < THRESHOLD) {
      applyPull(0);
      return;
    }
    refreshingRef.current = true;
    setRefreshing(true);
    applyPull(HOLD);
    try {
      await onRefreshRef.current?.();
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
      applyPull(0);
    }
  }, [applyPull]);

  // Mouse drag support (touch is handled by the element's own touch handlers).
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (mouseDragging.current) move(e.clientY);
    };
    const handleMouseUp = () => {
      if (!mouseDragging.current) return;
      mouseDragging.current = false;
      finish();
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [move, finish]);

  const progress = Math.min(pull / THRESHOLD, 1);
  const visible = pull > 0 || refreshing;
  const dragging = startY.current !== null;

  return (
    <div
      className={cn("relative", className)}
      onTouchStart={(e) => begin(e.touches[0].clientY)}
      onTouchMove={(e) => move(e.touches[0].clientY)}
      onTouchEnd={finish}
      onTouchCancel={finish}
      onMouseDown={(e) => {
        mouseDragging.current = true;
        begin(e.clientY);
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center"
        style={{ opacity: visible ? 1 : 0, transition: "opacity 150ms ease-out" }}
        aria-hidden={!visible}
      >
        <div
          className="mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card shadow-sm"
          style={{ transform: `translateY(${pull * 0.4}px)` }}
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
          ) : (
            <ArrowDown
              className="h-4 w-4 text-primary"
              style={{
                transform: `rotate(${progress * 180}deg)`,
                opacity: 0.4 + progress * 0.6,
              }}
            />
          )}
        </div>
      </div>

      <div
        style={{
          transform: `translateY(${pull}px)`,
          transitionDuration: dragging ? "0ms" : "200ms",
          transitionProperty: "transform",
          transitionTimingFunction: "ease-out",
        }}
      >
        {children}
      </div>
    </div>
  );
}