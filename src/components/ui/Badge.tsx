import type { ReactNode } from "react";

export type BadgeVariant = "indigo" | "green" | "amber" | "red" | "neutral";

const badgeStyles: Record<BadgeVariant, string> = {
  indigo: "bg-[#E0E7FF] text-[#2F3FA8]",
  green: "bg-[#DCFCE7] text-[#166534]",
  amber: "bg-[#FEF3C7] text-[#92400E]",
  red: "bg-[#FEE2E2] text-[#B91C1C]",
  neutral: "bg-[#E2E8F0] text-[#334155]",
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
}: {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-medium ${badgeStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function getPosBadgeVariant(title: string): BadgeVariant {
  const normalized = title.trim().toLowerCase();
  if (normalized === "noun" || normalized === "ot") return "indigo";
  if (normalized === "verb" || normalized === "fe'l" || normalized === "fel") {
    return "green";
  }
  if (normalized === "adjective" || normalized === "sifat") return "amber";
  return "neutral";
}

export function getCefrBadgeVariant(level: string): BadgeVariant {
  const normalized = level.trim().toLowerCase();
  if (normalized === "a1" || normalized === "a2") return "green";
  if (normalized === "b1" || normalized === "b2") return "indigo";
  if (normalized === "c1" || normalized === "c2") return "amber";
  return "neutral";
}
