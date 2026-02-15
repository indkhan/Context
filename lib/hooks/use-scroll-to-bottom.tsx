import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type ChatStatus = "error" | "submitted" | "streaming" | "ready";
type ScrollMode = "list" | "virtualized";

type UseScrollToBottomOptions = {
  status: ChatStatus;
  scrollTrigger: number;
  bottomThreshold?: number;
  mode?: ScrollMode;
};

type UseScrollToBottomResult = {
  containerRef: RefObject<HTMLDivElement | null>;
  endRef: RefObject<HTMLDivElement | null>;
  isNearBottom: boolean;
  showJumpToLatest: boolean;
  scrollToLatest: () => void;
};

export function useScrollToBottom({
  status,
  scrollTrigger,
  bottomThreshold = 120,
  mode = "list",
}: UseScrollToBottomOptions): UseScrollToBottomResult {
  const containerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const isNearBottomRef = useRef(true);
  const rafIdRef = useRef<number | null>(null);
  const pendingBehaviorRef = useRef<ScrollBehavior>("auto");

  const updateNearBottomState = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    const nextIsNearBottom = distanceFromBottom <= bottomThreshold;

    if (nextIsNearBottom !== isNearBottomRef.current) {
      isNearBottomRef.current = nextIsNearBottom;
      setIsNearBottom(nextIsNearBottom);
    }
  }, [bottomThreshold]);

  const scheduleScrollToLatest = useCallback((behavior: ScrollBehavior) => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    pendingBehaviorRef.current = behavior;

    if (rafIdRef.current !== null) {
      return;
    }

    rafIdRef.current = requestAnimationFrame(() => {
      rafIdRef.current = null;
      const targetContainer = containerRef.current;
      if (!targetContainer) {
        return;
      }

      targetContainer.scrollTo({
        top: targetContainer.scrollHeight,
        behavior: pendingBehaviorRef.current,
      });
    });
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    updateNearBottomState();

    const onScroll = () => {
      updateNearBottomState();
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [updateNearBottomState]);

  useEffect(() => {
    if (!isNearBottomRef.current) {
      return;
    }

    scheduleScrollToLatest(status === "streaming" ? "auto" : "smooth");
  }, [mode, scheduleScrollToLatest, scrollTrigger, status]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const scrollToLatest = useCallback(() => {
    isNearBottomRef.current = true;
    setIsNearBottom(true);
    scheduleScrollToLatest("smooth");
  }, [scheduleScrollToLatest]);

  return {
    containerRef,
    endRef,
    isNearBottom,
    showJumpToLatest: !isNearBottom,
    scrollToLatest,
  };
}
