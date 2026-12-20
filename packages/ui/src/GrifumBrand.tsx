import React from "react";

export interface GrifumMarkProps {
  size?: number;
  className?: string;
}

/**
 * Grifum refractive crystal Griffin brandmark with lifted alpha channel for dark and paper surfaces.
 */
export function GrifumMark({ size = 32, className = "" }: GrifumMarkProps) {
  const px = size <= 32 ? 64 : size <= 64 ? 128 : 256;
  const src = `/images/grifum-logo-alpha-${px}.webp`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={`shrink-0 select-none ${className}`}
    />
  );
}

export interface GrifumWordmarkProps {
  size?: "sm" | "md" | "lg";
  markSize?: number;
  subtitle?: string;
  className?: string;
}

/** Inline lockup: Griffin mark beside the Title Case wordmark, never stacked above a headline. */
export function GrifumWordmark({
  size = "md",
  markSize,
  subtitle,
  className = "",
}: GrifumWordmarkProps) {
  const resolvedMark = markSize ?? (size === "sm" ? 28 : size === "lg" ? 36 : 30);
  const textCls = size === "sm" ? "text-[17px]" : size === "lg" ? "text-[21px]" : "text-[18px]";
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <GrifumMark size={resolvedMark} />
      <span className="flex flex-col leading-none">
        <span className={`${textCls} font-medium tracking-[-0.02em] text-fg`}>Grifum</span>
        {subtitle ? <span className="mt-1.5 text-[12px] text-fg-3">{subtitle}</span> : null}
      </span>
    </span>
  );
}
