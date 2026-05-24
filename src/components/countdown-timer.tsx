"use client";

import { useCountdown } from "@/hooks/use-countdown";
import { Clock, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface CountdownTimerProps {
  expiresAt: string;
  className?: string;
}

export function CountdownTimer({ expiresAt, className }: CountdownTimerProps) {
  const countdown = useCountdown(expiresAt);

  const urgency =
    countdown.totalSeconds <= 60
      ? "critical"
      : countdown.totalSeconds <= 180
      ? "warning"
      : "normal";

  return (
    <div className={cn("space-y-2", className)}>
      {/* Timer display */}
      <div
        className={cn(
          "flex items-center gap-2 px-4 py-3 rounded-xl border font-mono font-bold text-2xl transition-colors",
          countdown.isExpired
            ? "bg-red-500/10 border-red-500/30 text-red-400"
            : urgency === "critical"
            ? "bg-red-500/10 border-red-500/30 text-red-400 animate-pulse"
            : urgency === "warning"
            ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
            : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
        )}
      >
        {urgency === "critical" || countdown.isExpired ? (
          <AlertTriangle className="h-6 w-6 flex-shrink-0" />
        ) : (
          <Clock className="h-6 w-6 flex-shrink-0" />
        )}
        {countdown.isExpired ? "EXPIRED" : countdown.formatted}
      </div>

      {/* Progress bar */}
      {!countdown.isExpired && (
        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-1000",
              urgency === "critical"
                ? "bg-red-500"
                : urgency === "warning"
                ? "bg-amber-500"
                : "bg-emerald-500"
            )}
            style={{ width: `${countdown.percentRemaining}%` }}
          />
        </div>
      )}

      <p className="text-xs text-muted-foreground text-center">
        {countdown.isExpired
          ? "This reservation has expired. Stock has been released."
          : urgency === "critical"
          ? "⚠️ Hurry! Time is almost up."
          : "Time remaining to complete your purchase"}
      </p>
    </div>
  );
}
