import "./wellness-programs.css";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import api from "@/api/client";
import { Heart, Dumbbell, Brain, Apple, Flower2, Users, Stethoscope, Sparkles, ChevronLeft, ChevronRight, Trophy, ArrowRight, CalendarDays, Layers, SlidersHorizontal, LayoutGrid, List, CheckCircle2, Star, Leaf, Loader2, X } from "lucide-react";

const PROGRAM_TYPE_CONFIG: Record<string, { label: string; icon: any }> = {
  fitness: { label: "Fitness", icon: Dumbbell },
  mental_health: { label: "Mental Health", icon: Brain },
  nutrition: { label: "Nutrition", icon: Apple },
  meditation: { label: "Meditation", icon: Flower2 },
  yoga: { label: "Yoga", icon: Sparkles },
  team_activity: { label: "Team Activity", icon: Users },
  health_checkup: { label: "Health Checkup", icon: Stethoscope },
  other: { label: "Other", icon: Heart },
};


export default function WellnessPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  const selectedType = params.get("type") || "";
  const typeFilter = PROGRAM_TYPE_CONFIG[selectedType] ? selectedType : "";
  const view = params.get("view") === "list" ? "list" : "grid";
  const [enrollMessage, setEnrollMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const queryClient = useQueryClient();
  const { data: programsData, isLoading, isError, refetch } = useQuery({
    queryKey: ["wellness-programs", page, typeFilter],
    queryFn: () => api.get("/wellness/programs", { params: { page, per_page: 12, ...(typeFilter ? { program_type: typeFilter } : {}), is_active: true } }).then(r => r.data),
  });
  const { data: summaryData, isLoading: summaryLoading, isError: summaryError, refetch: retrySummary } = useQuery({
    queryKey: ["wellness-summary"], queryFn: () => api.get("/wellness/summary").then(r => r.data.data),
  });
  const enrollMutation = useMutation({
    mutationFn: (programId: number) => api.post(`/wellness/programs/${programId}/enroll`),
    onMutate: () => setEnrollMessage(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-programs"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-dashboard"] });
      setEnrollMessage({ type: "success", text: t("wellnessPage.enroll.success") });
    },
    onError: () => setEnrollMessage({ type: "error", text: t("wellnessPage.enroll.error") }),
  });
  const programs = programsData?.data || [];
  const total = programsData?.meta?.total || 0;
  const totalPages = programsData?.meta?.total_pages || 1;
  const enrollments: any[] = summaryData?.enrolled_programs || [];
  const enrollmentStatus = new Map(enrollments.map(p => [String(p.program_id), p.enrollment_status]));
  const activeCount = enrollments.filter(p => p.enrollment_status === "enrolled" || p.enrollment_status === "in_progress").length;
  const number = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language).format(Number(value));
  const date = (value: string) => new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value));
  const changePage = (value: number) => setParams(previous => { const next = new URLSearchParams(previous); value > 1 ? next.set("page", String(value)) : next.delete("page"); return next; });
  const stats = [
    { icon: Heart, tone: "blue", label: t("wellnessPage.stats.checkInStreak"), value: t("wellnessPage.stats.checkInStreakValue", { count: summaryData?.checkin_streak || 0 }), to: "/wellness/check-in" },
    { icon: Layers, tone: "violet", label: t("wellnessPage.stats.activePrograms"), value: number(activeCount), to: "/wellness/my" },
    { icon: Trophy, tone: "purple", label: t("wellnessPage.stats.goalsCompleted"), value: number(summaryData?.completed_goals_count || 0), to: "/wellness/my" },
    { icon: Sparkles, tone: "gold", label: t("wellnessPage.stats.latestMood"), value: summaryData?.latest_mood ? t(`myWellness.mood.${summaryData.latest_mood}`, { defaultValue: summaryData.latest_mood }) : t("wellnessPage.stats.moodEmpty"), to: "/wellness/check-in" },
  ];
  return <div className="wellness-programs-page">
    <header className="wellprog-header"><div className="wellprog-brand"><span className="wellprog-brand-icon"><Flower2 aria-hidden="true" /></span><div><h1>{t("wellnessPage.header.title")}</h1><p>{t("wellnessPage.header.subtitle")}</p></div></div><nav aria-label={t("wellnessPage.header.title")}><Link to="/wellness/check-in" className="wellprog-checkin"><CalendarDays aria-hidden="true" />{t("wellnessPage.actions.dailyCheckIn")}</Link><Link to="/wellness/my" className="wellprog-primary"><Heart aria-hidden="true" />{t("wellnessPage.actions.myWellness")}</Link></nav></header>
    <div className="wellprog-stats">{stats.map(({ icon: Icon, tone, label, value, to }) => <Link to={to} className={`wellprog-stat wellprog-${tone}`} key={label}><svg viewBox="0 0 360 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100V95C80 72 108 110 182 91S288 22 360 45V100Z" /></svg><span className="wellprog-stat-icon"><Icon aria-hidden="true" /></span><div><strong>{summaryLoading || summaryError ? "—" : value}</strong><p>{label}</p></div></Link>)}</div>
    {summaryError && <div className="wellprog-message is-error" role="alert"><p>{t("wellnessPage.summaryError")}</p><button onClick={() => void retrySummary()}>{t("common.retry")}</button></div>}
    {enrollMessage && <div className={`wellprog-message ${enrollMessage.type === "error" ? "is-error" : ""}`} role={enrollMessage.type === "error" ? "alert" : "status"}><p>{enrollMessage.text}</p><button type="button" onClick={() => setEnrollMessage(null)} aria-label={t("common.close")}><X aria-hidden="true" /></button></div>}
    <div className="wellprog-toolbar"><div className="wellprog-filters"><label className="wellprog-select"><SlidersHorizontal aria-hidden="true" /><span className="sr-only">{t("wellnessPage.typeFilterLabel")}</span><select value={typeFilter} onChange={e => setParams(previous => { const next = new URLSearchParams(previous); e.target.value ? next.set("type", e.target.value) : next.delete("type"); next.delete("page"); return next; })}><option value="">{t("wellnessPage.filter.allTypes")}</option>{Object.entries(PROGRAM_TYPE_CONFIG).map(([key, { label }]) => <option key={key} value={key}>{t(`wellnessPage.programType.${key}`, { defaultValue: label })}</option>)}</select><ChevronRight className="wellprog-select-chevron" aria-hidden="true" /></label><span className="wellprog-available" aria-live="polite">{isLoading || isError ? "—" : t("wellnessPage.filter.programsAvailable", { count: total })}</span></div><div className="wellprog-views" role="group" aria-label={t("wellnessPage.viewLabel")}>{[{ value: "grid", icon: LayoutGrid }, { value: "list", icon: List }].map(({ value, icon: Icon }) => <button key={value} type="button" aria-label={t(`wellnessPage.${value}View`)} aria-pressed={view === value} onClick={() => setParams(previous => { const next = new URLSearchParams(previous); value === "list" ? next.set("view", "list") : next.delete("view"); return next; })}><Icon aria-hidden="true" /></button>)}</div></div>
    {isLoading ? <div className="wellprog-empty" role="status"><Loader2 className="wellprog-spinner" aria-hidden="true" /><p>{t("wellnessPage.list.loading")}</p></div> : isError ? <div className="wellprog-empty" role="alert"><p>{t("wellnessPage.loadError")}</p><button className="wellprog-primary" onClick={() => void refetch()}>{t("common.retry")}</button></div> : programs.length === 0 ? <div className="wellprog-empty"><Heart aria-hidden="true" /><p>{t("wellnessPage.list.empty")}</p></div> : <div className={`wellprog-cards ${view === "list" ? "is-list" : ""}`}>{programs.map((program: any, index: number) => {
      const cfg = PROGRAM_TYPE_CONFIG[program.program_type] || PROGRAM_TYPE_CONFIG.other;
      const Icon = cfg.icon;
      const Art = index % 3 === 0 ? Leaf : Icon;
      const status = enrollmentStatus.get(String(program.id));
      const enrolled = status !== undefined;
      const full = program.max_participants != null && Number(program.max_participants) > 0 && Number(program.enrolled_count) >= Number(program.max_participants);
      const pending = enrollMutation.isPending && String(enrollMutation.variables) === String(program.id);
      return <article className="wellprog-card" key={program.id} aria-labelledby={`wellprog-title-${program.id}`}>
        <div className="wellprog-card-top"><span className="wellprog-type"><Icon aria-hidden="true" />{t(`wellnessPage.programType.${program.program_type}`, { defaultValue: cfg.label })}</span>{program.points_reward > 0 && <span className="wellprog-points"><Star aria-hidden="true" />{t("wellnessPage.card.pointsReward", { count: program.points_reward })}</span>}</div>
        <div className="wellprog-card-body"><h2 id={`wellprog-title-${program.id}`}>{program.title}</h2>{program.description && <p>{program.description}</p>}<span className="wellprog-card-art" aria-hidden="true"><Art /></span></div>
        <div className="wellprog-card-meta">{program.start_date ? <span><CalendarDays aria-hidden="true" /><span>{date(program.start_date)} – {program.end_date ? date(program.end_date) : t("wellnessPage.card.ongoing")}</span></span> : <span><CalendarDays aria-hidden="true" />{t("wellnessPage.card.ongoing")}</span>}<span><Users aria-hidden="true" /><span>{t("wellnessPage.card.enrolledCount", { count: program.enrolled_count || 0 })}{program.max_participants ? ` / ${number(program.max_participants)}` : ""}</span></span></div>
        <button className={`wellprog-enroll ${enrolled ? "is-enrolled" : full ? "is-full" : ""}`} disabled={enrolled || full || summaryLoading || summaryError || enrollMutation.isPending} onClick={() => enrollMutation.mutate(program.id)}>{enrolled ? <><CheckCircle2 aria-hidden="true" />{status === "completed" ? t("myWellness.programStatus.completed") : t("wellnessPage.card.enrolledButton")}</> : full ? t("wellnessPage.full") : pending ? <><Loader2 className="wellprog-spinner" aria-hidden="true" />{t("wellnessPage.enrolling")}</> : <>{t("wellnessPage.card.enrollNow")}<ArrowRight aria-hidden="true" /></>}</button>
      </article>;
    })}</div>}
    {(totalPages > 1 || page > 1) && !isError && <nav className="wellprog-pagination" aria-label={t("wellnessPage.paginationLabel")}><button onClick={() => changePage(Math.max(1, page - 1))} disabled={page === 1} aria-label={t("common.previous")}><ChevronLeft aria-hidden="true" /></button><span>{t("wellnessPage.pagination.pageOf", { page, totalPages })}</span><button onClick={() => changePage(Math.min(totalPages, page + 1))} disabled={page >= totalPages} aria-label={t("common.next")}><ChevronRight aria-hidden="true" /></button></nav>}
  </div>;
}
