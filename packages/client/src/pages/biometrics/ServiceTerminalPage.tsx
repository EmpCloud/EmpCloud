import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Activity as ActivityIcon, ChevronRight, Clock3, Fingerprint, ListFilter, Monitor, Plus, ScanFace, SlidersHorizontal, Trash2 } from "lucide-react";
import api from "@/api/client";
import { DateRangePicker } from "@/components/DateRangePicker";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuthStore } from "@/lib/auth-store";
import { canSeeServiceTerminals, terminalAdminApi as adminApi } from "@/lib/service-terminal-access";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const field = `min-h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-sm ${focus} disabled:opacity-50`;
const panel = "min-w-0 rounded-xl border border-border bg-card";
const button = `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50 ${focus}`;
const secondaryButton = `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50 ${focus}`;

type Device = { id: number; name: string; role: "primary" | "secondary"; terminal_id: number | null };
type Terminal = { id: number; name: string };
type MealSlot = { id?: number; name: string; start: string; end: string };
type Settings = {
  cap_enabled: boolean; daily_cap: number; cooldown_enabled: boolean; cooldown_minutes: number;
  meal_slots_enabled: boolean; meal_slots: MealSlot[];
};
type Configuration = { terminals: Terminal[]; archived_terminals?: Terminal[]; devices: Device[]; settings: Settings };
type Punch = {
  id: number; user_id: number; local_date: string; verified_at_ms: number;
  terminal_name: string; first_name: string | null; last_name: string | null; email: string | null;
  meal?: { id: number; name: string } | null;
};

function assignment(devices: Device[], terminalId: number) {
  const connected = devices.filter((device) => Number(device.terminal_id) === Number(terminalId));
  return {
    primary: connected.find((device) => device.role === "primary")?.id ?? "",
    secondary: connected.filter((device) => device.role === "secondary").map(({ id }) => id),
  };
}

function message(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { error?: { message?: string } } } };
  return err?.response?.data?.error?.message ?? fallback;
}

function Mapping({ terminal, devices, pending, save }: {
  terminal: Terminal; devices: Device[]; pending: boolean;
  save: (primaryId: number | null, secondaryIds: number[]) => void;
}) {
  const { t } = useTranslation();
  const current = assignment(devices, terminal.id);
  const [primary, setPrimary] = useState(String(current.primary));
  const [secondary, setSecondary] = useState(current.secondary);
  const changed = primary !== String(current.primary) || secondary.length !== current.secondary.length ||
    secondary.some((id) => !current.secondary.includes(id));
  const deviceLabel = (device: Device) =>
    device.terminal_id !== null && Number(device.terminal_id) !== Number(terminal.id)
      ? `${device.name} (${t("serviceTerminals.assignedElsewhere")})` : device.name;
  return (
    <form className="min-w-0" onSubmit={(event) => {
      event.preventDefault();
      save(primary === "" ? null : Number(primary), secondary.map(Number));
    }}>
      <header className="border-b border-border px-5 py-4">
        <h2 className="break-words text-lg font-semibold tracking-tight">{terminal.name}</h2>
      </header>
      <div className="space-y-5 p-5">
        <label className="grid gap-2 text-sm font-medium">
          <span className="flex items-center gap-2"><ScanFace aria-hidden className="size-4 text-brand-600 dark:text-brand-400" />{t("serviceTerminals.primaryDevice")}</span>
          <select className={field} value={primary} onChange={(event) => setPrimary(event.target.value)}>
            <option value="">{t("serviceTerminals.unassigned")}</option>
            {devices.filter(({ role }) => role === "primary").map((device) =>
              <option key={device.id} value={device.id}>{deviceLabel(device)}</option>)}
          </select>
        </label>
        <fieldset className="min-w-0 space-y-1 text-sm">
          <legend className="mb-2 flex items-center gap-2 font-medium"><Monitor aria-hidden className="size-4 text-muted-foreground" />{t("serviceTerminals.secondaryDevices")}</legend>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
            {devices.filter(({ role }) => role === "secondary").map((device) => (
              <label key={device.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border px-3 py-2 last:border-0 hover:bg-muted/50 has-[:checked]:bg-brand-50 dark:has-[:checked]:bg-brand-950/40">
                <input type="checkbox" className={`size-4 shrink-0 accent-brand-600 ${focus}`} checked={secondary.includes(device.id)} onChange={(event) => {
                  setSecondary(event.target.checked ? [...secondary, device.id] : secondary.filter((id) => id !== device.id));
                }} />
                <span className="min-w-0 break-words">{deviceLabel(device)}</span>
              </label>
            ))}
            {!devices.some(({ role }) => role === "secondary") && <p className="p-3 text-muted-foreground">{t("serviceTerminals.noSecondary")}</p>}
          </div>
        </fieldset>
      </div>
      <footer className="flex justify-end border-t border-border px-5 py-3">
        <button className={button} disabled={pending || !changed}>{t("serviceTerminals.savePairing")}</button>
      </footer>
    </form>
  );
}

function TerminalSettings({ initial, save, pending }: {
  initial: Settings; save: (settings: Settings) => void; pending: boolean;
}) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(initial);
  function editSlot(index: number, update: Partial<MealSlot>) {
    setSettings((previous) => ({ ...previous,
      meal_slots: previous.meal_slots.map((slot, position) => position === index ? { ...slot, ...update } : slot),
    }));
  }
  return (
    <form className={panel} onSubmit={(event) => { event.preventDefault(); save(settings); }}>
      <h2 className="flex items-center gap-2 border-b border-border px-5 py-4 font-semibold"><SlidersHorizontal aria-hidden className="size-4 text-muted-foreground" />{t("serviceTerminals.rules")}</h2>
      <div className="divide-y divide-border">
        <div className="space-y-3 p-5">
          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            {t("serviceTerminals.enableCap")}
            <input type="checkbox" className={`size-4 shrink-0 accent-brand-600 ${focus}`} checked={settings.cap_enabled} onChange={(e) =>
              setSettings({ ...settings, cap_enabled: e.target.checked })} />
          </label>
          <label className="grid gap-1.5 text-sm text-muted-foreground">{t("serviceTerminals.scansPerDay")}
            <input className={field} type="number" required min={1} max={1000} value={settings.daily_cap}
              onChange={(e) => setSettings({ ...settings, daily_cap: Number(e.target.value) })} />
          </label>
        </div>
        <div className="space-y-3 p-5">
          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            {t("serviceTerminals.enableCooldown")}
            <input type="checkbox" className={`size-4 shrink-0 accent-brand-600 ${focus}`} checked={settings.cooldown_enabled} onChange={(e) =>
              setSettings({ ...settings, cooldown_enabled: e.target.checked })} />
          </label>
          <label className="grid gap-1.5 text-sm text-muted-foreground">{t("serviceTerminals.cooldownMinutes")}
            <input className={field} type="number" required min={1} max={1440} value={settings.cooldown_minutes}
              onChange={(e) => setSettings({ ...settings, cooldown_minutes: Number(e.target.value) })} />
          </label>
        </div>
        <div className="space-y-3 p-5">
          <label className="flex items-center justify-between gap-3 text-sm font-medium">
            {t("serviceTerminals.enableMealSlots")}
            <input type="checkbox" className={`size-4 shrink-0 accent-brand-600 ${focus}`}
              checked={settings.meal_slots_enabled}
              onChange={(event) => setSettings({ ...settings, meal_slots_enabled: event.target.checked })} />
          </label>
          <p className="text-xs text-muted-foreground">{t("serviceTerminals.mealSlotHelp")}</p>
          {settings.meal_slots.map((slot, index) => (
            <fieldset key={slot.id ?? `new-${index}`} className="grid grid-cols-2 gap-2 rounded-lg border p-3">
              <label className="col-span-2 grid gap-1 text-xs">
                {t("serviceTerminals.mealName")}
                <input className={field} required maxLength={100} value={slot.name}
                  onChange={(event) => editSlot(index, { name: event.target.value })} />
              </label>
              <label className="grid gap-1 text-xs">
                {t("serviceTerminals.from")}
                <input type="time" className={field} required value={slot.start}
                  onChange={(event) => editSlot(index, { start: event.target.value })} />
              </label>
              <label className="grid gap-1 text-xs">
                {t("serviceTerminals.to")}
                <input type="time" className={field} required value={slot.end === "24:00" ? "00:00" : slot.end}
                  onChange={(event) => editSlot(index, { end: event.target.value === "00:00" ? "24:00" : event.target.value })} />
              </label>
              <button type="button" className={`${secondaryButton} col-span-2 justify-self-end`}
                onClick={() => setSettings({ ...settings, meal_slots: settings.meal_slots.filter((_, position) => position !== index) })}>
                <Trash2 aria-hidden className="size-4" />{t("serviceTerminals.removeSlot")}
              </button>
            </fieldset>
          ))}
          <button type="button" className={secondaryButton} disabled={settings.meal_slots.length >= 48}
            onClick={() => setSettings({ ...settings, meal_slots: [...settings.meal_slots, { name: "", start: "", end: "" }] })}>
            <Plus aria-hidden className="size-4" />{t("serviceTerminals.addSlot")}
          </button>
        </div>
      </div>
      <footer className="flex justify-end border-t border-border px-5 py-3">
        <button className={button} disabled={pending || JSON.stringify(initial) === JSON.stringify(settings)}>{t("serviceTerminals.saveRules")}</button>
      </footer>
    </form>
  );
}

function Activity({ terminals }: { terminals: Terminal[] }) {
  const { t } = useTranslation();
  const organizationId = useAuthStore((state) => state.user?.org_id);
  const [filters, setFilters] = useState<Record<string, string>>(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    return { from: today, to: today };
  });
  const [cursors, setCursors] = useState<number[]>([]);
  const before = cursors[cursors.length - 1];
  const activity = useQuery({
    queryKey: ["terminal-activity", organizationId, filters, before],
    queryFn: () => api.get<{ data: { punches: Punch[]; next: number | null; timezone: string } }>("/activity", {
      ...adminApi, params: { ...filters, before },
    }).then(({ data }) => data.data),
  });
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = new FormData(event.currentTarget).entries();
    setFilters(Object.fromEntries(Array.from(entries)
      .map(([key, value]) => [key, String(value).trim()])
      .filter(([, value]) => value !== "")));
    setCursors([]);
  }
  function updateRange(from: string, to: string) {
    setFilters(({ from: _from, to: _to, ...otherFilters }) =>
      from && to ? { ...otherFilters, from, to } : otherFilters);
    setCursors([]);
  }
  const punches = activity.data?.punches ?? [];
  return (
    <section className={panel} aria-busy={activity.isFetching}>
      <form onSubmit={apply} onReset={() => { setFilters({}); setCursors([]); }}
        className="grid items-end gap-3 border-b border-border p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)]">
        <label className="grid gap-1 text-sm">{t("serviceTerminals.employee")}<input name="employee" className={field} placeholder={t("serviceTerminals.search")} /></label>
        <input type="hidden" name="from" value={filters.from ?? ""} />
        <input type="hidden" name="to" value={filters.to ?? ""} />
        <DateRangePicker
          className="min-w-0 [&>button]:min-h-10 [&>button]:w-full [&>button]:justify-between"
          label={t("serviceTerminals.date")}
          from={filters.from ?? ""}
          to={filters.to ?? ""}
          onApply={updateRange}
          onClear={() => updateRange("", "")}
          allowEmpty
        />
        <label className="grid gap-1 text-sm">{t("serviceTerminals.terminal")}
          <select name="terminal_id" className={field}>
            <option value="">{t("serviceTerminals.allTerminals")}</option>
            {terminals.map((terminal) => <option key={terminal.id} value={terminal.id}>{terminal.name}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-2 lg:col-span-3">
          {Object.keys(filters).length > 0 && <button type="reset" className={secondaryButton}>{t("attendance.clearFilters")}</button>}
          <button className={button}><ListFilter aria-hidden className="size-4" />{t("serviceTerminals.applyFilters")}</button>
        </div>
      </form>
      {activity.isPending && <p role="status" className="p-5 text-sm text-muted-foreground">{t("serviceTerminals.loadingPunches")}</p>}
      {activity.isError && <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <p role="alert" className="text-sm text-destructive">{message(activity.error, t("serviceTerminals.failed"))}</p>
        <button type="button" className={secondaryButton} onClick={() => void activity.refetch()}>{t("common.retry")}</button>
      </div>}
      {activity.isSuccess && !punches.length && <EmptyState icon={ActivityIcon} title={t("serviceTerminals.noPunches")} />}
      {punches.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="bg-muted/60 text-muted-foreground"><tr>
              <th scope="col" className="px-4 py-3 text-start font-medium">{t("serviceTerminals.employee")}</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">{t("serviceTerminals.terminal")}</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">{t("serviceTerminals.mealName")}</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">{t("serviceTerminals.date")}</th>
              <th scope="col" className="px-4 py-3 text-start font-medium">{t("serviceTerminals.time")}</th>
            </tr></thead>
            <tbody>
              {punches.map((punch) => (
                <tr key={punch.id} className="border-t border-border">
                  <td className="px-4 py-3 font-medium">{[punch.first_name, punch.last_name].filter(Boolean).join(" ") || `#${punch.user_id}`}
                    {punch.email && <span className="block break-all text-xs font-normal text-muted-foreground">{punch.email}</span>}</td>
                  <td className="px-4 py-3">{punch.terminal_name}</td>
                  <td className="px-4 py-3">{punch.meal?.name ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{punch.local_date}</td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{new Date(Number(punch.verified_at_ms)).toLocaleTimeString(undefined, {
                    timeZone: activity.data?.timezone,
                  })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {(before || activity.data?.next) && <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
        {before && <button type="button" className={secondaryButton} onClick={() => setCursors(cursors.slice(0, -1))}>{t("common.previous")}</button>}
        {activity.data?.next && <button type="button" className={secondaryButton}
          onClick={() => { const next = activity.data?.next; if (next) setCursors([...cursors, next]); }}>{t("serviceTerminals.older")}</button>}
      </div>}
    </section>
  );
}

function TerminalDashboard({ activity, organizationId }: { activity: boolean; organizationId: number }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const key = ["service-terminal-configuration", organizationId];
  const config = useQuery({
    queryKey: key,
    queryFn: () => api.get<{ data: Configuration }>("/configuration", adminApi).then(({ data }) => data.data),
  });
  const [name, setName] = useState("");
  const [selectedId, setSelectedId] = useState<number>();
  const [revokeDevice, setRevokeDevice] = useState<Device | null>(null);
  const [rename, setRename] = useState<{ id: number; name: string } | null>(null);
  const [deleteTerminal, setDeleteTerminal] = useState<Terminal | null>(null);
  const changes = useMutation({
    mutationFn: (request: { method: "post" | "put" | "patch" | "delete"; url: string; data?: unknown }) =>
      api.request({ ...adminApi, ...request }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: ["terminal-activity", organizationId] }),
      ]);
    },
  });
  const data = config.data;
  const selected = data?.terminals.find((terminal) => Number(terminal.id) === selectedId) ?? data?.terminals[0];
  const selectedAssignment = selected && data ? assignment(data.devices, selected.id) : null;
  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
            {activity ? <ActivityIcon aria-hidden className="size-5" /> : <ScanFace aria-hidden className="size-5" />}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{activity ? t("serviceTerminals.activity") : t("serviceTerminals.title")}</h1>
        </div>
        <nav aria-label={t("serviceTerminals.title")} className="flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-muted/60 p-1">
          <Link aria-current={!activity ? "page" : undefined} to="/terminals"
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium aria-[current=page]:bg-card aria-[current=page]:shadow-sm ${focus}`}>
            <Monitor aria-hidden className="size-4" />{t("serviceTerminals.manage")}
          </Link>
          <Link aria-current={activity ? "page" : undefined} to="/terminals/activity"
            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium aria-[current=page]:bg-card aria-[current=page]:shadow-sm ${focus}`}>
            <Clock3 aria-hidden className="size-4" />{t("serviceTerminals.activity")}
          </Link>
        </nav>
      </header>
      {config.isPending && <p role="status" className="text-sm text-muted-foreground">{t("serviceTerminals.loadingTerminals")}</p>}
      {config.isError && <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
        <p role="alert" className="text-sm text-destructive">{message(config.error, t("serviceTerminals.failed"))}</p>
        <button type="button" className={secondaryButton} onClick={() => void config.refetch()}>{t("common.retry")}</button>
      </div>}
      {!activity && changes.isError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{message(changes.error, t("serviceTerminals.failed"))}</p>}
      {!activity && changes.isSuccess && <p role="status" className="rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:bg-brand-950/50 dark:text-brand-200">{t("serviceTerminals.saved")}</p>}
      {data && (activity ? <Activity terminals={[...data.terminals, ...(data.archived_terminals ?? [])]} /> : <>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,20rem)]">
          <section className={`${panel} grid md:grid-cols-[minmax(12rem,0.65fr)_minmax(0,1fr)]`}>
            <div className="min-w-0 border-b border-border md:border-b-0 md:border-e">
              <form className="grid gap-2 p-4" onSubmit={(event) => {
                event.preventDefault();
                changes.mutate({ method: "post", url: "/terminals", data: { name } }, {
                  onSuccess: (result) => {
                    setName("");
                    setSelectedId(Number(result.data.data.id));
                  },
                });
              }}>
                <label className="grid gap-1.5 text-sm font-medium">{t("serviceTerminals.name")}
                  <input className={field} value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
                </label>
                <button className={secondaryButton} disabled={changes.isPending || !name.trim()}><Plus aria-hidden className="size-4" />{t("serviceTerminals.add")}</button>
              </form>
              {data.terminals.length > 0 && <ul className="max-h-80 space-y-0.5 overflow-y-auto border-t border-border p-2">
                {data.terminals.map((terminal) => (
                  <li key={terminal.id}>
                    <button type="button" aria-pressed={terminal.id === selected?.id}
                      onClick={() => setSelectedId(Number(terminal.id))}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm hover:bg-muted aria-pressed:bg-brand-50 aria-pressed:text-brand-800 dark:aria-pressed:bg-brand-950/50 dark:aria-pressed:text-brand-200 ${focus}`}>
                      <Monitor aria-hidden className="size-4 shrink-0" />
                      <span className="min-w-0 flex-1 break-words font-medium">{terminal.name}</span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 rtl:rotate-180" />
                    </button>
                  </li>
                ))}
              </ul>}
            </div>
            {selected && selectedAssignment ? (
              <div className="min-w-0">
              <Mapping key={`${selected.id}:${JSON.stringify(selectedAssignment)}`} terminal={selected} devices={data.devices}
                pending={changes.isPending} save={(primary_id, secondary_ids) => changes.mutate({
                  method: "put", url: `/terminals/${selected.id}/devices`, data: { primary_id, secondary_ids },
                })} />
              {rename?.id === selected.id ? (
                <form className="flex flex-wrap items-end gap-2 border-t border-border p-4" onSubmit={(event) => {
                  event.preventDefault();
                  changes.mutate({ method: "patch", url: `/terminals/${selected.id}`, data: { name: rename.name.trim() } }, {
                    onSuccess: () => setRename(null),
                  });
                }}>
                  <label className="grid min-w-0 flex-1 basis-40 gap-1 text-sm">{t("serviceTerminals.name")}
                    <input className={field} value={rename.name} required maxLength={100}
                      onChange={(event) => setRename({ id: selected.id, name: event.target.value })} />
                  </label>
                  <button className={button} disabled={changes.isPending || !rename.name.trim() || rename.name.trim() === selected.name}>{t("common.save")}</button>
                  <button type="button" className={secondaryButton} disabled={changes.isPending} onClick={() => setRename(null)}>{t("common.cancel")}</button>
                </form>
              ) : (
                <div className="flex flex-wrap justify-end gap-2 border-t border-border p-4">
                  <button type="button" className={secondaryButton} disabled={changes.isPending}
                    onClick={() => setRename({ id: selected.id, name: selected.name })}>{t("common.edit")}</button>
                  <button type="button" className={secondaryButton} disabled={changes.isPending}
                    onClick={() => setDeleteTerminal(selected)}>{t("common.delete")}</button>
                </div>
              )}
              </div>
            ) : <EmptyState icon={Monitor} title={t("serviceTerminals.add")} />}
          </section>
          <TerminalSettings key={JSON.stringify(data.settings)} initial={data.settings} pending={changes.isPending}
            save={(settings) => changes.mutate({ method: "put", url: "/settings", data: settings })} />
        </div>
        <section className={panel}>
          <h2 className="flex items-center gap-2 px-5 py-4 font-semibold"><Monitor aria-hidden className="size-4 text-muted-foreground" />{t("serviceTerminals.registered")}</h2>
          {!data.devices.length && <EmptyState className="border-t border-border" icon={Fingerprint} title={t("serviceTerminals.registerHint")} />}
          {data.devices.map((device) => (
            <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm">
              <div className="flex min-w-0 items-center gap-3">
                {device.role === "primary" ? <ScanFace aria-hidden className="size-4 shrink-0 text-brand-600" /> : <Monitor aria-hidden className="size-4 shrink-0 text-muted-foreground" />}
                <div className="min-w-0">
                  <p className="break-words font-medium">{device.name}</p>
                  <p className="break-words text-xs text-muted-foreground">{data.terminals.find(({ id }) =>
                    Number(id) === Number(device.terminal_id))?.name ?? t("serviceTerminals.unassigned")}</p>
                </div>
                <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                  {device.role === "primary" ? t("serviceTerminals.primary") : t("serviceTerminals.secondary")}
                </span>
              </div>
              <button type="button" className={secondaryButton} disabled={changes.isPending}
                aria-label={t("serviceTerminals.confirmRevoke", { name: device.name })} onClick={() => setRevokeDevice(device)}>
                <Trash2 aria-hidden className="size-4 text-destructive" />{t("serviceTerminals.revoke")}
              </button>
            </div>
          ))}
        </section>
      </>)}
      {deleteTerminal && <ConfirmDialog open variant="danger" loading={changes.isPending}
        title={t("serviceTerminals.deleteTerminal", { name: deleteTerminal.name })}
        description={t("serviceTerminals.deleteTerminalHelp")}
        confirmText={t("common.delete")}
        onCancel={() => { if (!changes.isPending) setDeleteTerminal(null); }}
        onConfirm={() => changes.mutate({ method: "delete", url: `/terminals/${deleteTerminal.id}` }, {
          onSuccess: () => { setDeleteTerminal(null); setRename(null); },
          onError: () => setDeleteTerminal(null),
        })} />}
      <ConfirmDialog open={revokeDevice !== null} variant="danger" loading={changes.isPending}
        title={t("serviceTerminals.confirmRevoke", { name: revokeDevice?.name ?? "" })}
        confirmText={t("serviceTerminals.revoke")}
        onCancel={() => { if (!changes.isPending) setRevokeDevice(null); }}
        onConfirm={() => {
          if (!revokeDevice) return;
          changes.mutate({ method: "delete", url: `/devices/${revokeDevice.id}` }, {
            onSuccess: () => setRevokeDevice(null),
            onError: () => setRevokeDevice(null),
          });
        }} />
    </main>
  );
}

export default function ServiceTerminalPage({ activity = false }: { activity?: boolean }) {
  const user = useAuthStore((state) => state.user);
  if (!user || !canSeeServiceTerminals(user)) return <Navigate to="/dashboard" replace />;
  return <TerminalDashboard key={user.org_id} organizationId={user.org_id} activity={activity} />;
}
