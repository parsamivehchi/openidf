"use client";

import { Share2 } from "lucide-react";
import { useShare } from "@/components/share/ShareProvider";

/**
 * Opens the share sheet. "bar" is the icon button in the top bar; "page" is the labelled button
 * beside a page's own actions.
 */
export function ShareButton({ variant = "page", label = "Share", className = "" }: { variant?: "bar" | "page"; label?: string; className?: string }) {
  const { open } = useShare();
  if (variant === "bar") {
    return (
      <button type="button" onClick={open} title="Share this page, save a summary picture" aria-label="Share this page" className={`sw-tap sw-icon-btn inline-flex ${className}`}>
        <Share2 size={17} aria-hidden />
      </button>
    );
  }
  return (
    <button type="button" onClick={open} className={`oi-btn ${className}`} title="Copy the link, save a summary picture, send it">
      <Share2 size={16} aria-hidden />
      {label}
    </button>
  );
}
