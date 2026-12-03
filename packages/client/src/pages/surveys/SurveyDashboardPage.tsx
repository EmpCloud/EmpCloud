import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  CirclePlay,
  ClipboardList,
  ExternalLink,
  FileEdit,
  Info,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, StatCard, StatGrid, SurfacePanel } from "@/components/ui/PagePattern";
import { cn } from "@/lib/utils";

type SurveySummary = {
  id: number;
  title: string;
  type: string;
  status: string;
  response_count: number;
  created_at: string;
};

type ResponseTrendPoint = {
  date: string;
  responses: number;
};

type SurveyDashboardData = {
  active_count: number;
  total_count: number;
  draft_count: number;
  closed_count: number;
  total_responses: number;
  avg_response_rate: number;
  enps_score: number | null;
  user_count: number;
  recent_surveys: SurveySummary[];
  response_trend?: ResponseTrendPoint[];
};

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  closed: "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300",
  archived: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

const STATUS_DOT: Record<string, string> = {
  draft: "bg-slate-400",
  active: "bg-emerald-500",
  closed: "bg-sky-500",
  archived: "bg-slate-400",
};

const TYPE_BADGE: Record<string, string> = {
  pulse: "bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300",
  enps: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
  engagement: "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
  custom: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  onboarding: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  exit_survey: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
};

function StatusBadge({ status, label }: { status: string; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
        STATUS_BADGE[status] ?? STATUS_BADGE.draft,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status] ?? STATUS_DOT.draft)} />
      {label}
    </span>
  );
}

function DashboardSkeleton({ label }: { label: string }) {
  return (
    <PageShell aria-label={label} aria-busy="true">
      <div className="h-16 animate-pulse rounded-xl bg-muted" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-[112px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-[224px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-muted" />
    </PageShell>
  );
}

function ENPSPanel({ score }: { score: number | null }) {
  const { t } = useTranslation();
  const label =
    score === null
      ? t("surveyDashboard.noEnps")
      : score >= 50
        ? t("surveyDashboard.enpsExcellent")
        : score >= 20
          ? t("surveyDashboard.enpsGood")
          : score >= 0
            ? t("surveyDashboard.enpsOkay")
            : t("surveyDashboard.enpsNeedsImprovement");

  return (
    <SurfacePanel className="flex min-h-[224px] flex-col p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.enpsScore")}</h2>
        <Info
          role="img"
          aria-label={t("surveyDashboard.enpsDescription")}
          className="h-4 w-4 text-muted-foreground"
        />
      </div>
      <div className="mt-5 flex flex-1 items-center gap-5 rounded-xl bg-emerald-50/80 px-5 py-4 dark:bg-emerald-950/25">
        <span className="text-5xl font-bold tabular-nums tracking-tight text-emerald-700 dark:text-emerald-300">
          {score ?? "--"}
        </span>
        <span className="h-14 w-px bg-emerald-200 dark:bg-emerald-900" aria-hidden="true" />
        <div className="min-w-0">
          <span className="inline-flex rounded-lg bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
            {label}
          </span>
          <p className="mt-2 text-xs font-medium text-muted-foreground">{t("surveyDashboard.enpsRange")}</p>
        </div>
      </div>
      <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        {t("surveyDashboard.enpsDescription")}
      </p>
    </SurfacePanel>
  );
}

function ResponseTrend({ points }: { points: ResponseTrendPoint[] }) {
  const { t, i18n } = useTranslation();
  const chartData = points.map((point) => ({
    ...point,
    label: new Intl.DateTimeFormat(i18n.language, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${point.date}T00:00:00Z`)),
  }));

  return (
    <SurfacePanel className="min-h-[224px] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.responseTrend")}</h2>
        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground">
          <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />
          {t("dashboard.last30Days")}
        </span>
      </div>
      {chartData.length > 0 ? (
        <div
          className="mt-3 h-[154px]"
          role="img"
          aria-label={t("surveyDashboard.responseTrendDescription")}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              accessibilityLayer
              data={chartData}
              margin={{ top: 8, right: 4, bottom: 0, left: -26 }}
            >
              <defs>
                <linearGradient id="survey-response-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.26} />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
              />
              <Tooltip
                cursor={{ stroke: "#8b5cf6", strokeDasharray: "4 4" }}
                contentStyle={{
                  borderRadius: 10,
                  border: "1px solid hsl(var(--border))",
                  backgroundColor: "hsl(var(--card))",
                  fontSize: 12,
                }}
                formatter={(value) => [value, t("surveyDashboard.responsesTooltip")]}
              />
              <Area
                type="monotone"
                dataKey="responses"
                stroke="#7c3aed"
                strokeWidth={2.5}
                fill="url(#survey-response-fill)"
                activeDot={{ r: 4, fill: "#7c3aed" }}
                dot={{ r: 3, fill: "white", stroke: "#7c3aed", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="flex h-[166px] items-center justify-center text-sm text-muted-foreground" aria-live="polite">
          {t("common.noData")}
        </div>
      )}
    </SurfacePanel>
  );
}

export default function SurveyDashboardPage() {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError, refetch } = useQuery<SurveyDashboardData>({
    queryKey: ["survey-dashboard"],
    queryFn: () => api.get("/surveys/dashboard").then((response) => response.data.data),
  });

  if (isLoading) return <DashboardSkeleton label={t("surveyDashboard.loading")} />;

  if (isError) {
    return (
      <PageShell>
        <SurfacePanel className="flex min-h-64 flex-col items-center justify-center p-8 text-center" aria-live="polite">
          <ClipboardList aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-lg font-semibold text-foreground">{t("surveyDashboard.loadError")}</h1>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 min-h-10 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            {t("common.retry")}
          </button>
        </SurfacePanel>
      </PageShell>
    );
  }

  const dashboard: SurveyDashboardData = {
    active_count: data?.active_count ?? 0,
    total_count: data?.total_count ?? 0,
    draft_count: data?.draft_count ?? 0,
    closed_count: data?.closed_count ?? 0,
    total_responses: data?.total_responses ?? 0,
    avg_response_rate: data?.avg_response_rate ?? 0,
    enps_score: data?.enps_score ?? null,
    user_count: data?.user_count ?? 0,
    recent_surveys: data?.recent_surveys ?? [],
    response_trend: data?.response_trend ?? [],
  };

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={ClipboardList}
        title={t("surveyDashboard.title")}
        description={t("surveyDashboard.subtitle")}
        actions={
          <Link
            to="/surveys/builder"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:w-auto"
          >
            <ClipboardList aria-hidden="true" className="h-4 w-4" />
            {t("surveyDashboard.createSurvey")}
          </Link>
        }
      />

      <StatGrid>
        <Link to="/surveys/list?status=active" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-transform hover:-translate-y-0.5" label={t("surveyDashboard.activeSurveys")} value={dashboard.active_count} detail={t("surveyDashboard.activeSurveysDescription")} icon={CirclePlay} tone="success" />
        </Link>
        <Link to="/surveys/list" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-transform hover:-translate-y-0.5" label={t("surveyDashboard.totalResponses")} value={dashboard.total_responses} detail={t("surveyDashboard.totalResponsesDescription")} icon={Users} tone="brand" />
        </Link>
        <Link to="/surveys/list" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-transform hover:-translate-y-0.5" label={t("surveyDashboard.avgResponseRate")} value={`${dashboard.avg_response_rate}%`} detail={t("surveyDashboard.avgResponseRateDescription")} icon={TrendingUp} tone="violet" />
        </Link>
        <Link to="/surveys/list" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2">
          <StatCard className="h-full transition-transform hover:-translate-y-0.5" label={t("surveyDashboard.totalSurveys")} value={dashboard.total_count} detail={t("surveyDashboard.totalSurveysDescription")} icon={BarChart3} tone="warning" />
        </Link>
      </StatGrid>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[0.95fr_0.9fr_0.82fr_1.35fr]">
        <ENPSPanel score={dashboard.enps_score} />

        <SurfacePanel className="min-h-[224px] p-5">
          <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.statusBreakdown")}</h2>
          <div className="mt-4 space-y-3">
            {[
              { label: t("surveyDashboard.drafts"), value: dashboard.draft_count, icon: FileEdit, tone: "text-slate-500", bg: "bg-slate-50 dark:bg-slate-900/60" },
              { label: t("surveyDashboard.active"), value: dashboard.active_count, icon: CirclePlay, tone: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-950/25" },
              { label: t("surveyDashboard.closed"), value: dashboard.closed_count, icon: CheckCircle2, tone: "text-brand-600", bg: "bg-blue-50 dark:bg-blue-950/25" },
            ].map(({ label, value, icon: Icon, tone, bg }) => (
              <div key={label} className={cn("flex items-center justify-between rounded-lg px-3 py-2.5", bg)}>
                <span className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  <Icon aria-hidden="true" className={cn("h-4 w-4", tone)} />
                  {label}
                </span>
                <strong className="text-base tabular-nums text-foreground">{value}</strong>
              </div>
            ))}
          </div>
        </SurfacePanel>

        <SurfacePanel className="min-h-[224px] p-5">
          <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.organization")}</h2>
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-blue-50 px-4 py-4 dark:bg-blue-950/25">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  <Users aria-hidden="true" className="h-5 w-5 text-brand-600" />
                  {t("surveyDashboard.totalEmployees")}
                </span>
                <strong className="text-xl tabular-nums text-foreground">{dashboard.user_count}</strong>
              </div>
            </div>
            <div className="rounded-xl bg-purple-50 px-4 py-4 dark:bg-purple-950/25">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  <CalendarDays aria-hidden="true" className="h-5 w-5 text-purple-600" />
                  {t("surveyDashboard.surveysConducted")}
                </span>
                <strong className="text-xl tabular-nums text-foreground">{dashboard.total_count}</strong>
              </div>
            </div>
          </div>
        </SurfacePanel>

        <ResponseTrend points={dashboard.response_trend ?? []} />
      </div>

      <SurfacePanel>
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <ClipboardList aria-hidden="true" className="h-5 w-5 text-brand-600" />
            {t("surveyDashboard.recentSurveys")}
          </h2>
          <Link to="/surveys/list" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/30">
            {t("surveyDashboard.viewAll")}
            <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">{t("surveyDashboard.recentSurveys")}</caption>
            <thead className="bg-slate-50/80 dark:bg-slate-900/40">
              <tr className="border-b border-border">
                {["colTitle", "colType", "colStatus", "colResponses", "colCreated"].map((key) => (
                  <th key={key} scope="col" className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t(`surveyDashboard.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dashboard.recent_surveys.map((survey) => (
                <tr key={survey.id} className="border-b border-border last:border-0 hover:bg-muted/35">
                  <td className="px-5 py-3">
                    <Link to={`/surveys/${survey.id}/results`} className="font-semibold text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                      {survey.title}
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold", TYPE_BADGE[survey.type] ?? TYPE_BADGE.custom)}>
                      {t(`surveyDashboard.type.${survey.type}`, { defaultValue: survey.type })}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={survey.status} label={t(`surveyDashboard.status.${survey.status}`, { defaultValue: survey.status })} />
                  </td>
                  <td className="px-5 py-3 font-medium tabular-nums text-foreground">{survey.response_count}</td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {new Intl.DateTimeFormat(i18n.language, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(survey.created_at))}
                  </td>
                </tr>
              ))}
              {dashboard.recent_surveys.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-muted-foreground">
                    {t("surveyDashboard.empty")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SurfacePanel>
    </PageShell>
  );
}
