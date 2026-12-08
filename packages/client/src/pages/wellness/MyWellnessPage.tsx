import "./my-wellness.css";
import * as Dialog from "@radix-ui/react-dialog";
import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/api/client";
import { Link } from "react-router-dom";
import {
  Heart,
  Flame,
  Zap,
  Moon,
  Dumbbell,
  Target,
  Trophy,
  Plus,
  X,
  CheckCircle,
  ArrowUpRight,
  CalendarDays,
  Layers,
  Droplets,
  Footprints,
  BedDouble,
  Flower2,
  Star,
} from "lucide-react";
import { showToast } from "@/components/ui/Toast";
import { useTranslation } from "react-i18next";

const MOOD_EMOJI: Record<string, string> = {
  great: "😄",
  good: "🙂",
  okay: "😐",
  low: "😔",
  stressed: "😰",
};

const MOOD_COLOR: Record<string, string> = {
  great: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 border-green-200 dark:border-green-900/50",
  good: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/50",
  okay: "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/50",
  low: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-900/50",
  stressed: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/50",
};

const GOAL_TYPES = [
  { value: "steps", label: "Steps", unit: "steps" },
  { value: "exercise", label: "Exercise", unit: "minutes" },
  { value: "meditation", label: "Meditation", unit: "minutes" },
  { value: "water", label: "Water Intake", unit: "glasses" },
  { value: "sleep", label: "Sleep", unit: "hours" },
  { value: "custom", label: "Custom", unit: "" },
];

function WellnessModal({ title, onClose, restoreFocus, children }: { title: string; onClose: () => void; restoreFocus: () => void; children: React.ReactNode }) {
  const { t } = useTranslation();
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm" /><Dialog.Content className="mywell-dialog" aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); restoreFocus(); }}><div className="mb-5 flex items-center justify-between gap-4"><Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title><Dialog.Close asChild><button type="button" aria-label={t("common.close")} className="rounded-lg p-2 text-muted-foreground hover:bg-muted"><X className="h-5 w-5" aria-hidden="true" /></button></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}

export default function MyWellnessPage() {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const dialogReturnFocus = useRef<HTMLButtonElement | null>(null);
  const [showGoalForm, setShowGoalForm] = useState(false);
  // #1458 — filter tab for enrolled programs: active (default) vs completed.
  const [programsTab, setProgramsTab] = useState<"active" | "completed">("active");
  // Update-progress modal — replaces the native window.prompt() that was used
  // to collect the increment to add to a goal. `progressTarget` holds the goal
  // being updated; `progressInput` is the textbox value.
  const [progressTarget, setProgressTarget] = useState<{ id: number; current_value: number; unit: string } | null>(null);
  const [progressInput, setProgressInput] = useState("");
  const [goalForm, setGoalForm] = useState({
    title: "",
    goal_type: "exercise",
    target_value: "",
    unit: "minutes",
    frequency: "daily",
    start_date: new Date().toISOString().split("T")[0],
    end_date: "",
  });

  const { data: summary, isLoading, isError, refetch: retrySummary } = useQuery({
    queryKey: ["wellness-summary"],
    queryFn: () => api.get("/wellness/summary").then((r) => r.data.data),
  });

  const { data: goalsData, isError: goalsError, refetch: retryGoals } = useQuery({
    queryKey: ["wellness-goals"],
    queryFn: () => api.get("/wellness/goals").then((r) => r.data.data),
  });

  const { data: checkInsData, isError: checkInsError, refetch: retryCheckIns } = useQuery({
    queryKey: ["wellness-checkins"],
    queryFn: () => api.get("/wellness/check-ins", { params: { per_page: 14 } }).then((r) => r.data),
  });

  const createGoalMutation = useMutation({
    mutationFn: (data: any) => api.post("/wellness/goals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-goals"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      setShowGoalForm(false);
      setGoalForm({
        title: "",
        goal_type: "exercise",
        target_value: "",
        unit: "minutes",
        frequency: "daily",
        start_date: new Date().toISOString().split("T")[0],
        end_date: "",
      });
      showToast("success", t("myWellness.goalModal.createSuccess"));
    },
    onError: (err: any) => {
      showToast(
        "error",
        err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          t("myWellness.goalModal.errorCreateFailed"),
      );
    },
  });

  const updateGoalMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      api.put(`/wellness/goals/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-goals"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      setProgressTarget(null);
      setProgressInput("");
    },
    onError: () => showToast("error", t("myWellness.error.updateFailed")),
  });

  const completeProgramMutation = useMutation({
    mutationFn: (programId: number) =>
      api.post(`/wellness/programs/${programId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-dashboard"] });
    },
    onError: () => showToast("error", t("myWellness.error.completeFailed")),
  });

  const confirmProgress = () => {
    if (!progressTarget) return;
    const increment = parseInt(progressInput);
    if (!Number.isFinite(increment) || increment <= 0 || updateGoalMutation.isPending) return;
    updateGoalMutation.mutate({
      id: progressTarget.id,
      data: { current_value: progressTarget.current_value + increment },
    });
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (goalForm.start_date && goalForm.end_date && goalForm.end_date < goalForm.start_date) {
      showToast("error", t("myWellness.goalModal.errorEndBeforeStart"));
      return;
    }
    createGoalMutation.mutate({
      title: goalForm.title,
      goal_type: goalForm.goal_type,
      target_value: parseInt(goalForm.target_value),
      unit: goalForm.unit,
      frequency: goalForm.frequency,
      start_date: goalForm.start_date,
      end_date: goalForm.end_date || null,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("myWellness.header.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("myWellness.header.subtitle")}</p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-card rounded-lg border border-border p-4 text-center animate-pulse">
              <div className="h-6 w-6 bg-muted rounded mx-auto mb-2" />
              <div className="h-7 w-10 bg-muted rounded mx-auto mb-1" />
              <div className="h-3 w-16 bg-muted rounded mx-auto" />
            </div>
          ))}
        </div>
        <div className="bg-card rounded-lg border border-border p-4 animate-pulse">
          <div className="h-5 w-32 bg-muted rounded mb-4" />
          <div className="h-4 w-full bg-muted rounded mb-2" />
          <div className="h-4 w-3/4 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("myWellness.header.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("myWellness.header.subtitle")}</p>
        </div>
        <div className="bg-card rounded-lg border border-border p-8 text-center">
          <p className="text-muted-foreground" role="alert">{t("myWellness.error.loadFailed")}</p><button type="button" onClick={() => void retrySummary()} className="mt-4 rounded-lg border border-border px-4 py-2">{t("common.retry")}</button>
        </div>
      </div>
    );
  }

  const s = summary || {};
  const goals = goalsData || [];
  const checkIns = checkInsData?.data || [];
  const enrolled: any[] = s.enrolled_programs || [];
  const completedCount = enrolled.filter(ep => ep.enrollment_status === "completed").length;
  const activeCount = enrolled.length - completedCount;
  const visiblePrograms = enrolled.filter(ep => programsTab === "completed" ? ep.enrollment_status === "completed" : ep.enrollment_status !== "completed");
  const number = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language, options).format(Number(value));
  const goalIcons: Record<string, typeof Target> = { sleep: BedDouble, water: Droplets, steps: Footprints, exercise: Dumbbell, meditation: Flower2 };
  const unit = (value: string) => ["hours", "minutes", "steps", "glasses"].includes(value) ? t(`myWellness.units.${value}`) : value;
  const percent = (value: number) => Math.min(100, Math.max(0, Number(value) || 0));
  const date = (value: string, weekday = true) => new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, { ...(weekday ? { weekday: "short" as const } : {}), month: "short", day: "numeric" }).format(new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value));
  const stats = [
    { icon: Flame, tone: "blue", value: number(s.checkin_streak || 0), label: t("myWellness.stats.dayStreak") },
    { icon: Heart, tone: "violet", value: number(s.total_checkins || 0), label: t("myWellness.stats.totalCheckIns") },
    { icon: Zap, tone: "cyan", value: s.avg_energy_level != null ? number(s.avg_energy_level) : "—", label: t("myWellness.stats.avgEnergy") },
    { icon: Trophy, tone: "violet", value: number(s.completed_goals_count || 0), label: t("myWellness.stats.goalsDone") },
  ];

  return (
    <div className="my-wellness">
      <svg className="mywell-header-wave" viewBox="0 0 1400 150" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mywell-header-color"><stop stopColor="#dcefff" /><stop offset="1" stopColor="#e1d0f5" /></linearGradient></defs><path d="M0 0H1400V15C1260 92 1190 12 1040 48S830 142 680 80 470 4 330 68 130 65 0 20Z" fill="url(#mywell-header-color)" opacity=".65"/><path d="M0 0H1400V0C1230 40 1130 125 970 78S780 7 620 62 450 124 290 59 110 16 0 35Z" fill="#e5e0fa" opacity=".5" /></svg>
      <header className="mywell-heading"><div><h1>{t("myWellness.header.title")}</h1><p>{t("myWellness.header.subtitle")}</p></div><Link className="mywell-checkin" to="/wellness/check-in"><CalendarDays aria-hidden="true" />{t("myWellness.header.dailyCheckIn")}</Link></header>
      <div className="mywell-stats">{stats.map(({ icon: Icon, tone, value, label }) => <div className={`mywell-stat mywell-${tone}`} key={label}><svg className="mywell-wave" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100V95Q80 60 140 88T300 50V100Z" /></svg><span className="mywell-icon"><Icon aria-hidden="true" /></span><div><strong>{value}</strong><p>{label}</p></div></div>)}</div>

      <section className="mywell-panel" aria-labelledby="mywell-goals-title">
        <div className="mywell-panel-heading"><h2 id="mywell-goals-title"><Target aria-hidden="true" />{t("myWellness.goals.title")}</h2><button className="mywell-add" onClick={event => { dialogReturnFocus.current = event.currentTarget; setShowGoalForm(true); }}><Plus aria-hidden="true" />{t("myWellness.goals.addGoal")}</button></div>
        {goalsError ? <div className="mywell-empty" role="alert">{t("myWellness.error.loadFailed")} <button onClick={() => void retryGoals()}>{t("common.retry")}</button></div> : goals.length === 0 ? <p className="mywell-empty">{t("myWellness.goals.empty")}</p> : <div className="mywell-goals">{goals.map((goal: any) => {
          const progress = goal.target_value > 0 ? percent(Math.round(goal.current_value / goal.target_value * 100)) : 0;
          const Icon = goalIcons[goal.goal_type] || Target;
          return <article className="mywell-goal" key={goal.id}>
            <span className="mywell-icon mywell-cyan"><Icon aria-hidden="true" /></span>
            <div className="mywell-goal-copy"><div><h3>{goal.title}</h3><span className={`mywell-badge ${goal.status === "completed" ? "is-complete" : ""}`}>{goal.status === "completed" && <CheckCircle aria-hidden="true" />}{t(`myWellness.goalStatus.${goal.status}`, { defaultValue: goal.status })}</span></div><p><CalendarDays aria-hidden="true" />{t(`myWellness.goalFrequency.${goal.frequency}`, { defaultValue: goal.frequency })}<span className="mywell-divider" /> <Icon aria-hidden="true" />{t(`myWellness.goalType.${goal.goal_type}`, { defaultValue: goal.goal_type })}</p></div>
            <div className="mywell-progress" role="progressbar" aria-label={goal.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
            <div className="mywell-goal-value">{number(goal.current_value)} / {number(goal.target_value)} {unit(goal.unit)}{goal.status === "active" && <button className="mywell-update" onClick={event => { dialogReturnFocus.current = event.currentTarget; setProgressInput(""); setProgressTarget({ id: goal.id, current_value: Number(goal.current_value), unit: goal.unit }); }}><ArrowUpRight aria-hidden="true" />{t("myWellness.goals.update")}</button>}</div>
          </article>;
        })}</div>}
      </section>

      <section className="mywell-panel" aria-labelledby="mywell-programs-title">
        <div className="mywell-panel-heading"><h2 id="mywell-programs-title"><Layers aria-hidden="true" />{t("myWellness.programs.title")}</h2><div className="mywell-tabs" role="group" aria-label={t("myWellness.programs.title")}>{(["active", "completed"] as const).map(tab => <button key={tab} aria-pressed={programsTab === tab} onClick={() => setProgramsTab(tab)}>{t(tab === "active" ? "myWellness.programs.tabActive" : "myWellness.programs.tabCompleted", { count: tab === "active" ? activeCount : completedCount })}</button>)}</div></div>
        {visiblePrograms.length === 0 ? <p className="mywell-empty">{t(programsTab === "completed" ? "myWellness.programs.emptyCompleted" : "myWellness.programs.emptyActive")}</p> : <div className="mywell-programs">{visiblePrograms.map(ep => {
          const progress = percent(ep.progress_percentage);
          return <article key={ep.enrollment_id} className="mywell-program">
            <div className="mywell-program-header"><span className="mywell-icon mywell-violet"><Footprints aria-hidden="true" /></span><div><h3>{ep.title}</h3><p>{t(`wellnessDashboard.programType.${ep.program_type}`, { defaultValue: ep.program_type })}</p></div><span className="mywell-enrolled">{t(`myWellness.programStatus.${ep.enrollment_status}`, { defaultValue: ep.enrollment_status })}</span></div>
            <div className="mywell-program-progress"><div className="mywell-progress" role="progressbar" aria-label={ep.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div><span>{number(progress, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%</span></div>
            <footer>{ep.enrollment_status !== "completed" && <button disabled={completeProgramMutation.isPending} onClick={() => completeProgramMutation.mutate(ep.program_id)}><CheckCircle aria-hidden="true" />{t("myWellness.programs.markComplete")}</button>}{ep.points_reward > 0 && <span><Star aria-hidden="true" />{t("myWellness.programs.pointsReward", { points: ep.points_reward })}</span>}</footer>
          </article>;
        })}</div>}
      </section>

      <section className="mywell-panel" aria-labelledby="mywell-checkins-title"><div className="mywell-panel-heading"><h2 id="mywell-checkins-title"><CalendarDays aria-hidden="true" />{t("myWellness.checkIns.title")}</h2></div>
        {checkInsError ? <div className="mywell-empty" role="alert">{t("myWellness.error.loadFailed")} <button onClick={() => void retryCheckIns()}>{t("common.retry")}</button></div> : checkIns.length === 0 ? <p className="mywell-empty">{t("myWellness.checkIns.empty")}</p> : <div className="mywell-table-scroll" role="region" aria-labelledby="mywell-checkins-title" tabIndex={0}><table className="mywell-table"><thead><tr>{["colDate", "colMood", "colEnergy", "colSleep", "colExercise"].map(key => <th scope="col" key={key}>{t(`myWellness.checkIns.${key}`)}</th>)}</tr></thead><tbody>{checkIns.map((ci: any) => <tr key={ci.id}><td>{date(ci.check_in_date)}</td><td><span className="mywell-emoji" role="img" aria-label={t(`myWellness.mood.${ci.mood}`, { defaultValue: ci.mood })}>{MOOD_EMOJI[ci.mood] || "—"}</span></td><td><span className="mywell-energy" role="img" aria-label={t("myWellness.energyLabel", { value: ci.energy_level })}>{[1,2,3,4,5].map(n => <Zap key={n} aria-hidden="true" className={n <= ci.energy_level ? "is-filled" : ""} />)}</span></td><td>{ci.sleep_hours != null ? <span className="mywell-measure"><Moon aria-hidden="true" />{number(ci.sleep_hours, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} {unit("hours")}</span> : "—"}</td><td>{ci.exercise_minutes > 0 ? <span className="mywell-measure"><Footprints aria-hidden="true" />{number(ci.exercise_minutes)} {unit("minutes")}</span> : "—"}</td></tr>)}</tbody></table></div>}
        {s.mood_trend?.length > 0 && <details className="mywell-trend"><summary>{t("myWellness.moodTrend.title")}</summary><div>{[...s.mood_trend].reverse().map((day: any, index: number) => <div key={index} className={MOOD_COLOR[day.mood] || ""}><span aria-hidden="true">{MOOD_EMOJI[day.mood]}</span><strong>{t(`myWellness.mood.${day.mood}`, { defaultValue: day.mood })}</strong><small>{date(day.date, false)}</small></div>)}</div></details>}
      </section>

      {/* Create Goal Modal */}
      {showGoalForm && (
        <WellnessModal title={t("myWellness.goalModal.title")} onClose={() => setShowGoalForm(false)} restoreFocus={() => dialogReturnFocus.current?.focus()}>
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label htmlFor="mywell-goal-title" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelTitle")}</label>
                <input
                  type="text"
                  id="mywell-goal-title" name="title" value={goalForm.title}
                  onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                  required
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("myWellness.goalModal.placeholderTitle")}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mywell-goal-goal_type" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelGoalType")}</label>
                  <select
                    id="mywell-goal-goal_type" name="goal_type" value={goalForm.goal_type}
                    onChange={(e) => {
                      const gt = GOAL_TYPES.find((g) => g.value === e.target.value);
                      setGoalForm({
                        ...goalForm,
                        goal_type: e.target.value,
                        unit: gt?.unit || goalForm.unit,
                      });
                    }}
                    className="w-full px-3 py-2 border border-border rounded-md text-[13px] bg-card"
                  >
                    {GOAL_TYPES.map((gt) => (
                      <option key={gt.value} value={gt.value}>
                        {t(`myWellness.goalType.${gt.value}`, { defaultValue: gt.label })}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mywell-goal-frequency" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelFrequency")}</label>
                  <select
                    id="mywell-goal-frequency" name="frequency" value={goalForm.frequency}
                    onChange={(e) => setGoalForm({ ...goalForm, frequency: e.target.value })}
                    className="w-full px-3 py-2 border border-border rounded-md text-[13px] bg-card"
                  >
                    <option value="daily">{t("myWellness.goalFrequency.daily")}</option>
                    <option value="weekly">{t("myWellness.goalFrequency.weekly")}</option>
                    <option value="monthly">{t("myWellness.goalFrequency.monthly")}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mywell-goal-target_value" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelTargetValue")}</label>
                  <input
                    type="number"
                    id="mywell-goal-target_value" name="target_value" value={goalForm.target_value}
                    onChange={(e) => setGoalForm({ ...goalForm, target_value: e.target.value })}
                    required
                    min="1"
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                    placeholder={t("myWellness.goalModal.placeholderTargetValue")}
                  />
                </div>
                <div>
                  <label htmlFor="mywell-goal-unit" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelUnit")}</label>
                  <input
                    type="text"
                    id="mywell-goal-unit" name="unit" value={goalForm.unit}
                    onChange={(e) => setGoalForm({ ...goalForm, unit: e.target.value })}
                    required
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                    placeholder={t("myWellness.goalModal.placeholderUnit")}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="mywell-goal-start_date" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelStartDate")}</label>
                  <input
                    type="date"
                    id="mywell-goal-start_date" name="start_date" value={goalForm.start_date}
                    onChange={(e) => setGoalForm({ ...goalForm, start_date: e.target.value })}
                    required
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="mywell-goal-end_date" className="block text-sm font-medium text-muted-foreground mb-1">{t("myWellness.goalModal.labelEndDate")}</label>
                  <input
                    type="date"
                    id="mywell-goal-end_date" name="end_date" value={goalForm.end_date}
                    onChange={(e) => setGoalForm({ ...goalForm, end_date: e.target.value })}
                    min={goalForm.start_date || undefined}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  />
                </div>
              </div>
              {createGoalMutation.isError && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {(createGoalMutation.error as any)?.response?.data?.error?.message || t("myWellness.goalModal.errorCreateFailed")}
                </p>
              )}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="px-4 py-2 text-muted-foreground hover:bg-muted rounded-md text-[13px]"
                >
                  {t("myWellness.goalModal.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={createGoalMutation.isPending}
                  className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 text-sm font-medium disabled:opacity-50"
                >
                  {createGoalMutation.isPending ? t("myWellness.goalModal.creating") : t("myWellness.goalModal.submit")}
                </button>
              </div>
            </form>
        </WellnessModal>
      )}

      {/* Update-progress modal — replaces the native window.prompt() for
          collecting the increment to add to a goal. Styled to match the rest
          of the UI, with a number input, a Cancel, and a Confirm that fires
          the update. */}
      {progressTarget !== null && (
        <WellnessModal title={t("myWellness.progressModal.title")} onClose={() => { setProgressTarget(null); setProgressInput(""); }} restoreFocus={() => dialogReturnFocus.current?.focus()}>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("myWellness.progressModal.prompt", { current: progressTarget.current_value, unit: progressTarget.unit })}
            </p>
            <input
              autoFocus
              id="mywell-progress-input"
              aria-label={t("myWellness.progressModal.title")}
              min="1" step="1"
              type="number"
              value={progressInput}
              onChange={(e) => setProgressInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") confirmProgress(); }}
              placeholder={t("myWellness.progressModal.placeholder", { unit: progressTarget.unit })}
              className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 bg-card text-foreground"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setProgressTarget(null); setProgressInput(""); }}
                disabled={updateGoalMutation.isPending}
                className="px-3 py-1.5 text-sm border border-border rounded-lg hover:bg-muted disabled:opacity-50"
              >
                {t("myWellness.progressModal.cancel")}
              </button>
              <button
                type="button"
                onClick={confirmProgress}
                disabled={updateGoalMutation.isPending || !Number.isFinite(Number(progressInput)) || Number(progressInput) <= 0}
                className="px-3 py-1.5 text-sm bg-brand-600 text-white rounded-lg hover:bg-brand-700 disabled:opacity-50"
              >
                {updateGoalMutation.isPending ? t("myWellness.progressModal.saving") : t("myWellness.progressModal.submit")}
              </button>
            </div>
        </WellnessModal>
      )}
    </div>
  );
}
