import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { usePermissions } from "@/lib/use-permissions";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { showToast } from "@/components/ui/Toast";
import api from "@/api/client";
import { Link } from "react-router-dom";
import {
  Heart,
  Dumbbell,
  Brain,
  Apple,
  Flower2,
  Users,
  Stethoscope,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Trophy,
  ArrowRight,
  Trash2,
} from "lucide-react";

const PROGRAM_TYPE_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  fitness: { label: "Fitness", color: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300", icon: Dumbbell },
  mental_health: { label: "Mental Health", color: "bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300", icon: Brain },
  nutrition: { label: "Nutrition", color: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300", icon: Apple },
  meditation: { label: "Meditation", color: "bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300", icon: Flower2 },
  yoga: { label: "Yoga", color: "bg-pink-100 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300", icon: Sparkles },
  team_activity: { label: "Team Activity", color: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300", icon: Users },
  health_checkup: { label: "Health Checkup", color: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300", icon: Stethoscope },
  other: { label: "Other", color: "bg-muted text-muted-foreground", icon: Heart },
};

export default function WellnessPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState("");
  // #1375 — Surface enroll errors and confirmations inline
  const [enrollMessage, setEnrollMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const queryClient = useQueryClient();
  const { has } = usePermissions();
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; title: string } | null>(null);
  const removeProgram = useMutation({
    mutationFn: (id: number) => api.delete(`/wellness/programs/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wellness-programs"] });
      void queryClient.invalidateQueries({ queryKey: ["wellness-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      setDeleteTarget(null);
      showToast("success", "Program deactivated");
    },
    onError: (error: any) => showToast("error", error?.response?.data?.error?.message || "Unable to delete program"),
  });

  // Programs list
  const { data: programsData, isLoading } = useQuery({
    queryKey: ["wellness-programs", page, typeFilter],
    queryFn: () =>
      api
        .get("/wellness/programs", {
          params: {
            page,
            per_page: 12,
            ...(typeFilter ? { program_type: typeFilter } : {}),
            is_active: true,
          },
        })
        .then((r) => r.data),
  });

  // My summary (quick glance)
  const { data: summaryData } = useQuery({
    queryKey: ["wellness-summary"],
    queryFn: () => api.get("/wellness/summary").then((r) => r.data.data),
  });

  const enrollMutation = useMutation({
    mutationFn: (programId: number) =>
      api.post(`/wellness/programs/${programId}/enroll`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wellness-programs"] });
      queryClient.invalidateQueries({ queryKey: ["wellness-summary"] });
      setEnrollMessage({ type: "success", text: t("wellnessPage.enroll.success") });
      setTimeout(() => setEnrollMessage(null), 4000);
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        t("wellnessPage.enroll.error");
      setEnrollMessage({ type: "error", text: msg });
      setTimeout(() => setEnrollMessage(null), 5000);
    },
  });

  const programs = programsData?.data || [];
  const total = programsData?.meta?.total || 0;
  const totalPages = programsData?.meta?.total_pages || 1;
  const enrolledProgramIds = new Set<number>(
    (summaryData?.enrolled_programs || []).map((p: any) => p.program_id)
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {enrollMessage && (
        <div
          className={`p-3 rounded-md border text-sm ${
            enrollMessage.type === "success"
              ? "bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900 text-green-700 dark:text-green-300"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          {enrollMessage.text}
        </div>
      )}
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("wellnessPage.header.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("wellnessPage.header.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/wellness/check-in"
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
          >
            {t("wellnessPage.actions.dailyCheckIn")}
          </Link>
          <Link
            to="/wellness/my"
            className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors text-sm font-medium"
          >
            {t("wellnessPage.actions.myWellness")}
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      {/* #1538 — Each stat card is now a <Link> so the cards are
          clickable and route to the relevant destination page. Previously
          these were plain <div>s, so clicking them did nothing. */}
      {summaryData && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Link
            to="/wellness/check-in"
            className="block text-left w-full bg-card rounded-lg border border-border p-4 transition-colors duration-150 hover:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-green-100 dark:bg-green-950/40 flex items-center justify-center">
                <Heart className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("wellnessPage.stats.checkInStreak")}</p>
                <p className="text-xl font-semibold tabular-nums text-foreground">
                  {t("wellnessPage.stats.checkInStreakValue", { count: summaryData.checkin_streak })}
                </p>
              </div>
            </div>
          </Link>
          <Link
            to="/wellness/my"
            className="block text-left w-full bg-card rounded-lg border border-border p-4 transition-colors duration-150 hover:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-blue-100 dark:bg-blue-950/40 flex items-center justify-center">
                <Dumbbell className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("wellnessPage.stats.activePrograms")}</p>
                <p className="text-xl font-semibold tabular-nums text-foreground">{summaryData.enrolled_programs?.length || 0}</p>
              </div>
            </div>
          </Link>
          <Link
            to="/wellness/my"
            className="block text-left w-full bg-card rounded-lg border border-border p-4 transition-colors duration-150 hover:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-purple-100 dark:bg-purple-950/40 flex items-center justify-center">
                <Trophy className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("wellnessPage.stats.goalsCompleted")}</p>
                <p className="text-xl font-semibold tabular-nums text-foreground">{summaryData.completed_goals_count || 0}</p>
              </div>
            </div>
          </Link>
          <Link
            to="/wellness/check-in"
            className="block text-left w-full bg-card rounded-lg border border-border p-4 transition-colors duration-150 hover:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("wellnessPage.stats.latestMood")}</p>
                <p className="text-xl font-bold text-foreground capitalize">{summaryData.latest_mood || t("wellnessPage.stats.moodEmpty")}</p>
              </div>
            </div>
          </Link>
        </div>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 border border-border rounded-md text-[13px] bg-card"
        >
          <option value="">{t("wellnessPage.filter.allTypes")}</option>
          {Object.entries(PROGRAM_TYPE_CONFIG).map(([key, { label }]) => (
            <option key={key} value={key}>
              {t(`wellnessPage.programType.${key}`, { defaultValue: label })}
            </option>
          ))}
        </select>
        <span className="text-sm text-muted-foreground">
          {t("wellnessPage.filter.programsAvailable", { count: total })}
        </span>
      </div>

      {/* Programs Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">{t("wellnessPage.list.loading")}</div>
      ) : programs.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-lg border border-border">
          <Heart className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
          <p className="text-muted-foreground">{t("wellnessPage.list.empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {programs.map((program: any) => {
            const cfg = PROGRAM_TYPE_CONFIG[program.program_type] || PROGRAM_TYPE_CONFIG.other;
            const Icon = cfg.icon;
            const cfgTokens = cfg.color.split(" ");
            const boxBgClasses = cfgTokens.filter((c) => c.includes("bg-")).join(" ");
            const iconTextClasses = cfgTokens.filter((c) => c.includes("text-")).join(" ");
            return (
              <div
                key={program.id}
                className="bg-card rounded-lg border border-border p-4 hover:border-brand-400 transition-colors duration-150"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-md ${boxBgClasses} flex items-center justify-center`}>
                      <Icon className={`h-5 w-5 ${iconTextClasses}`} />
                    </div>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${cfg.color}`}>
                      {t(`wellnessPage.programType.${program.program_type}`, { defaultValue: cfg.label })}
                    </span>
                  </div>
                  {program.points_reward > 0 && (
                    <span className="text-[11px] tabular-nums font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md">
                      {t("wellnessPage.card.pointsReward", { count: program.points_reward })}
                    </span>
                  )}
                </div>

                <div className="mb-2 flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-foreground">{program.title}</h3>
                  {has("wellness:manage") && <button type="button" onClick={() => setDeleteTarget({ id: program.id, title: program.title })} aria-label={`Delete ${program.title}`} className="rounded-md p-2 text-muted-foreground hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/40"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>}
                </div>
                {program.description && (
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{program.description}</p>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
                  {program.start_date && (
                    <span>
                      {new Date(program.start_date).toLocaleDateString()} —{" "}
                      {program.end_date
                        ? new Date(program.end_date).toLocaleDateString()
                        : t("wellnessPage.card.ongoing")}
                    </span>
                  )}
                  <span>
                    {t("wellnessPage.card.enrolledCount", { count: program.enrolled_count })}
                    {program.max_participants ? ` / ${program.max_participants}` : ""}
                  </span>
                </div>

                {enrolledProgramIds.has(program.id) ? (
                  <button
                    disabled
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-900 rounded-md text-[13px] font-medium cursor-not-allowed"
                  >
                    {t("wellnessPage.card.enrolledButton")}
                  </button>
                ) : (
                  <button
                    onClick={() => enrollMutation.mutate(program.id)}
                    disabled={enrollMutation.isPending}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors text-sm font-medium disabled:opacity-50"
                  >
                    {t("wellnessPage.card.enrollNow")} <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg border border-border disabled:opacity-50 hover:bg-muted"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-muted-foreground">
            {t("wellnessPage.pagination.pageOf", { page, totalPages })}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg border border-border disabled:opacity-50 hover:bg-muted"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete program?" description={`?${deleteTarget?.title}? will be deactivated and removed from available programs. Existing enrollment records will be retained.`} confirmText="Delete" variant="danger" loading={removeProgram.isPending} onConfirm={() => { if (deleteTarget) removeProgram.mutate(deleteTarget.id); }} onCancel={() => { if (!removeProgram.isPending) setDeleteTarget(null); }} />
    </div>
  );
}
