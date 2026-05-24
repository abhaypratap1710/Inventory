"use client";

import { useState, useEffect, useCallback } from "react";

interface CountdownResult {
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isExpired: boolean;
  percentRemaining: number;
  formatted: string;
}

/**
 * Live countdown timer hook.
 * Given an expiry date, counts down and updates every second.
 */
export function useCountdown(
  expiresAt: string | null,
  totalDurationMs: number = 10 * 60 * 1000 // 10 minutes default
): CountdownResult {
  const calculateTimeLeft = useCallback(() => {
    if (!expiresAt) {
      return { minutes: 0, seconds: 0, totalSeconds: 0, isExpired: true, percentRemaining: 0, formatted: "0:00" };
    }

    const diff = new Date(expiresAt).getTime() - Date.now();

    if (diff <= 0) {
      return { minutes: 0, seconds: 0, totalSeconds: 0, isExpired: true, percentRemaining: 0, formatted: "0:00" };
    }

    const totalSeconds = Math.floor(diff / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const percentRemaining = Math.min(100, (diff / totalDurationMs) * 100);
    const formatted = `${minutes}:${seconds.toString().padStart(2, "0")}`;

    return { minutes, seconds, totalSeconds, isExpired: false, percentRemaining, formatted };
  }, [expiresAt, totalDurationMs]);

  const [state, setState] = useState<CountdownResult>(calculateTimeLeft);

  useEffect(() => {
    if (!expiresAt) return;

    setState(calculateTimeLeft());

    const interval = setInterval(() => {
      const result = calculateTimeLeft();
      setState(result);
      if (result.isExpired) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, calculateTimeLeft]);

  return state;
}
