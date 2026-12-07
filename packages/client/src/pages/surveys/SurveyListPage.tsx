import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  Archive,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  ClipboardList,
  Eye,
  FileEdit,
  FileText,
  Layers3,
  ListFilter,
  LogOut,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import api from "@/api/client";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { usePermissions } from "@/lib/use-permissions";
import { PageHeader } from "@/components/ui/PageHeader";
import { showToast } from "@/components/ui/Toast";
import {
  FilterPanel,
  PageShell,
  StatGrid,
  SurfacePanel,
} from "@/components/ui/PagePattern";
import { cn } from "@/lib/utils";

type SurveyStatus = "draft" | "active" | "closed" | "archived";
type SurveyType = "pulse" | "enps" | "engagement" | "custom" | "onboarding" | "exit_survey";
type DateFilter = "" | "current" | "upcoming" | "ended" | "unscheduled";

type Survey = {
  id: number;
  title: string;
  description?: string | null;
  type: SurveyType;
  status: SurveyStatus;
  is_anonymous: boolean;
  response_count: number;
  start_date?: string | null;
  end_date?: string | null;
  created_at: string;
};

type PaginationMeta = {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
};

type SurveyListResponse = {
  data: Survey[];
  meta: PaginationMeta;
};

type SurveyDashboardData = {
  active_count: number;
  total_count: number;
  total_responses: number;
  avg_response_rate: number;
};

const STATUS_BADGE: Record<SurveyStatus, string> = {
  draft: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  closed: "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300",
  archived: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const TYPE_BADGE: Record<SurveyType, string> = {
  pulse: "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300",
  enps: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  engagement: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
  custom: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  onboarding: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  exit_survey: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
};

const TYPE_ICON: Record<SurveyType, typeof Activity> = {
  pulse: Activity,
  enps: TrendingUp,
  engagement: Users,
  custom: FileText,
  onboarding: UserPlus,
  exit_survey: LogOut,
};

const TYPE_ICON_STYLE: Record<SurveyType, string> = {
  pulse: "bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-300",
  enps: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300",
  engagement: "bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300",
  custom: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  onboarding: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  exit_survey: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300",
};

const PAGE_SIZE_OPTIONS = [8, 10, 25, 50];

const METRIC_TONES = {
  brand: {
    card: "border-blue-200 bg-gradient-to-br from-blue-50/75 via-card to-blue-50/45 dark:border-blue-900/50 dark:from-blue-950/35 dark:via-card dark:to-blue-950/20",
    icon: "bg-blue-100 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300",
    barColor: "#93c5fd",
  },
  success: {
    card: "border-emerald-200 bg-gradient-to-br from-emerald-50/75 via-card to-emerald-50/45 dark:border-emerald-900/50 dark:from-emerald-950/35 dark:via-card dark:to-emerald-950/20",
    icon: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    barColor: "#6ee7b7",
  },
  warning: {
    card: "border-amber-200 bg-gradient-to-br from-amber-50/75 via-card to-amber-50/45 dark:border-amber-900/50 dark:from-amber-950/35 dark:via-card dark:to-amber-950/20",
    icon: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
    barColor: "#fcd34d",
  },
  violet: {
    card: "border-violet-200 bg-gradient-to-br from-violet-50/75 via-card to-violet-50/45 dark:border-violet-900/50 dark:from-violet-950/35 dark:via-card dark:to-violet-950/20",
    icon: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
    barColor: "#c4b5fd",
  },
} as const;

function SurveyMetricCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Activity;
  label: React.ReactNode;
  value: React.ReactNode;
  tone: keyof typeof METRIC_TONES;
}) {
  const styles = METRIC_TONES[tone];

  return (
    <section className={cn("relative min-h-[96px] overflow-hidden rounded-xl border p-4 shadow-sm", styles.card)}>
      <div className="relative z-10 flex min-w-0 items-center gap-4">
        <span aria-hidden="true" className={cn("inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", styles.icon)}>
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-slate-700 dark:text-slate-200">{label}</p>
          <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-foreground">{value}</p>
        </div>
      </div>
      <span aria-hidden="true" className="absolute bottom-4 right-5 flex h-7 items-end gap-1 opacity-80">
        {[9, 14, 20, 27].map((height) => (
          <span
            key={height}
            className="w-1.5 rounded-t-sm"
            style={{ height, backgroundColor: styles.barColor }}
          />
        ))}
      </span>
    </section>
  );
}

function surveyDateKey(value?: string | null) {
  if (!value) return null;
  const directMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (directMatch) return `${directMatch[1]}-${directMatch[2]}-${directMatch[3]}`;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localTodayKey() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatSurveyDate(value: string | null | undefined, locale: string) {
  const key = surveyDateKey(value);
  if (!key) return null;
  const [year, month, day] = key.split("-").map(Number);
  const displayLocale = locale.toLowerCase().startsWith("en") ? "en-GB" : locale;
  return new Intl.DateTimeFormat(displayLocale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function SurveyStatusBadge({ status, label }: { status: SurveyStatus; label: string }) {
  const Icon = status === "active" ? CheckCircle2 : status === "closed" ? Archive : FileEdit;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold", STATUS_BADGE[status])}>
      <Icon aria-hidden="true" className="h-3 w-3" />
      {label}
    </span>
  );
}

async function fetchAllSurveys(status: string, type: string) {
  const params = {
    page: 1,
    per_page: 100,
    ...(status ? { status } : {}),
    ...(type ? { type } : {}),
  };
  const firstResponse = await api.get<SurveyListResponse>("/surveys", { params });
  const first = firstResponse.data;
  const pageCount = Math.max(1, first.meta?.total_pages ?? 1);

  if (pageCount === 1) return first.data ?? [];

  const combined = [...(first.data ?? [])];
  for (let page = 2; page <= pageCount; page += 1) {
    const response = await api.get<SurveyListResponse>("/surveys", { params: { ...params, page } });
    combined.push(...(response.data.data ?? []));
  }

  return Array.from(new Map(combined.map((survey) => [survey.id, survey])).values());
}

function PaginationButton({
  children,
  active = false,
  disabled = false,
  label,
  onClick,
}: {
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={active ? "page" : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-40",
        active
          ? "border-brand-600 bg-brand-600 text-white shadow-sm"
          : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export default function SurveyListPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const initialStatus = (() => {
    const raw = searchParams.get("status") ?? "";
    return ["draft", "active", "closed", "archived"].includes(raw) ? raw : "";
  })();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const { has } = usePermissions();
  const [deleteSurveyId, setDeleteSurveyId] = useState<number | null>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const surveyQuery = useQuery<Survey[]>({
    queryKey: ["surveys", "list", statusFilter, typeFilter],
    queryFn: () => fetchAllSurveys(statusFilter, typeFilter),
  });

  const dashboardQuery = useQuery<SurveyDashboardData>({
    queryKey: ["survey-dashboard"],
    queryFn: () => api.get("/surveys/dashboard").then((response) => response.data.data),
    retry: false,
  });

  const invalidateSurveyData = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["surveys"] }),
      qc.invalidateQueries({ queryKey: ["survey-dashboard"] }),
    ]);
  };

  const publishMutation = useMutation({
    mutationFn: (id: number) => api.post(`/surveys/${id}/publish`),
    onSuccess: async () => {
      showToast("success", t("surveys.list.publishSuccess", { defaultValue: "Survey published successfully." }));
      await invalidateSurveyData();
    },
    onError: () => showToast("error", t("surveys.list.publishError", { defaultValue: "Could not publish the survey." })),
  });

  const closeMutation = useMutation({
    mutationFn: (id: number) => api.post(`/surveys/${id}/close`),
    onSuccess: async () => {
      showToast("success", t("surveys.list.closeSuccess", { defaultValue: "Survey closed successfully." }));
      await invalidateSurveyData();
    },
    onError: () => showToast("error", t("surveys.list.closeError", { defaultValue: "Could not close the survey." })),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/surveys/${id}`),
    onSuccess: async () => {
      setDeleteSurveyId(null);
      showToast("success", t("surveys.list.deleteSuccess", { defaultValue: "Survey deleted successfully." }));
      await invalidateSurveyData();
    },
    onError: () => showToast("error", t("surveys.list.deleteError", { defaultValue: "Could not delete the survey." })),
  });

  const surveys = surveyQuery.data ?? [];
  const filteredSurveys = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    const today = localTodayKey();

    return surveys.filter((survey) => {
      const matchesSearch =
        !query ||
        survey.title.toLocaleLowerCase(locale).includes(query) ||
        (survey.description ?? "").toLocaleLowerCase(locale).includes(query);
      if (!matchesSearch) return false;

      if (!dateFilter) return true;
      const start = surveyDateKey(survey.start_date);
      const end = surveyDateKey(survey.end_date);
      if (dateFilter === "unscheduled") return !start && !end;
      if (dateFilter === "upcoming") return Boolean(start && start > today);
      if (dateFilter === "ended") return Boolean(end && end < today);
      return Boolean((!start || start <= today) && (!end || end >= today) && (start || end));
    });
  }, [dateFilter, locale, search, surveys]);

  const totalPages = Math.max(1, Math.ceil(filteredSurveys.length / pageSize));
  const startIndex = (page - 1) * pageSize;
  const visibleSurveys = filteredSurveys.slice(startIndex, startIndex + pageSize);
  const rangeStart = filteredSurveys.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, filteredSurveys.length);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  useEffect(() => {
    const knownIds = new Set(surveys.map((survey) => survey.id));
    setSelectedIds((current) => new Set(Array.from(current).filter((id) => knownIds.has(id))));
  }, [surveys]);

  const visibleIds = visibleSurveys.map((survey) => survey.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [allVisibleSelected, someVisibleSelected]);

  const selectVisible = (selected: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      visibleIds.forEach((id) => (selected ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setTypeFilter("");
    setDateFilter("");
    setPage(1);
  };

  const dashboard = dashboardQuery.data;
  const dashboardFallback = dashboardQuery.isPending ? "..." : "—";
  const totalSurveys = dashboard?.total_count ?? dashboardFallback;
  const activeSurveys = dashboard?.active_count ?? dashboardFallback;
  const totalResponses = dashboard?.total_responses ?? dashboardFallback;
  const avgResponseRate = dashboard ? `${Math.round(dashboard.avg_response_rate)}%` : dashboardFallback;

  const pageNumbers = useMemo<(number | "ellipsis")[]>(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
    const numbers: (number | "ellipsis")[] = [1];
    if (page > 3) numbers.push("ellipsis");
    for (let candidate = Math.max(2, page - 1); candidate <= Math.min(totalPages - 1, page + 1); candidate += 1) {
      numbers.push(candidate);
    }
    if (page < totalPages - 2) numbers.push("ellipsis");
    numbers.push(totalPages);
    return numbers;
  }, [page, totalPages]);

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={ClipboardList}
        title={t("surveys.list.title")}
        description={t("surveys.list.subtitle")}
        actions={
          <Link
            to="/surveys/builder"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("surveys.list.new")}
          </Link>
        }
      />

      <StatGrid>
        <SurveyMetricCard
          icon={ClipboardList}
          label={t("surveyDashboard.totalSurveys")}
          value={totalSurveys}
          tone="brand"
        />
        <SurveyMetricCard
          icon={CirclePlay}
          label={t("surveyDashboard.activeSurveys")}
          value={activeSurveys}
          tone="success"
        />
        <SurveyMetricCard
          icon={Users}
          label={t("surveyDashboard.totalResponses")}
          value={totalResponses}
          tone="warning"
        />
        <SurveyMetricCard
          icon={BarChart3}
          label={t("surveyDashboard.avgResponseRate")}
          value={avgResponseRate}
          tone="violet"
        />
      </StatGrid>

      <FilterPanel className="p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">
              {t("surveys.list.searchPlaceholder", { defaultValue: "Search surveys by title or keyword..." })}
            </span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t("surveys.list.searchPlaceholder", { defaultValue: "Search surveys by title or keyword..." })}
              className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950"
            />
          </label>

          <label className="relative block lg:w-[170px] lg:shrink-0">
            <span className="sr-only">{t("surveys.list.allStatuses")}</span>
            <ListFilter aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-9 text-[13px] font-medium text-foreground outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950"
            >
              <option value="">{t("surveys.list.allStatuses")}</option>
              <option value="draft">{t("surveys.list.status.draft")}</option>
              <option value="active">{t("surveys.list.status.active")}</option>
              <option value="closed">{t("surveys.list.status.closed")}</option>
              <option value="archived">{t("surveys.list.status.archived")}</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </label>

          <label className="relative block lg:w-[170px] lg:shrink-0">
            <span className="sr-only">{t("surveys.list.allTypes")}</span>
            <Layers3 aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-9 text-[13px] font-medium text-foreground outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950"
            >
              <option value="">{t("surveys.list.allTypes")}</option>
              <option value="pulse">{t("surveys.list.type.pulse")}</option>
              <option value="enps">{t("surveys.list.type.enps")}</option>
              <option value="engagement">{t("surveys.list.type.engagement")}</option>
              <option value="custom">{t("surveys.list.type.custom")}</option>
              <option value="onboarding">{t("surveys.list.type.onboarding")}</option>
              <option value="exit_survey">{t("surveys.list.type.exit_survey")}</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </label>

          <label className="relative block lg:w-[170px] lg:shrink-0">
            <span className="sr-only">{t("surveys.list.allDates", { defaultValue: "All Dates" })}</span>
            <CalendarDays aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <select
              value={dateFilter}
              onChange={(event) => {
                setDateFilter(event.target.value as DateFilter);
                setPage(1);
              }}
              className="h-11 w-full appearance-none rounded-lg border border-border bg-background pl-9 pr-9 text-[13px] font-medium text-foreground outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 dark:focus:ring-brand-950"
            >
              <option value="">{t("surveys.list.allDates", { defaultValue: "All Dates" })}</option>
              <option value="current">{t("surveys.list.currentDates", { defaultValue: "Currently running" })}</option>
              <option value="upcoming">{t("surveys.list.upcomingDates", { defaultValue: "Upcoming" })}</option>
              <option value="ended">{t("surveys.list.endedDates", { defaultValue: "Ended" })}</option>
              <option value="unscheduled">{t("surveys.list.unscheduledDates", { defaultValue: "No dates" })}</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </label>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t("common.reset")}
          </button>
        </div>
      </FilterPanel>

      <SurfacePanel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-[13px]">
            <thead>
              <tr className="border-b border-border bg-muted/80">
                <th className="w-12 px-4 py-3 text-left">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allVisibleSelected}
                    aria-checked={someVisibleSelected && !allVisibleSelected ? "mixed" : allVisibleSelected}
                    aria-label={t("surveys.list.selectAll", { defaultValue: "Select all surveys on this page" })}
                    onChange={(event) => selectVisible(event.target.checked)}
                    className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                  />
                </th>
                {[
                  t("surveys.list.colTitle"),
                  t("surveys.list.colType"),
                  t("surveys.list.colStatus"),
                  t("surveys.list.colAnonymous"),
                  t("surveys.list.colResponses"),
                  t("surveys.list.colDates"),
                  t("surveys.list.colActions"),
                ].map((label) => (
                  <th key={label} className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {surveyQuery.isLoading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} className="border-b border-border last:border-0">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="h-11 animate-pulse rounded-lg bg-muted" />
                    </td>
                  </tr>
                ))
              ) : surveyQuery.isError ? (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center">
                    <p className="text-sm font-medium text-foreground">
                      {t("surveys.list.loadError", { defaultValue: "Unable to load surveys." })}
                    </p>
                    <button
                      type="button"
                      onClick={() => surveyQuery.refetch()}
                      className="mt-3 rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      {t("common.retry")}
                    </button>
                  </td>
                </tr>
              ) : visibleSurveys.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center text-sm text-muted-foreground">
                    {t("surveys.list.empty")}
                  </td>
                </tr>
              ) : (
                visibleSurveys.map((survey) => {
                  const TypeIcon = TYPE_ICON[survey.type] ?? FileText;
                  const startDate = formatSurveyDate(survey.start_date, locale);
                  const endDate = formatSurveyDate(survey.end_date, locale);
                  const isSelected = selectedIds.has(survey.id);
                  return (
                    <tr
                      key={survey.id}
                      className={cn(
                        "border-b border-border transition-colors last:border-0 hover:bg-muted/40",
                        isSelected && "bg-brand-50/50 dark:bg-brand-950/20",
                      )}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          aria-label={t("surveys.list.selectSurvey", {
                            title: survey.title,
                            defaultValue: `Select survey ${survey.title}`,
                          })}
                          onChange={(event) => {
                            setSelectedIds((current) => {
                              const next = new Set(current);
                              event.target.checked ? next.add(survey.id) : next.delete(survey.id);
                              return next;
                            });
                          }}
                          className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                        />
                      </td>
                      <td className="min-w-[290px] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", TYPE_ICON_STYLE[survey.type])}>
                            <TypeIcon aria-hidden="true" className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{survey.title}</p>
                            {survey.description && (
                              <p className="mt-0.5 max-w-[360px] truncate text-xs text-muted-foreground">{survey.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("inline-flex rounded-md px-2 py-1 text-[11px] font-semibold", TYPE_BADGE[survey.type])}>
                          {t(`surveys.list.type.${survey.type}`, { defaultValue: survey.type })}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <SurveyStatusBadge
                          status={survey.status}
                          label={t(`surveys.list.status.${survey.status}`, { defaultValue: survey.status })}
                        />
                      </td>
                      <td className="px-4 py-3 font-medium text-muted-foreground">
                        {survey.is_anonymous ? t("surveys.list.yes") : t("surveys.list.no")}
                      </td>
                      <td className="px-4 py-3">
                        {survey.status === "active" || survey.status === "closed" ? (
                          <Link
                            to={`/surveys/${survey.id}/results`}
                            className="font-semibold tabular-nums text-brand-600 hover:underline"
                          >
                            {survey.response_count}
                          </Link>
                        ) : (
                          <span className="font-semibold tabular-nums text-muted-foreground">{survey.response_count}</span>
                        )}
                      </td>
                      <td className="min-w-[170px] px-4 py-3 text-xs text-muted-foreground">
                        {startDate || endDate ? (
                          <div className="flex items-start gap-2">
                            <CalendarDays aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span className="whitespace-nowrap">
                              {startDate && endDate ? `${startDate} - ${endDate}` : startDate ?? endDate}
                            </span>
                          </div>
                        ) : (
                          <span>-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {survey.status === "draft" && (
                            <>
                              <Link
                                to={`/surveys/builder?id=${survey.id}`}
                                aria-label={`${t("surveys.list.titleEdit")} ${survey.title}`}
                                title={t("surveys.list.titleEdit")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Pencil aria-hidden="true" className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => publishMutation.mutate(survey.id)}
                                disabled={publishMutation.isPending}
                                aria-label={`${t("surveys.list.titlePublish")} ${survey.title}`}
                                title={t("surveys.list.titlePublish")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50 dark:hover:bg-emerald-950/50"
                              >
                                <Play aria-hidden="true" className="h-4 w-4" />
                              </button>

                            </>
                          )}
                          {survey.status === "active" && (
                            <>
                              <Link
                                to={`/surveys/${survey.id}/results`}
                                aria-label={`${t("surveys.list.titleViewResults")} ${survey.title}`}
                                title={t("surveys.list.titleViewResults")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Eye aria-hidden="true" className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => closeMutation.mutate(survey.id)}
                                disabled={closeMutation.isPending}
                                aria-label={`${t("surveys.list.titleClose")} ${survey.title}`}
                                title={t("surveys.list.titleClose")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50 dark:hover:bg-amber-950/50"
                              >
                                <Square aria-hidden="true" className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {survey.status === "closed" && (
                            <>
                              <Link
                                to={`/surveys/${survey.id}/results`}
                                aria-label={`${t("surveys.list.titleViewResults")} ${survey.title}`}
                                title={t("surveys.list.titleViewResults")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Eye aria-hidden="true" className="h-4 w-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => publishMutation.mutate(survey.id)}
                                disabled={publishMutation.isPending}
                                aria-label={`${t("surveys.list.titleRepublish")} ${survey.title}`}
                                title={t("surveys.list.titleRepublish")}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-600 transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50 dark:hover:bg-emerald-950/50"
                              >
                                <Play aria-hidden="true" className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {has("surveys:manage") && <button
                            type="button"
                            onClick={() => setDeleteSurveyId(survey.id)}
                            disabled={deleteMutation.isPending}
                            aria-label={`${t("surveys.list.titleDelete")} ${survey.title}`}
                            title={t("surveys.list.titleDelete")}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <footer className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-medium tabular-nums text-muted-foreground">
            {t("surveys.list.showingRange", {
              from: rangeStart,
              to: rangeEnd,
              total: filteredSurveys.length,
              defaultValue: `Showing ${rangeStart}-${rangeEnd} of ${filteredSurveys.length} surveys`,
            })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">{t("surveys.list.perPageLabel", { defaultValue: "Surveys per page" })}</span>
              <select
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                className="h-9 appearance-none rounded-lg border border-border bg-card pl-3 pr-8 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-brand-500"
              >
                {PAGE_SIZE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {t("surveys.list.perPage", { count: option, defaultValue: `${option} per page` })}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </label>
            <PaginationButton
              label={t("surveys.list.previous")}
              disabled={page === 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </PaginationButton>
            {pageNumbers.map((item, index) =>
              item === "ellipsis" ? (
                <span key={`ellipsis-${index}`} aria-hidden="true" className="inline-flex h-9 min-w-7 items-center justify-center text-xs text-muted-foreground">
                  ...
                </span>
              ) : (
                <PaginationButton
                  key={item}
                  label={t("surveys.list.goToPage", { page: item, defaultValue: `Go to page ${item}` })}
                  active={item === page}
                  onClick={() => setPage(item)}
                >
                  {item}
                </PaginationButton>
              ),
            )}
            <PaginationButton
              label={t("surveys.list.next")}
              disabled={page === totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </PaginationButton>
          </div>
        </footer>
      </SurfacePanel>

      <ConfirmDialog
        open={deleteSurveyId !== null}
        title={t("surveys.list.confirmDelete")}
        description="This permanently deletes the survey, its questions, and all responses. This cannot be undone."
        confirmText={t("common.delete")}
        cancelText={t("common.cancel")}
        variant="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteSurveyId !== null && deleteMutation.mutate(deleteSurveyId)}
        onCancel={() => setDeleteSurveyId(null)}
      />
    </PageShell>
  );
}
