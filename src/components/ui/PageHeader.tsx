import type { ReactNode } from "react";
import { Button } from "./Button";

interface PageHeaderProps {
  title: string;
  description?: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    visible?: boolean;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
    visible?: boolean;
  };
  extraActions?: ReactNode;
}

export function PageHeader({
  title,
  description,
  primaryAction,
  secondaryAction,
  extraActions,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-[#0F172A] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-[#475569]">{description}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {extraActions}
        {secondaryAction && secondaryAction.visible !== false && (
          <Button variant="secondary" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
        {primaryAction && primaryAction.visible !== false && (
          <Button variant="primary" onClick={primaryAction.onClick}>
            {primaryAction.label}
          </Button>
        )}
      </div>
    </div>
  );
}
