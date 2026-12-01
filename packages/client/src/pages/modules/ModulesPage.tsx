import { useModules, useSubscriptions, useCreateSubscription, useCancelSubscription } from "@/api/hooks";
import { Package, Check, Plus, ChevronDown, ChevronUp, Building2, X, Users, CreditCard, Calendar, Sparkles, Loader2 } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/api/client";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/lib/auth-store";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, SurfacePanel } from "@/components/ui/PagePattern";

type PublicTier = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  price_per_seat: number | null; // smallest currency unit, null = not priced in this currency
};

type PublicCycle = {
  cycle: string;
  label: string;
  discount_pct: number;
  months_in_cycle: number;
  // If set and the org currency matches, this absolute per-seat amount
  // replaces the (monthlyPerSeat × (1 - discount%) × months) calc.
  override_amount_per_seat: number | null;
};

type PublicPricing = {
  currency: string;
  tiers: PublicTier[];
  cycles: PublicCycle[];
};

function formatMoney(amount: number, currency: string, locale: string) {
  const major = amount / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toLocaleString(locale, { maximumFractionDigits: 2 })}`;
  }
}

const ADMIN_ROLES = ["org_admin", "hr_admin"];

interface SubscribeModalProps {
  module: any;
  onClose: () => void;
  onSubscribe: (data: { module_id: number; plan_tier: string; total_seats: number; billing_cycle: string }) => Promise<void>;
  isLoading: boolean;
}

function SubscribeModal({ module, onClose, onSubscribe, isLoading }: SubscribeModalProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage || i18n.language || "en";
  const [totalSeats, setTotalSeats] = useState(10);

  // Pull every plan / price / cycle from the DB. Currency comes from the
  // org's settings (server resolves it). The query refetches whenever
  // seat count crosses a band boundary so volume-discount tiers show the
  // right price for the current input.
  const pricingQ = useQuery<{ data: PublicPricing }>({
    queryKey: ["public-pricing", totalSeats],
    queryFn: () =>
      api
        .get("/modules/pricing/public", { params: { seats: totalSeats } })
        .then((r) => r.data),
  });
  const pricing = pricingQ.data?.data;
  const tiers = pricing?.tiers ?? [];
  const cycles = pricing?.cycles ?? [];
  const currency = pricing?.currency || "INR";

  // Seed selections from whatever the server returns (first tier with a
  // price, first cycle). useState callbacks would also work but a
  // controlled fallback to the first match on every render keeps the
  // selection stable across band changes.
  const [planTier, setPlanTier] = useState<string>("");
  const [billingCycle, setBillingCycle] = useState<string>("");
  const selectedTier =
    tiers.find((t) => t.slug === planTier) ||
    tiers.find((t) => t.price_per_seat != null) ||
    tiers[0];
  const selectedCycle =
    cycles.find((c) => c.cycle === billingCycle) || cycles[0];

  const monthlyPerSeat = selectedTier?.price_per_seat ?? 0;
  const monthsInCycle = selectedCycle?.months_in_cycle ?? 1;
  // Override path: if admin set an absolute per-seat per-cycle amount for
  // this currency, use it directly. Treat 0 as "no override" because a 0
  // would silently zero the total -- if the admin wanted a free cycle
  // they should have picked the free tier.
  const override =
    selectedCycle?.override_amount_per_seat != null &&
    selectedCycle.override_amount_per_seat > 0
      ? selectedCycle.override_amount_per_seat
      : null;
  const perSeatPerCycle =
    override != null
      ? override
      : Math.round(
          monthlyPerSeat * (1 - (Number(selectedCycle?.discount_pct) || 0) / 100) * monthsInCycle,
        );
  const totalAmount = perSeatPerCycle * totalSeats;
  const moduleNameKey = `modules.${module.slug}.name`;
  const translatedModuleName = t(moduleNameKey);
  const moduleName = translatedModuleName === moduleNameKey ? module.name : translatedModuleName;
  const cycleLabel = (cycle: PublicCycle | undefined) => {
    if (!cycle) return "—";
    const key = `subscriptionsPage.billingCycle.${cycle.cycle}`;
    const translated = t(key);
    return translated === key ? cycle.label : translated;
  };
  const totalPeriod = (() => {
    const months = selectedCycle?.months_in_cycle ?? 1;
    if (months === 1) return t("modulesPage.subscribeModal.perMonth");
    if (months === 3) return t("modulesPage.subscribeModal.perQuarter");
    if (months === 12) return t("modulesPage.subscribeModal.perYear");
    return t("modulesPage.subscribeModal.perMonths", { months });
  })();

  const handleSubmit = async () => {
    if (!selectedTier || !selectedCycle) return;
    await onSubscribe({
      module_id: module.id,
      plan_tier: selectedTier.slug,
      total_seats: totalSeats,
      billing_cycle: selectedCycle.cycle,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscribe-modal-title"
        className="bg-card rounded-2xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h2 id="subscribe-modal-title" className="text-xl font-bold text-foreground">
              {t("modulesPage.subscribeModal.title", { module: moduleName })}
            </h2>
            <p className="text-[13px] text-muted-foreground mt-1">{t("modulesPage.subscribeModal.subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("modulesPage.subscribeModal.closeAria")} className="text-muted-foreground hover:text-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Plan Tier Selection */}
          <div>
            <label className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground mb-3">
              <CreditCard className="h-4 w-4" /> {t("modulesPage.subscribeModal.selectPlan")}
            </label>
            {pricingQ.isLoading ? (
              <div className="flex items-center justify-center py-6 text-[13px] text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("modulesPage.subscribeModal.loadingPlans")}
              </div>
            ) : tiers.length === 0 ? (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-3 text-[13px] text-amber-800 dark:text-amber-200">
                {t("modulesPage.subscribeModal.noPlans")}
              </div>
            ) : (
              <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${Math.min(tiers.length, 3)}, minmax(0, 1fr))` }}>
                {tiers.map((plan) => {
                  const isSelected = (selectedTier?.slug || "") === plan.slug;
                  return (
                    <button
                      key={plan.slug}
                      onClick={() => setPlanTier(plan.slug)}
                      className={`p-3 rounded-lg border-2 text-left transition-all ${
                        isSelected
                          ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40 ring-1 ring-brand-200"
                          : "border-border hover:border-brand-300 dark:hover:border-brand-800"
                      }`}
                    >
                      <div className="font-semibold text-[13px] text-foreground">{plan.name}</div>
                      <div className="text-[11px] text-muted-foreground mt-1">{plan.description}</div>
                      <div className="text-[13px] font-bold text-brand-600 dark:text-brand-400 mt-2 tabular-nums">
                        {plan.price_per_seat != null
                          ? t("modulesPage.subscribeModal.pricePerSeatMonthly", {
                              price: formatMoney(plan.price_per_seat, currency, locale),
                            })
                          : t("modulesPage.subscribeModal.notAvailable")}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Number of Seats */}
          <div>
            <label className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground mb-3">
              <Users className="h-4 w-4" /> {t("modulesPage.subscribeModal.seatsLabel")}
            </label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min={1}
                max={500}
                value={totalSeats}
                onChange={e => setTotalSeats(Number(e.target.value))}
                aria-label={t("modulesPage.subscribeModal.seatsSliderAria")}
                className="flex-1 accent-brand-600"
              />
              <input
                type="number"
                min={1}
                max={10000}
                value={totalSeats}
                onChange={e => setTotalSeats(Math.max(1, Number(e.target.value)))}
                aria-label={t("modulesPage.subscribeModal.seatsInputAria")}
                className="bg-card text-foreground w-20 px-3 py-2 border border-border rounded-md text-center text-[13px] font-medium focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">{t("modulesPage.subscribeModal.seatsDescription")}</p>
          </div>

          {/* Billing Cycle */}
          <div>
            <label className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground mb-3">
              <Calendar className="h-4 w-4" /> {t("modulesPage.subscribeModal.billingCycle")}
            </label>
            <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(cycles.length, 4))}, minmax(0, 1fr))` }}>
              {cycles.map((cycle) => {
                const isSelected = (selectedCycle?.cycle || "") === cycle.cycle;
                return (
                  <button
                    key={cycle.cycle}
                    onClick={() => setBillingCycle(cycle.cycle)}
                    className={`p-3 rounded-lg border-2 text-center transition-all ${
                      isSelected
                        ? "border-brand-500 bg-brand-50 dark:bg-brand-950/40 ring-1 ring-brand-200"
                        : "border-border hover:border-brand-300 dark:hover:border-brand-800"
                    }`}
                  >
                    <div className="font-semibold text-[13px] text-foreground">{cycleLabel(cycle)}</div>
                    {Number(cycle.discount_pct) > 0 && (
                      <div className="text-[11px] text-green-600 dark:text-green-400 font-medium mt-1">
                        {t("modulesPage.subscribeModal.savePercent", { percent: Number(cycle.discount_pct) })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Summary */}
          <div className="bg-muted rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-[13px] text-muted-foreground">
              <span>{t("modulesPage.subscribeModal.summaryPlan")}</span>
              <span className="font-medium">{selectedTier?.name || "—"}</span>
            </div>
            <div className="flex justify-between text-[13px] text-muted-foreground">
              <span>{t("modulesPage.subscribeModal.summaryPricePerSeat")}</span>
              <span className="tabular-nums">
                {t("modulesPage.subscribeModal.priceMonthly", { price: formatMoney(monthlyPerSeat, currency, locale) })}
              </span>
            </div>
            <div className="flex justify-between text-[13px] text-muted-foreground">
              <span>{t("modulesPage.subscribeModal.summarySeats")}</span>
              <span className="tabular-nums">{t("modulesPage.subscribeModal.users", { count: totalSeats })}</span>
            </div>
            <div className="flex justify-between text-[13px] text-muted-foreground">
              <span>{t("modulesPage.subscribeModal.summaryBillingCycle")}</span>
              <span>{cycleLabel(selectedCycle)}</span>
            </div>
            {selectedCycle && Number(selectedCycle.discount_pct) > 0 && (
              <div className="flex justify-between text-[13px] text-green-600 dark:text-green-400">
                <span>{t("modulesPage.subscribeModal.summaryDiscount")}</span>
                <span className="tabular-nums">-{Number(selectedCycle.discount_pct)}%</span>
              </div>
            )}
            <div className="border-t border-border pt-2 mt-2 flex justify-between text-lg font-bold text-foreground tabular-nums">
              <span>{t("modulesPage.subscribeModal.summaryTotal")}</span>
              <span>
                {formatMoney(totalAmount, currency, locale)}{totalPeriod}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-border bg-muted rounded-b-2xl">
          <button onClick={onClose} className="text-[13px] text-muted-foreground hover:text-foreground">
            {t("common.cancel")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={isLoading}
            className="flex items-center gap-2 bg-brand-600 text-white px-6 py-2.5 rounded-md text-[13px] font-medium hover:bg-brand-700 disabled:opacity-50 transition-colors"
          >
            {isLoading
              ? t("modulesPage.subscribeModal.subscribing")
              : t("modulesPage.subscribeModal.subscribeWithTotal", {
                  total: formatMoney(totalAmount, currency, locale),
                })}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ModulesPage() {
  const { t } = useTranslation();
  const { data: modules, isLoading } = useModules();
  const { data: subscriptions } = useSubscriptions();
  const createSub = useCreateSubscription();
  const cancelSub = useCancelSubscription();
  const [subscribing, setSubscribing] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [subscribeModule, setSubscribeModule] = useState<any>(null);
  const [confirmUnsubscribe, setConfirmUnsubscribe] = useState<number | null>(null);
  const user = useAuthStore((s) => s.user);
  const canManageSubscriptions = user ? ADMIN_ROLES.includes(user.role) : false;

  // #1493 — Client-side name/description override. If a translation at
  // `modules.<slug>.name` or `modules.<slug>.description` exists the UI uses
  // it; otherwise it falls back to the DB-stored value. This lets translators
  // localise module marketing copy without requiring backend changes.
  const translateModuleField = (slug: string, field: "name" | "description", fallback: string) => {
    const key = `modules.${slug}.${field}`;
    const translated = t(key);
    return translated && translated !== key ? translated : fallback;
  };

  const activeSubscriptions = subscriptions?.filter((s: any) => s.status !== "cancelled") || [];
  const subscribedModuleIds = new Set(activeSubscriptions.map((s: any) => s.module_id));
  const subscriptionByModuleId: Record<number, any> = {};
  for (const s of activeSubscriptions) {
    subscriptionByModuleId[s.module_id] = s;
  }

  const handleUnsubscribe = async (moduleId: number) => {
    const sub = subscriptionByModuleId[moduleId];
    if (!sub) return;
    try {
      await cancelSub.mutateAsync(sub.id);
      setToast(t('modulesPage.subscriptionCancelled'));
      setTimeout(() => setToast(null), 5000);
      setConfirmUnsubscribe(null);
    } catch {
      setToast(t('modulesPage.cancelFailed'));
      setTimeout(() => setToast(null), 5000);
    }
  };

  const handleSubscribe = async (data: { module_id: number; plan_tier: string; total_seats: number; billing_cycle: string }) => {
    setSubscribing(data.module_id);
    try {
      await createSub.mutateAsync(data);
      setToast(t('modulesPage.subscriptionCreated'));
      setTimeout(() => setToast(null), 5000);
      setSubscribeModule(null);
    } finally {
      setSubscribing(null);
    }
  };

  if (isLoading) return (
    <PageShell>
      <PageHeader size="prominent" icon={Package} title={t('modulesPage.title')} description={t('modulesPage.subtitle')} />
      <SurfacePanel className="divide-y divide-border" aria-busy="true">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className="flex animate-pulse items-center gap-4 p-5">
            <div className="h-12 w-12 rounded-xl bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 rounded bg-muted" />
              <div className="h-3 w-2/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </SurfacePanel>
    </PageShell>
  );

  const sortedModules = [...(modules || [])].sort((a: any, b: any) => {
    if (a.slug === "emp-hrms") return -1;
    if (b.slug === "emp-hrms") return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={Package}
        title={t('modulesPage.title')}
        description={t('modulesPage.subtitle')}
        meta={
          <>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-medium text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
              {sortedModules.length} {t('nav.modules').toLocaleLowerCase()}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              {activeSubscriptions.length} {t('modulesPage.subscribed').toLocaleLowerCase()}
            </span>
          </>
        }
      />

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-[13px] font-medium text-white shadow-lg">
          <Check aria-hidden="true" className="h-4 w-4" />
          {toast}
        </div>
      )}

      {subscribeModule && (
        <SubscribeModal
          module={subscribeModule}
          onClose={() => setSubscribeModule(null)}
          onSubscribe={handleSubscribe}
          isLoading={subscribing === subscribeModule.id}
        />
      )}

      {/* EMP AI Banner */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 p-5 text-white shadow-sm">
        <span aria-hidden="true" className="absolute -right-12 -top-20 h-52 w-52 rounded-full border border-white/15" />
        <span aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-4">
          <div aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <Sparkles className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-balance text-lg font-bold">{t('modulesPage.aiBannerTitle')}</h2>
            <p className="mt-1 max-w-4xl text-pretty text-[13px] leading-5 text-purple-100">
              {t('modulesPage.aiBannerDesc')}
            </p>
          </div>
        </div>
      </section>

      <SurfacePanel>
        <div className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-foreground">{t('modulesPage.title')}</h2>
            <p className="mt-0.5 text-[12px] text-muted-foreground">{t('modulesPage.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />{t('modulesPage.subscribed')}</span>
            <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />{t('modulesPage.notSubscribed')}</span>
          </div>
        </div>
        <div className="divide-y divide-border">
        {sortedModules.map((mod: any) => {
          const isSubscribed = subscribedModuleIds.has(mod.id);
          const isExpanded = expandedId === mod.id;
          const isHRMS = mod.slug === "emp-hrms";
          // #1493 — resolve localized name/description (falls back to DB value).
          const displayName = translateModuleField(mod.slug, "name", mod.name);
          const displayDescription = translateModuleField(mod.slug, "description", mod.description || "");
          const descPreview = displayDescription.substring(0, 180);
          const hasMore = displayDescription.length > 180;
          // #1448 — lookup the active subscription so we can show a clickable
          // seat-count tile that navigates to the users list filtered by this
          // module. See the tile below.
          const activeSub = subscriptionByModuleId[mod.id];

          return (
            <article
              key={mod.id}
              className={`relative p-5 transition-colors ${
                isHRMS
                  ? "bg-brand-50/40 dark:bg-brand-950/20"
                  : "hover:bg-muted/30"
              }`}
            >
              {isHRMS && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand-500" />}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div aria-hidden="true" className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${
                  isHRMS ? "bg-brand-100 dark:bg-brand-950/40" : "bg-brand-50 dark:bg-brand-950/40"
                }`}>
                  {isHRMS ? (
                    <Building2 className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                  ) : (
                    <Package className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="text-[16px] font-semibold text-foreground">{displayName}</h3>
                    <span translate="no" className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{mod.slug}</span>
                    {isHRMS && (
                      <span className="text-[11px] bg-brand-100 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 px-2 py-0.5 rounded-md font-medium">
                        {t('modulesPage.coreIncludedFree')}
                      </span>
                    )}
                    {!!mod.has_free_tier && !isHRMS && (
                      <span className="text-[11px] bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-md">{t('modulesPage.freeTier')}</span>
                    )}
                    {!mod.is_active && (
                      <span className="text-[11px] bg-muted text-muted-foreground px-2 py-0.5 rounded-md">{t('modulesPage.comingSoon')}</span>
                    )}
                  </div>

                  <p className="max-w-4xl break-words text-[13px] leading-relaxed text-muted-foreground">
                    {isExpanded ? displayDescription : descPreview}
                    {!isExpanded && hasMore && "…"}
                  </p>

                  {/* #1448 — Clickable seat-count tile. Shows "N of M seats" for
                      subscribed modules and links to /users?module=<slug> so
                      admins can drill into which employees have a seat. The
                      /users list may not filter by module server-side yet; if
                      not, landing on /users with the query param still gives
                      admins a starting point. */}
                  {isSubscribed && activeSub && (
                    <Link
                      to={`/users?module=${mod.slug}`}
                      className="mt-3 inline-flex min-h-8 items-center gap-2 rounded-md px-1 text-[11px] font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:text-brand-400 dark:hover:bg-brand-950/40"
                    >
                      <Users aria-hidden="true" className="h-3.5 w-3.5" />
                      {t('modulesPage.seatsAssigned', { used: activeSub.used_seats, total: activeSub.total_seats })}
                    </Link>
                  )}

                  {hasMore && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : mod.id)}
                      aria-expanded={isExpanded}
                      className="mt-2 flex min-h-8 items-center gap-1 rounded-md px-1 text-[11px] font-medium text-brand-600 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:text-brand-400 dark:hover:bg-brand-950/40"
                    >
                      {isExpanded ? (
                        <>{t('dashboard.showLess')} <ChevronUp aria-hidden="true" className="h-3 w-3" /></>
                      ) : (
                        <>{t('dashboard.readMore')} <ChevronDown aria-hidden="true" className="h-3 w-3" /></>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex-shrink-0 sm:ml-4">
                  {isHRMS ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-[12px] font-semibold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                      <Check aria-hidden="true" className="h-4 w-4" /> {t('modulesPage.active')}
                    </span>
                  ) : isSubscribed ? (
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <Check aria-hidden="true" className="h-4 w-4" /> {t('modulesPage.subscribed')}
                      </span>
                      {canManageSubscriptions && (
                        confirmUnsubscribe === mod.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-muted-foreground">{t('modulesPage.areYouSure')}</span>
                            <button
                              type="button"
                              onClick={() => handleUnsubscribe(mod.id)}
                              disabled={cancelSub.isPending}
                              className="text-[11px] bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 disabled:opacity-50"
                            >
                              {cancelSub.isPending ? t('modulesPage.cancelling') : t('modulesPage.yesCancel')}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUnsubscribe(null)}
                              className="text-[11px] text-muted-foreground hover:text-foreground px-2 py-1"
                            >
                              {t('common.no')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmUnsubscribe(mod.id)}
                            className="min-h-8 rounded-md px-2 text-[11px] font-medium text-red-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 dark:hover:bg-red-950/30"
                          >
                            {t('modulesPage.unsubscribe')}
                          </button>
                        )
                      )}
                    </div>
                  ) : canManageSubscriptions ? (
                    <button
                      type="button"
                      onClick={() => setSubscribeModule(mod)}
                      disabled={!mod.is_active}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 disabled:opacity-50"
                    >
                      <Plus aria-hidden="true" className="h-4 w-4" />
                      {t('modulesPage.subscribe')}
                    </button>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">{t('modulesPage.notSubscribed')}</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        </div>
      </SurfacePanel>
    </PageShell>
  );
}
