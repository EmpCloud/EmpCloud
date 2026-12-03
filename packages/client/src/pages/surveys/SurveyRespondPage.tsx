import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api from "@/api/client";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  CirclePlay,
  ClipboardList,
  Eye,
  FileText,
  Grid2X2,
  History,
  List,
  LogOut,
  Plus,
  Search,
  Send,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, StatGrid, SurfacePanel } from "@/components/ui/PagePattern";
import { usePermissions } from "@/lib/use-permissions";
import { cn } from "@/lib/utils";

// Survey type badge label — translated under surveyRespond.type.*, with the
// raw value (e.g. an unknown future type) as the defaultValue fallback.
type TFn = (key: string, opts?: Record<string, unknown>) => string;
function surveyTypeLabel(type: string, t: TFn): string {
  return t(`surveyRespond.type.${type}`, { defaultValue: type });
}

type SurveySummary = {
  id: number;
  title: string;
  description?: string | null;
  type: string;
  is_anonymous: boolean;
  start_date?: string | null;
  end_date?: string | null;
  created_at?: string | null;
  has_responded: boolean;
};

type SurveyResponseSummary = {
  response_id: number;
  survey_id: number;
  title: string;
  type: string;
  submitted_at: string;
  is_anonymous: boolean;
};

type SurveyTab = "active" | "pending" | "completed" | "all";
type SurveySort = "newest" | "oldest" | "dueSoon";
type SurveyView = "grid" | "list";

const TYPE_BADGE: Record<string, string> = {
  pulse: "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300",
  enps: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  engagement: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
  custom: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  onboarding: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  exit_survey: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
};

const TYPE_ICON: Record<string, typeof Activity> = {
  pulse: Activity,
  enps: TrendingUp,
  engagement: Users,
  custom: FileText,
  onboarding: UserPlus,
  exit_survey: LogOut,
};

const TYPE_ICON_STYLE: Record<string, string> = {
  pulse: "bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-300",
  enps: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300",
  engagement: "bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300",
  custom: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  onboarding: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  exit_survey: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300",
};

const METRIC_TONES = {
  success: {
    card: "border-emerald-200 bg-gradient-to-br from-emerald-50/80 via-card to-emerald-50/40 dark:border-emerald-900/50 dark:from-emerald-950/35 dark:via-card dark:to-emerald-950/15",
    icon: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  brand: {
    card: "border-blue-200 bg-gradient-to-br from-blue-50/80 via-card to-blue-50/40 dark:border-blue-900/50 dark:from-blue-950/35 dark:via-card dark:to-blue-950/15",
    icon: "bg-blue-100 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300",
  },
  warning: {
    card: "border-amber-200 bg-gradient-to-br from-amber-50/80 via-card to-amber-50/40 dark:border-amber-900/50 dark:from-amber-950/35 dark:via-card dark:to-amber-950/15",
    icon: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
  },
  violet: {
    card: "border-violet-200 bg-gradient-to-br from-violet-50/80 via-card to-violet-50/40 dark:border-violet-900/50 dark:from-violet-950/35 dark:via-card dark:to-violet-950/15",
    icon: "bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300",
  },
} as const;

function SurveyMetricCard({
  icon: Icon,
  label,
  value,
  tone,
  loading,
}: {
  icon: typeof Activity;
  label: string;
  value: number | string;
  tone: keyof typeof METRIC_TONES;
  loading: boolean;
}) {
  const styles = METRIC_TONES[tone];
  return (
    <section className={cn("relative min-h-[98px] overflow-hidden rounded-xl border p-4 shadow-sm", styles.card)}>
      <div className="relative z-10 flex items-center gap-4">
        <span aria-hidden="true" className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl", styles.icon)}>
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-slate-700 dark:text-slate-200">{label}</p>
          {loading ? (
            <span className="mt-2 block h-7 w-14 animate-pulse rounded-md bg-muted" />
          ) : (
            <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-foreground">{value}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function toTimestamp(value?: string | null) {
  if (!value) return 0;
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function formatSurveyDate(value: string | null | undefined, locale: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export default function SurveyRespondPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { has } = usePermissions();
  const [selectedSurveyId, setSelectedSurveyId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<SurveyTab>("active");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SurveySort>("newest");
  const [view, setView] = useState<SurveyView>("grid");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const {
    data: activeSurveys,
    isLoading: surveysLoading,
    isError: surveysError,
    refetch: refetchSurveys,
  } = useQuery<SurveySummary[]>({
    queryKey: ["surveys-active"],
    queryFn: () => api.get("/surveys/active").then((r) => r.data.data),
  });

  const {
    data: myResponses,
    isLoading: responsesLoading,
    isError: responsesError,
    refetch: refetchResponses,
  } = useQuery<SurveyResponseSummary[]>({
    queryKey: ["surveys-my-responses"],
    queryFn: () => api.get("/surveys/my-responses").then((r) => r.data.data),
  });

  const surveys = useMemo(() => activeSurveys ?? [], [activeSurveys]);
  const responses = useMemo(() => myResponses ?? [], [myResponses]);
  const responseBySurveyId = useMemo(() => {
    const distinctResponses = new Map<number, SurveyResponseSummary>();
    responses.forEach((response) => {
      if (!distinctResponses.has(response.survey_id)) {
        distinctResponses.set(response.survey_id, response);
      }
    });
    return distinctResponses;
  }, [responses]);
  const uniqueResponses = useMemo(() => Array.from(responseBySurveyId.values()), [responseBySurveyId]);
  const allSurveyItems = useMemo(() => {
    const surveyById = new Map<number, SurveySummary>(surveys.map((survey) => [survey.id, survey]));

    uniqueResponses.forEach((response) => {
      if (surveyById.has(response.survey_id)) return;

      surveyById.set(response.survey_id, {
        id: response.survey_id,
        title: response.title,
        description: null,
        type: response.type,
        is_anonymous: response.is_anonymous,
        start_date: null,
        end_date: null,
        created_at: response.submitted_at,
        has_responded: true,
      });
    });

    return Array.from(surveyById.values());
  }, [surveys, uniqueResponses]);
  const now = useMemo(() => Date.now(), []);
  const activeSurveyItems = useMemo(
    () => surveys.filter((survey) => !survey.has_responded && (!survey.start_date || toTimestamp(survey.start_date) <= now)),
    [now, surveys],
  );
  const pendingSurveys = useMemo(
    () => surveys.filter((survey) => !survey.has_responded && !!survey.start_date && toTimestamp(survey.start_date) > now),
    [now, surveys],
  );
  const completedSurveys = useMemo(() => allSurveyItems.filter((survey) => survey.has_responded), [allSurveyItems]);
  const totalSurveyCount = allSurveyItems.length;
  const averageResponseRate = totalSurveyCount === 0
    ? 0
    : Math.min(100, Math.round((uniqueResponses.length / totalSurveyCount) * 100));

  const tabSurveys = useMemo(() => {
    const source = activeTab === "active"
      ? activeSurveyItems
      : activeTab === "pending"
        ? pendingSurveys
        : activeTab === "completed"
          ? completedSurveys
          : allSurveyItems;
    const term = search.trim().toLocaleLowerCase(i18n.language);
    const filtered = term
      ? source.filter((survey) => `${survey.title} ${survey.description ?? ""} ${survey.id}`.toLocaleLowerCase(i18n.language).includes(term))
      : source;
    return [...filtered].sort((left, right) => {
      if (sort === "oldest") return toTimestamp(left.created_at) - toTimestamp(right.created_at);
      if (sort === "dueSoon") {
        const leftDue = toTimestamp(left.end_date) || Number.MAX_SAFE_INTEGER;
        const rightDue = toTimestamp(right.end_date) || Number.MAX_SAFE_INTEGER;
        return leftDue - rightDue;
      }
      return toTimestamp(right.created_at) - toTimestamp(left.created_at);
    });
  }, [activeSurveyItems, activeTab, allSurveyItems, completedSurveys, i18n.language, pendingSurveys, search, sort]);

  const tabs: Array<{ id: SurveyTab; label: string; count: number }> = [
    { id: "active", label: t("surveyRespond.tabs.active"), count: activeSurveyItems.length },
    { id: "pending", label: t("surveyRespond.tabs.pending"), count: pendingSurveys.length },
    { id: "completed", label: t("surveyRespond.tabs.completed"), count: completedSurveys.length },
    { id: "all", label: t("surveyRespond.tabs.all"), count: allSurveyItems.length },
  ];

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const lastIndex = tabs.length - 1;
    const nextIndex = event.key === "Home"
      ? 0
      : event.key === "End"
        ? lastIndex
        : event.key === "ArrowRight"
          ? (index + 1) % tabs.length
          : (index - 1 + tabs.length) % tabs.length;
    setActiveTab(tabs[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  if (selectedSurveyId) {
    return (
      <SurveyFillForm
        surveyId={selectedSurveyId}
        onBack={() => setSelectedSurveyId(null)}
        onSubmitted={() => {
          setSelectedSurveyId(null);
          qc.invalidateQueries({ queryKey: ["surveys-active"] });
          qc.invalidateQueries({ queryKey: ["surveys-my-responses"] });
        }}
      />
    );
  }

  const loading = surveysLoading || responsesLoading;

  return (
    <PageShell>
      <PageHeader
        title={t("surveyRespond.title")}
        description={t("surveyRespond.subtitle")}
        icon={ClipboardList}
        size="prominent"
        actions={has("surveys:create", "surveys:manage") ? (
          <Link
            to="/surveys/builder"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("surveyRespond.createSurvey")}
          </Link>
        ) : undefined}
      />

      <StatGrid>
        <SurveyMetricCard icon={CirclePlay} label={t("surveyRespond.metrics.active")} value={activeSurveyItems.length} tone="success" loading={loading} />
        <SurveyMetricCard icon={Users} label={t("surveyRespond.metrics.responses")} value={uniqueResponses.length} tone="brand" loading={loading} />
        <SurveyMetricCard icon={BarChart3} label={t("surveyRespond.metrics.responseRate")} value={`${averageResponseRate}%`} tone="warning" loading={loading} />
        <SurveyMetricCard icon={FileText} label={t("surveyRespond.metrics.total")} value={totalSurveyCount} tone="violet" loading={loading} />
      </StatGrid>

      <SurfacePanel className="p-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div role="tablist" aria-label={t("surveyRespond.tabs.label")} className="flex max-w-full gap-1 overflow-x-auto rounded-lg bg-muted/70 p-1">
            {tabs.map((tab, index) => (
              <button
                key={tab.id}
                ref={(element) => { tabRefs.current[index] = element; }}
                type="button"
                role="tab"
                id={`survey-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls="survey-tab-panel"
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md px-4 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  activeTab === tab.id ? "bg-brand-600 text-white shadow-sm" : "text-muted-foreground hover:bg-card hover:text-foreground",
                )}
              >
                {tab.label}
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] tabular-nums", activeTab === tab.id ? "bg-white/20 text-white" : "bg-card text-muted-foreground")}>{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <label className="relative min-w-0 sm:w-72">
              <span className="sr-only">{t("surveyRespond.searchLabel")}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("surveyRespond.searchPlaceholder")}
                className="min-h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-[13px] text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
              />
            </label>
            <label className="relative min-w-[148px]">
              <span className="sr-only">{t("surveyRespond.sortLabel")}</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SurveySort)}
                className="min-h-10 w-full appearance-none rounded-lg border border-border bg-card px-3 pr-9 text-[13px] font-medium text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="newest">{t("surveyRespond.sort.newest")}</option>
                <option value="oldest">{t("surveyRespond.sort.oldest")}</option>
                <option value="dueSoon">{t("surveyRespond.sort.dueSoon")}</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </label>
            <div className="inline-flex rounded-lg border border-border bg-card p-1" aria-label={t("surveyRespond.viewLabel")}>
              <button
                type="button"
                aria-label={t("surveyRespond.gridView")}
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                className={cn("flex h-8 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500", view === "grid" ? "bg-brand-600 text-white" : "text-muted-foreground hover:bg-muted")}
              >
                <Grid2X2 aria-hidden="true" className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={t("surveyRespond.listView")}
                aria-pressed={view === "list"}
                onClick={() => setView("list")}
                className={cn("flex h-8 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500", view === "list" ? "bg-brand-600 text-white" : "text-muted-foreground hover:bg-muted")}
              >
                <List aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </SurfacePanel>

      <section
        id="survey-tab-panel"
        role="tabpanel"
        aria-labelledby={`survey-tab-${activeTab}`}
        aria-busy={surveysLoading}
        className={cn("grid gap-3", view === "grid" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1")}
      >
        {surveysLoading ? (
          [1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl border border-border bg-card" />)
        ) : surveysError ? (
          <SurfacePanel className="col-span-full p-10 text-center">
            <p className="font-semibold text-rose-600 dark:text-rose-300">{t("surveyRespond.loadError")}</p>
            <button
              type="button"
              onClick={() => void refetchSurveys()}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {t("common.retry")}
            </button>
          </SurfacePanel>
        ) : tabSurveys.length === 0 ? (
          <SurfacePanel className="col-span-full p-10 text-center">
            <ClipboardList aria-hidden="true" className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 font-semibold text-foreground">{search ? t("surveyRespond.noMatches") : t("surveyRespond.noActive")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{search ? t("surveyRespond.noMatchesHint") : t("surveyRespond.noActiveHint")}</p>
          </SurfacePanel>
        ) : tabSurveys.map((survey) => {
          const TypeIcon = TYPE_ICON[survey.type] ?? FileText;
          const isCompleted = survey.has_responded;
          const dueDate = formatSurveyDate(survey.end_date, i18n.language);
          return (
            <article
              key={survey.id}
              className={cn(
                "rounded-xl border border-border bg-card p-4 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md motion-reduce:transform-none dark:hover:border-brand-800 sm:flex sm:items-center sm:gap-4",
              )}
            >
              <div className="flex min-w-0 flex-1 gap-3 sm:items-center">
                <span aria-hidden="true" className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", TYPE_ICON_STYLE[survey.type] ?? TYPE_ICON_STYLE.custom)}>
                  <TypeIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-md px-2 py-1 text-[11px] font-semibold", TYPE_BADGE[survey.type] ?? TYPE_BADGE.custom)}>{surveyTypeLabel(survey.type, t)}</span>
                    {survey.is_anonymous && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                        <Eye aria-hidden="true" className="h-3 w-3" /> {t("surveyRespond.anonymous")}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 truncate text-[15px] font-semibold text-foreground">{survey.title}</h2>
                  {survey.description && <p className="mt-1 line-clamp-1 text-[13px] text-muted-foreground">{survey.description}</p>}
                  {dueDate && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> {t("surveyRespond.dueBy", { date: dueDate })}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 flex shrink-0 items-center justify-end sm:ml-auto sm:mt-0">
                {isCompleted ? (
                  <span className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-50 px-4 text-[13px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> {t("surveyRespond.completedBadge")}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedSurveyId(survey.id)}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:min-w-[124px] sm:w-auto"
                  >
                    <Send aria-hidden="true" className="h-4 w-4" /> {t("surveyRespond.takeSurvey")}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {completedSurveys.length > 0 && (
        <SurfacePanel>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
              <CheckCircle2 aria-hidden="true" className="h-5 w-5 text-emerald-500" />
              {t("surveyRespond.completedSurveys", { count: completedSurveys.length })}
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab("completed")}
              className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-[12px] font-semibold text-brand-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/40"
            >
              {t("surveyRespond.viewAll")} <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
          <div className="divide-y divide-border">
            {completedSurveys.slice(0, 3).map((survey) => {
              const submittedDate = formatSurveyDate(responseBySurveyId.get(survey.id)?.submitted_at, i18n.language);
              return (
                <div key={survey.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-center sm:gap-6">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground">{survey.title}</p>
                  </div>
                  <span className={cn("w-fit rounded-md px-2 py-1 text-[11px] font-semibold", TYPE_BADGE[survey.type] ?? TYPE_BADGE.custom)}>{surveyTypeLabel(survey.type, t)}</span>
                  {submittedDate && (
                    <span className="inline-flex w-fit items-center gap-1.5 text-[11px] text-muted-foreground">
                      <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" /> {submittedDate}
                    </span>
                  )}
                  <span className="inline-flex w-fit items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" /> {t("surveyRespond.completedBadge")}
                  </span>
                </div>
              );
            })}
          </div>
        </SurfacePanel>
      )}

      <SurfacePanel>
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <History aria-hidden="true" className="h-5 w-5 text-brand-600 dark:text-brand-300" />
          <h2 className="text-[15px] font-semibold text-foreground">{t("surveyRespond.responseHistory")}</h2>
        </div>
        {responsesLoading ? (
          <div className="space-y-2 p-4">
            {[1, 2, 3].map((item) => <div key={item} className="h-10 animate-pulse rounded-md bg-muted" />)}
          </div>
        ) : responsesError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-300">{t("surveyRespond.responseLoadError")}</p>
            <button
              type="button"
              onClick={() => void refetchResponses()}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {t("common.retry")}
            </button>
          </div>
        ) : uniqueResponses.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">{t("surveyRespond.noResponses")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-[13px]">
              <caption className="sr-only">{t("surveyRespond.responseHistory")}</caption>
              <thead className="bg-muted/70">
                <tr className="border-b border-border">
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("surveyRespond.colSurvey")}</th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("surveyRespond.colType")}</th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("surveyRespond.colSubmitted")}</th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("surveyRespond.colAnonymous")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {uniqueResponses.map((response) => (
                  <tr key={response.response_id} className="transition-colors hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium text-foreground">{response.title}</td>
                    <td className="px-4 py-3"><span className={cn("rounded-md px-2 py-1 text-[11px] font-semibold", TYPE_BADGE[response.type] ?? TYPE_BADGE.custom)}>{surveyTypeLabel(response.type, t)}</span></td>
                    <td className="px-4 py-3 text-muted-foreground">{formatSurveyDate(response.submitted_at, i18n.language) ?? "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{response.is_anonymous ? t("surveyRespond.yes") : t("surveyRespond.no")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SurfacePanel>
    </PageShell>
  );
}

// ---------------------------------------------------------------------------
// Survey Fill Form
// ---------------------------------------------------------------------------

function SurveyFillForm({
  surveyId,
  onBack,
  onSubmitted,
}: {
  surveyId: number;
  onBack: () => void;
  onSubmitted: () => void;
}) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<number, { rating_value?: number | null; text_value?: string | null }>>({});
  const [submitted, setSubmitted] = useState(false);

  const { data: survey, isLoading } = useQuery({
    queryKey: ["survey-detail", surveyId],
    queryFn: () => api.get(`/surveys/${surveyId}`).then((r) => r.data.data),
  });

  const submitMutation = useMutation({
    mutationFn: (payload: any) => api.post(`/surveys/${surveyId}/respond`, payload),
    onSuccess: () => {
      setSubmitted(true);
      setTimeout(() => onSubmitted(), 2000);
    },
  });

  const setAnswer = (questionId: number, value: { rating_value?: number | null; text_value?: string | null }) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmit = () => {
    const answerArray = Object.entries(answers).map(([qid, val]) => ({
      question_id: parseInt(qid),
      rating_value: val.rating_value ?? null,
      text_value: val.text_value ?? null,
    }));
    submitMutation.mutate({ answers: answerArray });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-muted-foreground">{t("surveyRespond.loadingSurvey")}</div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <CheckCircle className="h-16 w-16 text-green-500 mb-4" />
        <h2 className="text-xl font-semibold tracking-tight text-foreground mb-2">{t("surveyRespond.thankYou")}</h2>
        <p className="text-muted-foreground">{t("surveyRespond.submittedSuccess")}</p>
      </div>
    );
  }

  if (!survey) return null;

  const questions = survey.questions || [];

  return (
    <div className="max-w-3xl mx-auto">
      <button
        onClick={onBack}
        className="text-sm text-brand-600 dark:text-brand-400 hover:underline mb-4"
      >
        &larr; {t("surveyRespond.backToSurveys")}
      </button>

      <div className="bg-card rounded-lg border border-border p-4 mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
            survey.type === "enps" ? "bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300" :
            survey.type === "pulse" ? "bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300" :
            "bg-muted text-muted-foreground"
          }`}>
            {surveyTypeLabel(survey.type, t)}
          </span>
          {survey.is_anonymous && (
            <span className="text-xs text-muted-foreground">{t("surveyRespond.responsesAnonymous")}</span>
          )}
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{survey.title}</h1>
        {survey.description && (
          <p className="text-muted-foreground mt-2">{survey.description}</p>
        )}
      </div>

      {/* Questions */}
      <div className="space-y-4">
        {questions.map((q: any, idx: number) => (
          <div key={q.id} className="bg-card rounded-lg border border-border p-4">
            <div className="flex items-start gap-3">
              <span className="text-[13px] tabular-nums font-mono text-muted-foreground mt-0.5">{idx + 1}.</span>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground mb-3">
                  {q.question_text}
                  {q.is_required && <span className="text-red-500 ml-1">*</span>}
                </p>
                <QuestionInput
                  question={q}
                  value={answers[q.id]}
                  onChange={(val) => setAnswer(q.id, val)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Submit */}
      <div className="flex items-center justify-end gap-3 mt-6 pb-8">
        <button
          onClick={onBack}
          className="px-4 py-2 text-[13px] border border-border rounded-md text-muted-foreground hover:bg-muted"
        >
          {t("surveyRespond.cancel")}
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitMutation.isPending}
          className="flex items-center gap-2 bg-brand-600 text-white px-6 py-2 rounded-md text-[13px] font-medium hover:bg-brand-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> {t("surveyRespond.submitResponse")}
        </button>
      </div>

      {submitMutation.isError && (
        <div className="mt-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-4 text-sm text-red-700 dark:text-red-300">
          {(submitMutation.error as any)?.response?.data?.error?.message || t("surveyRespond.submitError")}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Question Input Component
// ---------------------------------------------------------------------------

function QuestionInput({
  question,
  value,
  onChange,
}: {
  question: any;
  value: { rating_value?: number | null; text_value?: string | null } | undefined;
  onChange: (val: { rating_value?: number | null; text_value?: string | null }) => void;
}) {
  const { t } = useTranslation();
  const { question_type } = question;

  if (question_type === "rating_1_5") {
    return (
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange({ rating_value: n })}
            className={`h-10 w-10 rounded-full border text-sm font-medium transition-colors ${
              value?.rating_value === n
                ? "bg-brand-600 text-white border-brand-600"
                : "border-border text-muted-foreground hover:bg-brand-50 dark:hover:bg-brand-950/40 hover:border-brand-300 dark:hover:border-brand-800"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    );
  }

  if (question_type === "rating_1_10") {
    return (
      <div className="flex gap-1.5 flex-wrap">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button
            key={n}
            onClick={() => onChange({ rating_value: n })}
            className={`h-9 w-9 rounded border text-sm font-medium transition-colors ${
              value?.rating_value === n
                ? "bg-brand-600 text-white border-brand-600"
                : "border-border text-muted-foreground hover:bg-brand-50 dark:hover:bg-brand-950/40 hover:border-brand-300 dark:hover:border-brand-800"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    );
  }

  if (question_type === "enps_0_10") {
    return (
      <div>
        <div className="flex gap-1.5 flex-wrap">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
            const isSelected = value?.rating_value === n;
            const colorClass = n <= 6
              ? isSelected ? "bg-red-500 text-white border-red-500" : "border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
              : n <= 8
              ? isSelected ? "bg-yellow-500 text-white border-yellow-500" : "border-yellow-200 dark:border-yellow-900 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-50 dark:hover:bg-yellow-950/40"
              : isSelected ? "bg-green-500 text-white border-green-500" : "border-green-200 dark:border-green-900 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40";
            return (
              <button
                key={n}
                onClick={() => onChange({ rating_value: n })}
                className={`h-9 w-9 rounded border text-sm font-medium transition-colors ${colorClass}`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-1.5 px-1">
          <span>{t("surveyRespond.notAtAllLikely")}</span>
          <span>{t("surveyRespond.extremelyLikely")}</span>
        </div>
      </div>
    );
  }

  if (question_type === "yes_no") {
    return (
      <div className="flex gap-3">
        <button
          onClick={() => onChange({ text_value: "yes" })}
          className={`px-6 py-2 rounded-lg border text-sm font-medium transition-colors ${
            value?.text_value === "yes"
              ? "bg-green-500 text-white border-green-500"
              : "border-border text-muted-foreground hover:bg-green-50 dark:hover:bg-green-950/40 hover:border-green-300 dark:hover:border-green-800"
          }`}
        >
          {t("surveyRespond.yes")}
        </button>
        <button
          onClick={() => onChange({ text_value: "no" })}
          className={`px-6 py-2 rounded-lg border text-sm font-medium transition-colors ${
            value?.text_value === "no"
              ? "bg-red-500 text-white border-red-500"
              : "border-border text-muted-foreground hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-300 dark:hover:border-red-800"
          }`}
        >
          {t("surveyRespond.no")}
        </button>
      </div>
    );
  }

  if (question_type === "multiple_choice") {
    const options = question.options || [];
    return (
      <div className="space-y-2">
        {options.map((opt: string, i: number) => (
          <button
            key={i}
            onClick={() => onChange({ text_value: opt })}
            className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
              value?.text_value === opt
                ? "bg-brand-50 dark:bg-brand-950/40 border-brand-300 dark:border-brand-800 text-brand-700 dark:text-brand-300"
                : "border-border text-muted-foreground hover:bg-muted hover:border-border"
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    );
  }

  if (question_type === "text") {
    return (
      <textarea
        value={value?.text_value || ""}
        onChange={(e) => onChange({ text_value: e.target.value })}
        className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] min-h-[80px]"
        placeholder={t("surveyRespond.textPlaceholder")}
      />
    );
  }

  // scale
  return (
    <div>
      <input
        type="range"
        min="1"
        max="10"
        value={value?.rating_value || 5}
        onChange={(e) => onChange({ rating_value: parseInt(e.target.value) })}
        className="w-full"
      />
      <div className="flex justify-between text-xs text-muted-foreground mt-1">
        <span>1</span>
        <span className="font-semibold text-muted-foreground">{value?.rating_value || 5}</span>
        <span>10</span>
      </div>
    </div>
  );
}
