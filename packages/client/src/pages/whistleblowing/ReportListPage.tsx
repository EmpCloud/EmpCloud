import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePermissions } from "@/lib/use-permissions";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { showToast } from "@/components/ui/Toast";
import { useTranslation } from "react-i18next";
import api from "@/api/client";
import { Link } from "react-router-dom";
import { FileSearch, Filter, Loader2, RotateCcw, Search, ShieldAlert, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPanel, PageShell, SurfacePanel } from "@/components/ui/PagePattern";

const STATUS_BADGE: Record<string, string> = {
  submitted: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  under_investigation: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  escalated: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
  resolved: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300",
  dismissed: "bg-muted text-muted-foreground",
  closed: "bg-muted text-muted-foreground",
};

const SEVERITY_BADGE: Record<string, string> = {
  low: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  medium: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  high: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
  critical: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300",
};

const STATUSES = ["submitted", "under_investigation", "escalated", "resolved", "dismissed", "closed"];
const CATEGORIES = [
  "fraud", "corruption", "harassment", "discrimination", "safety_violation",
  "data_breach", "financial_misconduct", "environmental", "retaliation", "other",
];
const SEVERITIES = ["low", "medium", "high", "critical"];

export default function ReportListPage() {
  const { t, i18n } = useTranslation();
  const { has } = usePermissions();
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; caseNumber: string } | null>(null);
  const queryClient = useQueryClient();
  const removeReport = useMutation({
    mutationFn: (id: number) => api.delete(`/whistleblowing/reports/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["whistleblowing-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["whistleblowing-reports"] });
      setDeleteTarget(null);
      showToast("success", "Report deleted");
    },
    onError: (error: any) => showToast("error", error?.response?.data?.error?.message || "Unable to delete report"),
  });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["whistleblowing-reports", page, statusFilter, categoryFilter, severityFilter, search],
    queryFn: () =>
      api
        .get("/whistleblowing/reports", {
          params: {
            page,
            per_page: 20,
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(categoryFilter ? { category: categoryFilter } : {}),
            ...(severityFilter ? { severity: severityFilter } : {}),
            ...(search ? { search } : {}),
          },
        })
        .then((r) => r.data),
  });

  const reports = data?.data || [];
  const meta = data?.meta;
  const activeFilterCount = [statusFilter, categoryFilter, severityFilter, search].filter(Boolean).length;
  const searchPlaceholder = t("whistleblowing.reports.search").replace("...", "\u2026");

  const submitSearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const resetFilters = () => {
    setStatusFilter("");
    setCategoryFilter("");
    setSeverityFilter("");
    setSearch("");
    setSearchInput("");
    setPage(1);
  };

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
      year: "numeric",
      month: "short",
      day: "2-digit",
    }).format(new Date(value));

  return (
    <PageShell>
      <PageHeader
        title={t("whistleblowing.reports.title")}
        icon={ShieldAlert}
        size="prominent"
        meta={
          <>
            <span className="rounded-full border border-border bg-card px-2.5 py-1 font-medium">
              {meta?.total ?? reports.length} {t("nav.allReports")}
            </span>
            {activeFilterCount > 0 && (
              <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 font-medium text-brand-700 dark:border-brand-900/60 dark:bg-brand-950/40 dark:text-brand-300">
                {activeFilterCount} {t("whistleblowing.reports.filters").replace(":", "")}
              </span>
            )}
          </>
        }
      />

      {/* Filters */}
      <FilterPanel aria-label={t("whistleblowing.reports.filters")}>
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Filter aria-hidden="true" className="h-4 w-4 text-brand-600" />
          <span>{t("whistleblowing.reports.filters").replace(":", "")}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(150px,0.8fr)_minmax(170px,1fr)_minmax(150px,0.8fr)_minmax(280px,1.6fr)_auto]">
          <label className="sr-only" htmlFor="report-status-filter">{t("whistleblowing.reports.allStatuses")}</label>
          <select
            id="report-status-filter"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="">{t("whistleblowing.reports.allStatuses")}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{t(`whistleblowing.reports.status.${s}`)}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="report-category-filter">{t("whistleblowing.reports.allCategories")}</label>
          <select
            id="report-category-filter"
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="">{t("whistleblowing.reports.allCategories")}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`whistleblowing.reports.category.${c}`)}</option>
            ))}
          </select>
          <label className="sr-only" htmlFor="report-severity-filter">{t("whistleblowing.reports.allSeverities")}</label>
          <select
            id="report-severity-filter"
            value={severityFilter}
            onChange={(e) => { setSeverityFilter(e.target.value); setPage(1); }}
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <option value="">{t("whistleblowing.reports.allSeverities")}</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{t(`whistleblowing.reports.severity.${s}`)}</option>
            ))}
          </select>
          <form
            className="flex min-w-0 gap-2 sm:col-span-2 xl:col-span-1"
            onSubmit={(event) => { event.preventDefault(); submitSearch(); }}
          >
            <label className="sr-only" htmlFor="report-search">{searchPlaceholder}</label>
            <div className="relative min-w-0 flex-1">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                id="report-search"
                name="report-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={searchPlaceholder}
                autoComplete="off"
                className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              />
            </div>
            <button
              type="submit"
              aria-label={searchPlaceholder}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-brand-600 px-3 text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <Search aria-hidden="true" className="h-4 w-4" />
            </button>
          </form>
          <button
            type="button"
            onClick={resetFilters}
            disabled={activeFilterCount === 0 && !searchInput}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t("common.reset", { defaultValue: "Reset" })}
          </button>
        </div>
      </FilterPanel>

      {/* Table */}
      <SurfacePanel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
              <FileSearch className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-foreground">{t("whistleblowing.reports.title")}</h2>
              <p className="text-xs text-muted-foreground tabular-nums">{meta?.total ?? reports.length} {t("nav.allReports")}</p>
            </div>
          </div>
        </div>
        {isLoading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3" role="status" aria-live="polite">
            <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-brand-600 motion-reduce:animate-none" />
            <p className="text-sm text-muted-foreground">{t("common.loading", { defaultValue: "Loading\u2026" })}</p>
          </div>
        ) : reports.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="bg-muted text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colCase")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colCategory")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colSeverity")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colSubject")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colAnonymous")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colInvestigator")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colStatus")}</th>
                  <th className="px-4 py-2.5 text-left">{t("whistleblowing.reports.colDate")}</th>
                  {has("whistleblowing:manage") && <th className="px-4 py-2.5 text-left">{t("common.actions")}</th>}
                </tr>
                </thead>
                <tbody className="divide-y">
                {reports.map((r: any) => (
                  <tr key={r.id} className="hover:bg-muted/50 transition-colors duration-150">
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/whistleblowing/reports/${r.id}`}
                        translate="no"
                        className="rounded-sm font-mono text-[13px] tabular-nums text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400"
                      >
                        {r.case_number}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-muted-foreground">
                      {t(`whistleblowing.reports.category.${r.category}`, { defaultValue: r.category.replace(/_/g, " ") })}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${SEVERITY_BADGE[r.severity] || ""}`}>
                        {t(`whistleblowing.reports.severity.${r.severity}`, { defaultValue: r.severity })}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-[13px] font-medium text-foreground" title={r.subject}>{r.subject}</td>
                    <td className="px-4 py-2.5 text-[13px]">
                      {r.is_anonymous ? (
                        <span className="text-green-600 dark:text-green-400 font-medium">{t("whistleblowing.reports.yes")}</span>
                      ) : (
                        <span className="text-muted-foreground">{t("whistleblowing.reports.no")}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-muted-foreground">
                      {r.investigator_name || <span className="text-muted-foreground">{t("whistleblowing.reports.unassigned")}</span>}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${STATUS_BADGE[r.status] || ""}`}>
                        {t(`whistleblowing.reports.status.${r.status}`, { defaultValue: r.status.replace(/_/g, " ") })}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-[13px] text-muted-foreground">
                      <time dateTime={r.created_at} className="tabular-nums">{formatDate(r.created_at)}</time>
                    </td>
                    {has("whistleblowing:manage") && <td className="px-4 py-2.5"><button type="button" onClick={() => setDeleteTarget({ id: r.id, caseNumber: r.case_number })} aria-label={`Delete report ${r.case_number}`} className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"><Trash2 aria-hidden="true" className="h-4 w-4" /></button></td>}
                  </tr>
                ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {meta && meta.total_pages > 1 && (
              <div className="flex items-center justify-between px-4 py-2.5 border-t bg-muted">
                <p className="text-[13px] text-muted-foreground">
                  {t("whistleblowing.reports.pageOf", { page: meta.page, total_pages: meta.total_pages, total: meta.total })}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                    className="min-h-9 rounded-md border bg-card px-3 text-[13px] font-medium transition-colors duration-150 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {t("whistleblowing.reports.previous")}
                  </button>
                  <button
                    onClick={() => setPage(page + 1)}
                    disabled={page >= meta.total_pages}
                    className="min-h-9 rounded-md border bg-card px-3 text-[13px] font-medium transition-colors duration-150 hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {t("whistleblowing.reports.next")}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 py-12 text-center">
            <span aria-hidden="true" className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <FileSearch className="h-6 w-6" />
            </span>
            <h2 className="text-base font-semibold text-foreground">{t("whistleblowing.reports.noReports")}</h2>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                {t("common.reset", { defaultValue: "Reset" })}
              </button>
            )}
          </div>
        )}
      </SurfacePanel>
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete report?" description={`Report ${deleteTarget?.caseNumber || ""} and its updates will be permanently deleted.`} confirmText="Delete" variant="danger" loading={removeReport.isPending} onConfirm={() => { if (deleteTarget) removeReport.mutate(deleteTarget.id); }} onCancel={() => { if (!removeReport.isPending) setDeleteTarget(null); }} />
    </PageShell>
  );
}
