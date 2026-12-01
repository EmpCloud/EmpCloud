import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle,
  Clock,
  FileSearch,
  FileText,
  Loader2,
  Search,
  XCircle,
} from "lucide-react";
import api from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";

// Status to colour and icon. Labels come from the reports i18n catalogue.
const STATUS_CONFIG: Record<string, { color: string; icon: typeof Clock }> = {
  submitted: { color: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300", icon: Clock },
  under_investigation: { color: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300", icon: Search },
  escalated: { color: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300", icon: ArrowUpRight },
  resolved: { color: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300", icon: CheckCircle },
  dismissed: { color: "bg-muted text-muted-foreground", icon: XCircle },
  closed: { color: "bg-muted text-muted-foreground", icon: CheckCircle },
};

const SEVERITY_BADGE: Record<string, string> = {
  low: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  medium: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  high: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
  critical: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300",
};

export default function TrackReportPage() {
  const { t, i18n } = useTranslation();
  const [caseNumber, setCaseNumber] = useState("");
  const [searchCase, setSearchCase] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["whistleblowing-lookup", searchCase],
    queryFn: () => api.get(`/whistleblowing/reports/lookup/${searchCase}`).then((response) => response.data.data),
    enabled: !!searchCase,
  });

  const handleSearch = () => {
    if (caseNumber.trim()) {
      setSearchCase(caseNumber.trim().toUpperCase());
    }
  };

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    }).format(new Date(value));

  const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));

  return (
    <PageShell>
      <PageHeader
        title={t("whistleblowing.track.title")}
        description={t("whistleblowing.track.subtitle")}
        icon={FileText}
        size="prominent"
      />

      <SurfacePanel className="relative overflow-hidden">
        <span aria-hidden="true" className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-50 dark:bg-brand-950/20" />
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_240px] lg:items-center">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSearch();
            }}
            className="min-w-0"
          >
            <label htmlFor="whistleblowing-case-number" className="mb-2 block text-sm font-semibold text-foreground">
              {t("whistleblowing.track.caseNumber")}
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <FileSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="whistleblowing-case-number"
                  name="case-number"
                  type="text"
                  value={caseNumber}
                  onChange={(event) => setCaseNumber(event.target.value)}
                  placeholder={t("whistleblowing.track.placeholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby="case-number-help"
                  className="min-h-12 w-full rounded-lg border border-border bg-background py-3 pl-12 pr-4 font-mono text-base tabular-nums text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                />
              </div>
              <button
                type="submit"
                disabled={!caseNumber.trim() || isLoading}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                {isLoading ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Search aria-hidden="true" className="h-4 w-4" />
                )}
                {t("whistleblowing.track.lookup")}
              </button>
            </div>
            <p id="case-number-help" className="mt-2 text-xs text-muted-foreground">
              {t("whistleblowing.track.subtitle")}
            </p>
          </form>

          <div className="flex items-center gap-4 rounded-xl border border-brand-100 bg-brand-50/80 p-4 dark:border-brand-900/50 dark:bg-brand-950/30">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-brand-600 shadow-sm dark:text-brand-300">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">{t("whistleblowing.track.caseNumber")}</p>
              <p translate="no" className="mt-1 truncate font-mono text-sm font-semibold tabular-nums text-foreground">
                {t("whistleblowing.track.placeholder").replace(/^e\.g\.\s*/i, "")}
              </p>
            </div>
          </div>
        </div>
      </SurfacePanel>

      {isLoading && (
        <SurfacePanel className="flex min-h-56 flex-col items-center justify-center gap-3 p-8 text-center" role="status" aria-live="polite">
          <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-brand-600 motion-reduce:animate-none" />
          <p className="text-sm text-muted-foreground">{t("whistleblowing.track.lookingUp").replace("...", "\u2026")}</p>
        </SurfacePanel>
      )}

      {isError && (
        <div role="alert" aria-live="polite" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/70 dark:bg-red-950/60">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{t("whistleblowing.track.notFound")}</h2>
            <p className="mt-1 break-words text-sm text-red-600 dark:text-red-400">
              {t("whistleblowing.track.notFoundDetail", { caseNumber: searchCase })}
            </p>
          </div>
        </div>
      )}

      {data && (
        <SurfacePanel aria-live="polite">
          <div className="border-b border-border bg-muted/40 p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("whistleblowing.track.caseNumber")}</p>
                <p translate="no" className="mt-1 truncate font-mono text-xl font-bold tabular-nums text-foreground">{data.case_number}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-3 py-1 text-[11px] font-medium ${SEVERITY_BADGE[data.severity] || ""}`}>
                  {t(`whistleblowing.reports.severity.${data.severity}`, { defaultValue: data.severity })}
                </span>
                {(() => {
                  const statusConfig = STATUS_CONFIG[data.status];
                  if (!statusConfig) return null;
                  const StatusIcon = statusConfig.icon;
                  return (
                    <span className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium ${statusConfig.color}`}>
                      <StatusIcon aria-hidden="true" className="h-4 w-4" />
                      {t(`whistleblowing.reports.status.${data.status}`, { defaultValue: data.status })}
                    </span>
                  );
                })()}
              </div>
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("whistleblowing.track.category")}</p>
              <p className="mt-1 truncate font-medium text-foreground">
                {t(`whistleblowing.reports.category.${data.category}`, { defaultValue: data.category?.replace(/_/g, " ") })}
              </p>
            </div>
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("whistleblowing.track.subject")}</p>
              <p className="mt-1 break-words font-medium text-foreground">{data.subject}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("whistleblowing.track.submitted")}</p>
              <time dateTime={data.created_at} className="mt-1 block tabular-nums text-foreground">{formatDate(data.created_at)}</time>
            </div>
            {data.resolved_at && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("whistleblowing.track.resolved")}</p>
                <time dateTime={data.resolved_at} className="mt-1 block tabular-nums text-foreground">{formatDate(data.resolved_at)}</time>
              </div>
            )}
          </div>

          {data.updates && data.updates.length > 0 && (
            <div className="border-t border-border p-5">
              <h2 className="mb-5 text-base font-semibold text-foreground">{t("whistleblowing.track.updates")}</h2>
              <div className="space-y-4">
                {data.updates.map((update: { id: number; update_type: string; content: string; created_at: string }) => (
                  <div key={update.id} className="group relative flex gap-4 pb-4 last:pb-0">
                    <div aria-hidden="true" className="relative flex shrink-0 justify-center">
                      <span className="mt-1.5 h-3 w-3 rounded-full border-2 border-card bg-brand-500 ring-2 ring-brand-100 dark:ring-brand-900/60" />
                      <span className="absolute bottom-[-16px] top-5 w-px bg-border group-last:hidden" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm text-foreground">{update.content}</p>
                      <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                        <time dateTime={update.created_at}>{formatDateTime(update.created_at)}</time> &middot;{" "}
                        <span className="capitalize">{update.update_type.replace(/_/g, " ")}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SurfacePanel>
      )}
    </PageShell>
  );
}
