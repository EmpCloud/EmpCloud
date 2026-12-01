import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  meta?: ReactNode;
  backLink?: {
    to: string;
    label: string;
  };
  className?: string;
  /** Use the prominent treatment for primary module screens. */
  size?: "default" | "prominent";
};

export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  meta,
  backLink,
  className,
  size = "default",
}: PageHeaderProps) {
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        {backLink && (
          <Link
            to={backLink.to}
            className="mb-2 inline-flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {backLink.label}
          </Link>
        )}
        <div className={cn("flex min-w-0 items-start", size === "prominent" ? "gap-4" : "gap-3")}>
          {Icon && (
            <span
              aria-hidden="true"
              className={cn(
                "flex shrink-0 items-center justify-center border border-brand-100 bg-brand-50 text-brand-600 dark:border-brand-900/60 dark:bg-brand-950/40 dark:text-brand-300",
                size === "prominent" ? "h-14 w-14 rounded-2xl" : "h-10 w-10 rounded-lg",
              )}
            >
              <Icon className={cn(size === "prominent" ? "h-7 w-7" : "h-5 w-5")} />
            </span>
          )}
          <div className="min-w-0">
            <h1 className={cn("text-balance font-semibold tracking-tight text-foreground", size === "prominent" ? "text-2xl" : "text-xl")}>{title}</h1>
            {description && <p className={cn("text-pretty text-muted-foreground", size === "prominent" ? "mt-1 text-sm" : "mt-0.5 text-[13px]")}>{description}</p>}
            {meta && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">{meta}</div>}
          </div>
        </div>
      </div>
      {actions && <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div>}
    </header>
  );
}
