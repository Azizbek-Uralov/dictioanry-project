import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#2F55D4] text-white hover:bg-[#2444B0] disabled:bg-[#2F55D4]/60",
  secondary:
    "border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50 disabled:bg-slate-100",
  danger:
    "bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:bg-[#B91C1C]/60",
  ghost:
    "bg-transparent text-[#475569] hover:bg-slate-100 hover:text-[#0F172A]",
};

export function Button({
  variant = "primary",
  type = "button",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
