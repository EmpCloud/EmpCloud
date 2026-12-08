import * as Dialog from "@radix-ui/react-dialog";
import "./wellness-dashboard.css";
import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import api from "@/api/client";
import {
  Heart,
  TrendingUp,
  Users,
  Trophy,
  Smile,
  Meh,
  Frown,
  Zap,
  Dumbbell,
  Target,
  Plus,
  X,
  Flower2,
  BarChart3,
  Layers,
  CalendarDays,
} from "lucide-react";
import { showToast } from "@/components/ui/Toast";

const MOOD_CONFIG: Record<string, { color: string; icon: any }> = {
  great: { color: "text-green-600 dark:text-green-400", icon: Smile },
  good: { color: "text-blue-600 dark:text-blue-400", icon: Smile },
  okay: { color: "text-amber-600 dark:text-amber-400", icon: Meh },
  low: { color: "text-orange-600 dark:text-orange-400", icon: Frown },
  stressed: { color: "text-red-600 dark:text-red-400", icon: Frown },
};

const PROGRAM_TYPES = [
  "fitness",
  "mental_health",
  "nutrition",
  "meditation",
  "yoga",
  "team_activity",
  "health_checkup",
  "other",
];

export default function WellnessDashboardPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    program_type: "fitness",
    start_date: "",
    end_date: "",
    max_participants: "",
    points_reward: "0",
  });

  const { data: dashboard, isLoading, isError } = useQuery({
    queryKey: ["wellness-dashboard"],
    queryFn: () => api.get("/wellness/dashboard").then((r) => r.data.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => api.post("/wellness/programs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-dashboard"] });
      setShowCreate(false);
      setForm({
        title: "",
        description: "",
        program_type: "fitness",
        start_date: "",
        end_date: "",
        max_participants: "",
        points_reward: "0",
      });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      showToast("error", t("wellnessDashboard.toast.endBeforeStart"));
      return;
    }
    createMutation.mutate({
      title: form.title,
      description: form.description || null,
      program_type: form.program_type,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      max_participants: form.max_participants ? parseInt(form.max_participants) : null,
      points_reward: parseInt(form.points_reward) || 0,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">{t("wellnessDashboard.loading")}</div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">{t("wellnessDashboard.error.load")}</div>
      </div>
    );
  }

  const d = dashboard || {};

  // Calculate mood bar widths
  const moodTotal = Object.values(d.mood_distribution || {}).reduce(
    (s: number, v: any) => s + Number(v),
    0
  ) as number;

  const number = (value: number) => new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language).format(value);
  const empty = t("wellnessDashboard.kpi.valueEmpty");
  const enrollmentCompletion = d.total_enrollments > 0
    ? Math.min(100, Math.round((d.completed_enrollments / d.total_enrollments) * 100)) : 0;
  const cards = [
    { tone: "mint", icon: Heart, label: t("wellnessDashboard.kpi.wellnessScore"), value: d.wellness_score != null ? t("wellnessDashboard.kpi.wellnessScoreValue", { score: d.wellness_score }) : empty },
    { tone: "blue", icon: TrendingUp, label: t("wellnessDashboard.kpi.activePrograms"), value: number(d.active_programs || 0), detail: t("wellnessDashboard.kpi.totalPrograms", { count: d.total_programs || 0 }) },
    { tone: "purple", icon: Users, label: t("wellnessDashboard.kpi.activeParticipants"), value: number(d.active_participants || 0), detail: t("wellnessDashboard.kpi.checkins30d", { count: d.checkin_count_30d || 0 }) },
    { tone: "gold", icon: Trophy, label: t("wellnessDashboard.kpi.goalCompletion"), value: t("wellnessDashboard.kpi.goalCompletionValue", { rate: d.goal_completion_rate || 0 }), detail: t("wellnessDashboard.kpi.goalsProgress", { completed: d.completed_goals || 0, total: d.total_goals || 0 }) },
  ];

  return (
    <div className="wellness-dashboard">
      <div className="wellness-heading">
        <div className="wellness-heading-copy">
          <div className="wellness-brand-icon"><Flower2 aria-hidden="true" /></div>
          <div>
            <h1>{t("wellnessDashboard.header.title")}</h1>
            <p>{t("wellnessDashboard.header.subtitle")}</p>
          </div>
        </div>
        <button ref={createButtonRef} onClick={() => setShowCreate(true)} className="wellness-create-button">
          <Plus className="h-4 w-4" aria-hidden="true" /> {t("wellnessDashboard.header.createProgram")}
        </button>
      </div>

      <div className="wellness-kpis">
        {cards.map(({ tone, icon: Icon, label, value, detail }) => (
          <Link to="/wellness" className={`wellness-kpi wellness-tone-${tone}`} key={tone}>
            <svg className="wellness-wave" viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true"><path d="M0 95 C90 65 140 130 230 94 S330 40 400 65 V110 H0Z" /></svg>
            <span className="wellness-icon-tile"><Icon aria-hidden="true" /></span>
            <div className="wellness-kpi-copy"><h2>{label}</h2><p className="wellness-kpi-value">{value}</p>{detail && <p className="wellness-kpi-detail">{detail}</p>}</div>
          </Link>
        ))}
      </div>

      <div className="wellness-panels">
        <section className="wellness-panel" aria-labelledby="wellness-mood-title">
          <div className="wellness-panel-heading">
            <h2 id="wellness-mood-title"><Smile aria-hidden="true" />{t("wellnessDashboard.mood.title")}</h2>
            <span className="wellness-period"><CalendarDays aria-hidden="true" />{t("wellnessDashboard.mood.period")}</span>
          </div>
          {moodTotal === 0 ? (
            <div className="wellness-empty">
              <svg viewBox="0 0 180 150" className="wellness-empty-art" aria-hidden="true">
                <defs><linearGradient id="wellness-clipboard" x2="1" y2="1"><stop stopColor="#fcfaff"/><stop offset="1" stopColor="#eee2ff"/></linearGradient></defs>
                <ellipse cx="90" cy="87" rx="68" ry="47" fill="#f0e5ff"/>
                <g transform="rotate(-14 90 78)"><rect x="47" y="30" width="86" height="108" rx="14" fill="url(#wellness-clipboard)" stroke="#b18aee" strokeWidth="3"/>
                <path d="M77 31v-6a9 9 0 0 1 18 0v6h12v11H65V31Z" fill="#dfcbfc" stroke="#b18aee" strokeWidth="3"/>
                <circle cx="90" cy="68" r="14" fill="#fff1c1" stroke="#f4bd48" strokeWidth="2"/><path d="M83 70q7 10 14 0" fill="none" stroke="#e9a332" strokeWidth="2" strokeLinecap="round"/><circle cx="85" cy="64" r="1.5" fill="#e9a332"/><circle cx="95" cy="64" r="1.5" fill="#e9a332"/>
                <rect x="64" y="103" width="12" height="18" rx="3" fill="#c9a8fb"/><rect x="84" y="94" width="12" height="27" rx="3" fill="#b88cf5"/><rect x="104" y="82" width="12" height="39" rx="3" fill="#9b63e9"/></g>
                <path d="m143 24 5-9m1 19 11-4M30 119l-5 5m10 0-1 7" stroke="#ba7aed" strokeWidth="3" strokeLinecap="round"/>
              </svg>
              <div><h3>{t("wellnessDashboard.mood.noData")}</h3><p>{t("wellnessDashboard.mood.emptyDescription")}</p></div>
            </div>
          ) : (
            <div className="wellness-moods">
              {Object.entries(MOOD_CONFIG).map(([key, cfg]) => {
                const count = Number(d.mood_distribution?.[key] || 0);
                const pct = Math.round((count / moodTotal) * 100);
                const Icon = cfg.icon;
                return <div className="wellness-mood-row" key={key}>
                  <Icon className={`h-5 w-5 ${cfg.color}`} aria-hidden="true" />
                  <span>{t(`wellnessDashboard.mood.${key}`)}</span>
                  <div className="wellness-track" role="progressbar" aria-label={t(`wellnessDashboard.mood.${key}`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
                  <strong>{t("wellnessDashboard.mood.percent", { pct })}</strong>
                </div>;
              })}
            </div>
          )}
        </section>

        <section className="wellness-panel" aria-labelledby="wellness-metrics-title">
          <div className="wellness-panel-heading"><h2 id="wellness-metrics-title"><BarChart3 aria-hidden="true" />{t("wellnessDashboard.metrics.title")}</h2></div>
          <div className="wellness-metric-rows">
            <div className="wellness-metric-row wellness-tone-gold">
              <span className="wellness-icon-tile"><Zap aria-hidden="true" /></span>
              <span>{t("wellnessDashboard.metrics.avgEnergyLevel")}</span>
              <strong>{d.avg_energy_level != null ? t("wellnessDashboard.metrics.avgEnergyLevelValue", { value: d.avg_energy_level }) : empty}</strong>
              <div className="wellness-track" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, (d.avg_energy_level || 0) / 5 * 100))}%` }} /></div>
            </div>
            <div className="wellness-metric-row wellness-tone-mint">
              <span className="wellness-icon-tile"><Dumbbell aria-hidden="true" /></span>
              <span>{t("wellnessDashboard.metrics.avgExerciseMinutes")}</span>
              <strong>{d.avg_exercise_minutes != null ? t("wellnessDashboard.metrics.avgExerciseMinutesValue", { value: d.avg_exercise_minutes }) : empty}</strong>
              <div className="wellness-track" aria-hidden="true" />
            </div>
            <div className="wellness-metric-row wellness-tone-purple">
              <span className="wellness-icon-tile"><Target aria-hidden="true" /></span>
              <div><span>{t("wellnessDashboard.metrics.totalEnrollments")}</span><p>{t("wellnessDashboard.metrics.completedEnrollments", { count: d.completed_enrollments || 0 })}</p></div>
              <strong>{number(d.total_enrollments || 0)}</strong>
              <div className="wellness-completion"><div className="wellness-track" role="progressbar" aria-label={t("wellnessDashboard.metrics.completedEnrollments", { count: d.completed_enrollments || 0 })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={enrollmentCompletion}><span style={{ width: `${enrollmentCompletion}%` }} /></div><b>{t("wellnessDashboard.mood.percent", { pct: enrollmentCompletion })}</b></div>
            </div>
          </div>
        </section>
      </div>

      <section className="wellness-panel wellness-programs" aria-labelledby="wellness-programs-title">
        <div className="wellness-panel-heading"><h2 id="wellness-programs-title"><Layers aria-hidden="true" />{t("wellnessDashboard.topPrograms.title")}</h2></div>
        <div className="wellness-table-scroll" tabIndex={0} role="region" aria-labelledby="wellness-programs-title">
          <table className="wellness-table">
            <thead><tr>{["colProgram", "colType", "colEnrolled", "colPoints", "colStatus"].map(key => <th scope="col" key={key}>{t(`wellnessDashboard.topPrograms.${key}`)}</th>)}</tr></thead>
            <tbody>{(d.top_programs || []).map((p: any) => (
              <tr key={p.id}>
                <td><Link to="/wellness" className="wellness-program-link"><span className="wellness-program-icon"><Dumbbell aria-hidden="true" /></span>{p.title}</Link></td>
                <td><span className="wellness-type-badge">{t(`wellnessDashboard.programType.${p.program_type}`, { defaultValue: p.program_type })}</span></td>
                <td>{p.max_participants ? t("wellnessDashboard.topPrograms.enrolledOfMax", { enrolled: p.enrolled_count, max: p.max_participants }) : number(p.enrolled_count || 0)}</td>
                <td>{p.points_reward > 0 ? <span className="wellness-points-badge">{t("wellnessDashboard.topPrograms.pointsReward", { points: p.points_reward })}</span> : <span className="wellness-muted">{t("wellnessDashboard.topPrograms.pointsEmpty")}</span>}</td>
                <td><span className={`wellness-status-badge ${p.is_active ? "is-active" : ""}`}><i aria-hidden="true" />{p.is_active ? t("wellnessDashboard.status.active") : t("wellnessDashboard.status.inactive")}</span></td>
              </tr>
            ))}</tbody>
          </table>
          {!d.top_programs?.length && <p className="wellness-no-programs">{t("wellnessDashboard.topPrograms.empty")}</p>}
        </div>
      </section>

      {/* Create Program Modal */}
      {showCreate && (
        <Dialog.Root open={showCreate} onOpenChange={setShowCreate}>
          <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" />
          <Dialog.Content onOpenAutoFocus={(event) => { event.preventDefault(); titleInputRef.current?.focus(); }} aria-describedby={undefined} onCloseAutoFocus={(event) => { event.preventDefault(); createButtonRef.current?.focus(); }} className="fixed left-1/2 top-1/2 z-50 w-[calc(100%_-_2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <Dialog.Title className="text-lg font-semibold text-foreground">{t("wellnessDashboard.modal.title")}</Dialog.Title>
              <button type="button" aria-label={t("wellnessDashboard.modal.cancel")} onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label htmlFor="wellness-title" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldTitle")}</label>
                <input
                  type="text"
                  ref={titleInputRef} id="wellness-title" value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("wellnessDashboard.modal.titlePlaceholder")}
                />
              </div>
              <div>
                <label htmlFor="wellness-description" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldDescription")}</label>
                <textarea
                  id="wellness-description" value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("wellnessDashboard.modal.descriptionPlaceholder")}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wellness-program_type" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldType")}</label>
                  <select
                    id="wellness-program_type" value={form.program_type}
                    onChange={(e) => setForm({ ...form, program_type: e.target.value })}
                    className="w-full px-3 py-2 border border-border rounded-md text-[13px] bg-card"
                  >
                    {PROGRAM_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {t(`wellnessDashboard.programType.${pt}`, { defaultValue: pt })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="wellness-max_participants" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldMaxParticipants")}</label>
                  <input
                    type="number"
                    id="wellness-max_participants" value={form.max_participants}
                    onChange={(e) => setForm({ ...form, max_participants: e.target.value })}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                    placeholder={t("wellnessDashboard.modal.maxParticipantsPlaceholder")}
                    min="1"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wellness-start_date" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldStartDate")}</label>
                  <input
                    type="date"
                    id="wellness-start_date" value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="wellness-end_date" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldEndDate")}</label>
                  <input
                    type="date"
                    id="wellness-end_date" value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    min={form.start_date || undefined}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="wellness-points_reward" className="block text-sm font-medium text-muted-foreground mb-1">{t("wellnessDashboard.modal.fieldPointsReward")}</label>
                <input
                  type="number"
                  id="wellness-points_reward" value={form.points_reward}
                  onChange={(e) => setForm({ ...form, points_reward: e.target.value })}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  min="0"
                />
              </div>
              {createMutation.isError && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {(createMutation.error as any)?.response?.data?.error?.message || t("wellnessDashboard.error.createProgram")}
                </p>
              )}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-muted-foreground hover:bg-muted rounded-md text-[13px]"
                >
                  {t("wellnessDashboard.modal.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 text-sm font-medium disabled:opacity-50"
                >
                  {createMutation.isPending ? t("wellnessDashboard.modal.submitting") : t("wellnessDashboard.modal.submit")}
                </button>
              </div>
            </form>
          </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </div>
  );
}
