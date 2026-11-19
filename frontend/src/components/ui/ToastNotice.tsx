"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

type ToastNoticeProps = {
  message: string;
  tone?: "error" | "success" | "info";
  onClose: () => void;
  duration?: number;
};

export function ToastNotice({
  message,
  tone = "error",
  onClose,
  duration = 4200,
}: ToastNoticeProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [message, duration, onClose]);

  const toneClass =
    tone === "success"
      ? "toast-notice--success"
      : tone === "info"
        ? "toast-notice--info"
        : "toast-notice--error";
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          key={message}
          role={tone === "error" ? "alert" : "status"}
          aria-live={tone === "error" ? "assertive" : "polite"}
          className={`toast-notice ${toneClass}`}
          initial={{ opacity: 0, y: -12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <span className="toast-notice__mark" aria-hidden="true">
            {tone === "error" ? "!" : tone === "success" ? "✓" : "i"}
          </span>
          <p>{message}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
