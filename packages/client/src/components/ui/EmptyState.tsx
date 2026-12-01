import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  icon: ElementType;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn("flex flex-col items-center justify-center px-5 py-14 text-center", className)}
      role="status"
    >
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
