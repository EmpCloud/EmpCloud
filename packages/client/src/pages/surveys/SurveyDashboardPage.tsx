import "./survey-dashboard.css";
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
  Clock3,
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
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";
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
    <PageShell className="survey-dash" aria-label={label} aria-busy="true">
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
  const { t, i18n } = useTranslation();
  const tone = score === null ? "empty" : score < 0 ? "negative" : score < 20 ? "neutral" : "positive";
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
    <SurfacePanel className="sd-panel sd-enps" data-tone={tone}>
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.enpsScore")}</h2>
        <Info
          role="img"
          aria-label={t("surveyDashboard.enpsDescription")}
          className="h-4 w-4 text-muted-foreground"
        />
      </div>
      <div className="sd-enps-result">
        <span className="sd-enps-number">
          {score === null ? "—" : new Intl.NumberFormat(i18n.language).format(score)}
        </span>
        <span className="sd-enps-divider" aria-hidden="true" />
        <div className="min-w-0">
          <span className="sd-enps-rating">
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
    <SurfacePanel className="sd-panel sd-trend">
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
                tickFormatter={(value: number) => new Intl.NumberFormat(i18n.language).format(value)}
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
                formatter={(value) => [new Intl.NumberFormat(i18n.language).format(Number(value)), t("surveyDashboard.responsesTooltip")]}
              />
              <Area
                isAnimationActive={false}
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
        <div className="sd-trend-empty" aria-live="polite">
          {t("common.noData")}
        </div>
      )}
      {chartData.length > 0 && <table className="sr-only"><caption>{t("surveyDashboard.responseTrend")}</caption><thead><tr><th scope="col">{t("surveyDashboard.colCreated")}</th><th scope="col">{t("surveyDashboard.colResponses")}</th></tr></thead><tbody>{chartData.map(point => <tr key={point.date}><th scope="row">{point.label}</th><td>{new Intl.NumberFormat(i18n.language).format(point.responses)}</td></tr>)}</tbody></table>}
    </SurfacePanel>
  );
}

export default function SurveyDashboardPage() {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError, refetch, isFetching } = useQuery<SurveyDashboardData>({
    queryKey: ["survey-dashboard"],
    queryFn: () => api.get("/surveys/dashboard").then((response) => response.data.data),
  });

  if (isLoading) return <DashboardSkeleton label={t("surveyDashboard.loading")} />;

  if (isError) {
    return (
      <PageShell className="survey-dash">
        <SurfacePanel role="alert" className="flex min-h-64 flex-col items-center justify-center p-8 text-center" aria-live="polite">
          <ClipboardList aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
          <h1 className="mt-4 text-lg font-semibold text-foreground">{t("surveyDashboard.loadError")}</h1>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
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
    <PageShell className="survey-dash">
      <PageHeader
        className="sd-heading"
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

      <div className="sd-stats">
        {[
          { key: "activeSurveys", description: "activeSurveysDescription", value: new Intl.NumberFormat(i18n.language).format(dashboard.active_count), icon: Clock3, tone: "green", to: "/surveys/list?status=active" },
          { key: "totalResponses", description: "totalResponsesDescription", value: new Intl.NumberFormat(i18n.language).format(dashboard.total_responses), icon: Users, tone: "blue", to: "/surveys/list" },
          { key: "avgResponseRate", description: "avgResponseRateDescription", value: new Intl.NumberFormat(i18n.language, { style: "percent", maximumFractionDigits: 1 }).format(dashboard.avg_response_rate / 100), icon: TrendingUp, tone: "purple", to: "/surveys/list" },
          { key: "totalSurveys", description: "totalSurveysDescription", value: new Intl.NumberFormat(i18n.language).format(dashboard.total_count), icon: BarChart3, tone: "amber", to: "/surveys/list" },
        ].map(({ key, description, value, icon: Icon, tone, to }) => <Link className={`sd-stat sd-${tone}`} to={to} key={key}><span className="sd-stat-icon"><Icon aria-hidden="true" /></span><div><p>{t(`surveyDashboard.${key}`)}</p><strong>{value}</strong><span>{t(`surveyDashboard.${description}`)}</span></div><svg viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50 Q70 15 160 55 T310 40 T400 30 V80 H0Z" /></svg></Link>)}
      </div>

      <div className="sd-overview">
        <ENPSPanel score={dashboard.enps_score} />

        <SurfacePanel className="sd-panel sd-status">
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
                <strong className="text-base tabular-nums text-foreground">{new Intl.NumberFormat(i18n.language).format(value)}</strong>
              </div>
            ))}
          </div>
        </SurfacePanel>

        <SurfacePanel className="sd-panel sd-organization">
          <h2 className="text-sm font-semibold text-foreground">{t("surveyDashboard.organization")}</h2>
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-blue-50 px-4 py-4 dark:bg-blue-950/25">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  <Users aria-hidden="true" className="h-5 w-5 text-brand-600" />
                  {t("surveyDashboard.totalEmployees")}
                </span>
                <strong className="text-xl tabular-nums text-foreground">{new Intl.NumberFormat(i18n.language).format(dashboard.user_count)}</strong>
              </div>
            </div>
            <div className="rounded-xl bg-purple-50 px-4 py-4 dark:bg-purple-950/25">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
                  <CalendarDays aria-hidden="true" className="h-5 w-5 text-purple-600" />
                  {t("surveyDashboard.surveysConducted")}
                </span>
                <strong className="text-xl tabular-nums text-foreground">{new Intl.NumberFormat(i18n.language).format(dashboard.total_count)}</strong>
              </div>
            </div>
          </div>
        </SurfacePanel>

        <ResponseTrend points={dashboard.response_trend ?? []} />
      </div>

      <SurfacePanel className="sd-panel sd-recent">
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
        <div className="sd-table-scroll" tabIndex={0} role="region" aria-label={t("surveyDashboard.recentSurveys")}>
          <table className="sd-table">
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
                  <td className="px-5 py-3 font-medium tabular-nums text-foreground">{new Intl.NumberFormat(i18n.language).format(survey.response_count)}</td>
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
