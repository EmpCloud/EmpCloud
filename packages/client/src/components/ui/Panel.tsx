import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PanelProps = {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ElementType;
  action?: ReactNode;
  children: ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
};

export function Panel({
  title,
  description,
  icon: Icon,
  action,
  children,
  id,
  className,
  bodyClassName,
}: PanelProps) {
  const hasHeader = title || description || action;

  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm",
        className,
      )}
    >
      {hasHeader && (
        <header className="flex min-h-14 flex-col justify-between gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-3">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
                <Icon aria-hidden="true" className="h-4.5 w-4.5" />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-semibold text-foreground">
                  {title}
                </h2>
              )}
              {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
            </div>
          </div>
          {action && <div className="w-full shrink-0 sm:w-auto">{action}</div>}
        </header>
      )}
      <div className={cn(bodyClassName)}>{children}</div>
    </section>
  );
}
