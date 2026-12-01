// =============================================================================
// EMP CLOUD — Roles & Permissions
// Settings → Roles & Permissions. List + role-builder modal in one file so
// the create / edit flows share state cleanly.
//
// System roles (org_admin, hr_admin, manager, employee) are editable per
// org — the backend transparently forks the global template into an
// org-scoped copy on first edit so org A's edits don't leak into org B.
// =============================================================================

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Shield,
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Search,
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Lock,
  Sparkles,
  UsersRound,
  KeyRound,
} from "lucide-react";
import api from "@/api/client";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell, StatCard, StatGrid, SurfacePanel } from "@/components/ui/PagePattern";

interface Role {
  id: number;
  name: string;
  description: string | null;
  organization_id: number | null;
  type: number; // 0 = system, 1 = custom
  is_active: boolean;
  permissions: string[];
}

interface PermissionDef {
  key: string;
  label: string;
  group: string;
  scope?: "own" | "team" | "all";
  description: string;
}

interface CataloguePayload {
  permissions: PermissionDef[];
  grouped: Record<string, PermissionDef[]>;
  keys: string[];
}

// English fallbacks; the live UI resolves these via t(`roles.${name}`) so
// the active locale wins. Kept here so the modal placeholder + builder
// title can still read them when i18n isn't ready yet.
const SYSTEM_ROLE_LABELS: Record<string, string> = {
  org_admin: "Org Admin",
  hr_admin: "HR Admin",
  manager: "Manager",
  employee: "Employee",
};

export default function RolesPage() {
  const { t } = useTranslation();
  const tx = (k: string, opts?: Record<string, unknown>) =>
    t(`roles.page.${k}`, opts ?? {});
  // Localized role label resolver: system roles get the `roles.<name>` key,
  // custom roles fall through to the user-entered name.
  const localizedRoleName = (role: Role): string => {
    if (role.type === 0) {
      return t(`roles.${role.name}`, { defaultValue: SYSTEM_ROLE_LABELS[role.name] || role.name }) as string;
    }
    return role.name;
  };
  // System roles ship with English descriptions in the DB seed. Override
  // them client-side per locale so the cards localize too.
  const localizedRoleDescription = (role: Role): string | null => {
    if (role.type === 0) {
      return t(`roles.descriptions.${role.name}`, { defaultValue: role.description ?? "" }) as string;
    }
    return role.description;
  };
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<{ role: Role | null; mode: "create" | "edit" } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Role | null>(null);

  const { data: roles = [], isLoading } = useQuery<Role[]>({
    queryKey: ["roles-list"],
    queryFn: () => api.get("/roles").then((r) => r.data?.data ?? []),
  });

  const { data: catalogue } = useQuery<CataloguePayload>({
    queryKey: ["roles-permissions-catalogue"],
    queryFn: () => api.get("/roles/permissions").then((r) => r.data?.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/roles/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles-list"] });
      setConfirmDelete(null);
    },
  });

  const systemRoles = roles.filter((r) => r.type === 0);
  const customRoles = roles.filter((r) => r.type === 1);

  return (
    <PageShell>
      <PageHeader
        title={tx("title")}
        description={tx("subtitle")}
        icon={Shield}
        size="prominent"
        actions={(
          <button
            type="button"
            onClick={() => setEditing({ role: null, mode: "create" })}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:w-auto"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {tx("newCustomRole")}
          </button>
        )}
      />

      <StatGrid>
        <StatCard
          icon={UsersRound}
          label={tx("totalRolesLabel")}
          value={roles.length}
          detail={tx("totalRolesDetail")}
          tone="brand"
        />
        <StatCard
          icon={Lock}
          label={tx("systemRolesTitle")}
          value={systemRoles.length}
          detail={tx("systemRolesMetricDetail")}
          tone="violet"
        />
        <StatCard
          icon={Sparkles}
          label={tx("customRolesTitle")}
          value={customRoles.length}
          detail={tx("customRolesMetricDetail")}
          tone="success"
        />
        <StatCard
          icon={KeyRound}
          label={tx("availablePermissionsLabel")}
          value={catalogue?.permissions.length ?? 0}
          detail={tx("availablePermissionsDetail")}
          tone="warning"
        />
      </StatGrid>

      <RoleSection
        icon={Lock}
        title={tx("systemRolesTitle") as string}
        subtitle={tx("systemRolesSubtitle") as string}
        count={systemRoles.length}
      >
        {isLoading ? (
          <div role="status" aria-live="polite" className="flex min-h-32 items-center justify-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" /> {tx("loadingRoles")}
          </div>
        ) : systemRoles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-[13px] text-muted-foreground">
            {tx("noSystemRoles")}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {systemRoles.map((r) => (
              <RoleCard
                key={`sys-${r.id}`}
                role={r}
                displayName={localizedRoleName(r)}
                displayDescription={localizedRoleDescription(r)}
                isCustomized={r.organization_id !== null}
                onEdit={() => setEditing({ role: r, mode: "edit" })}
                onReset={r.organization_id !== null ? () => setConfirmDelete(r) : undefined}
              />
            ))}
          </div>
        )}
      </RoleSection>

      <RoleSection
        icon={Sparkles}
        title={tx("customRolesTitle") as string}
        subtitle={tx("customRolesSubtitle") as string}
        count={customRoles.length}
      >
        {customRoles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center text-[13px] text-muted-foreground">
            <Sparkles aria-hidden="true" className="mx-auto mb-3 h-7 w-7 text-brand-500" />
            <p className="text-pretty">
              {tx("noCustomRolesPrefix")}{" "}
              <button
                type="button"
                onClick={() => setEditing({ role: null, mode: "create" })}
                className="rounded font-semibold text-brand-600 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400"
              >
                {tx("noCustomRolesCreateOne")}
              </button>{" "}
              {tx("noCustomRolesSuffix")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {customRoles.map((r) => (
              <RoleCard
                key={`custom-${r.id}`}
                role={r}
                displayName={localizedRoleName(r)}
                displayDescription={localizedRoleDescription(r)}
                onEdit={() => setEditing({ role: r, mode: "edit" })}
                onDelete={() => setConfirmDelete(r)}
              />
            ))}
          </div>
        )}
      </RoleSection>

      {/* Editor modal */}
      {editing && catalogue && (
        <RoleBuilderModal
          mode={editing.mode}
          role={editing.role}
          catalogue={catalogue}
          onClose={() => setEditing(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ["roles-list"] });
            setEditing(null);
          }}
        />
      )}

      {/* Delete / reset confirmation */}
      {confirmDelete && (
        <ConfirmDialog
          role={confirmDelete}
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
          onCancel={() => setConfirmDelete(null)}
          error={deleteMutation.isError ? extractApiError(deleteMutation.error) : null}
        />
      )}
    </PageShell>
  );
}

function RoleSection({
  icon,
  title,
  subtitle,
  count,
  children,
}: {
  icon: typeof Lock;
  title: string;
  subtitle: string;
  count: number;
  children: React.ReactNode;
}) {
  const Icon = icon;
  return (
    <SurfacePanel>
      <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="mt-0.5 text-pretty text-[12px] text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <span className="inline-flex w-fit min-w-8 items-center justify-center rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
          {count}
        </span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </SurfacePanel>
  );
}

// ---------------------------------------------------------------------------
// Role card
// ---------------------------------------------------------------------------

function RoleCard({
  role,
  displayName,
  displayDescription,
  isCustomized,
  onEdit,
  onDelete,
  onReset,
}: {
  role: Role;
  displayName: string;
  displayDescription: string | null;
  isCustomized?: boolean;
  onEdit: () => void;
  onDelete?: () => void;
  onReset?: () => void;
}) {
  const { t } = useTranslation();
  const tx = (k: string, opts?: Record<string, unknown>) =>
    t(`roles.page.${k}`, opts ?? {});
  const isSystem = role.type === 0;

  return (
    <article className="group relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-sm transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md motion-reduce:transform-none dark:hover:border-brand-700">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${isSystem ? "bg-brand-500" : "bg-emerald-500"}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isSystem ? "bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300" : "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"}`}>
            {isSystem ? <Lock className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-[15px] font-semibold text-foreground">{displayName}</h3>
              {isSystem && (
                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {tx("badgeSystem")}
                </span>
              )}
              {isCustomized && (
                <span
                  title={tx("badgeCustomizedTooltip") as string}
                  className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                >
                  {tx("badgeCustomized")}
                </span>
              )}
            </div>
            {displayDescription && (
              <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{displayDescription}</p>
            )}
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium tabular-nums text-muted-foreground">
              <KeyRound aria-hidden="true" className="h-3.5 w-3.5" />
              {tx("permissionsCount", { count: role.permissions.length })}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`${tx("editRoleTooltip")} ${displayName}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40 dark:hover:text-brand-400"
            title={tx("editRoleTooltip") as string}
          >
            <Pencil aria-hidden="true" className="h-4 w-4" />
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`${tx("deleteRoleTooltip")} ${displayName}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              title={tx("deleteRoleTooltip") as string}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              aria-label={`${tx("resetRoleTooltip")} ${displayName}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-amber-50 hover:text-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-950/40 dark:hover:text-amber-400"
              title={tx("resetRoleTooltip") as string}
            >
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Builder modal — create or edit a role
// ---------------------------------------------------------------------------

function RoleBuilderModal({
  mode,
  role,
  catalogue,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  role: Role | null;
  catalogue: CataloguePayload;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const tx = (k: string, opts?: Record<string, unknown>) =>
    t(`roles.page.${k}`, opts ?? {});
  const isSystemRole = role?.type === 0;
  const [name, setName] = useState(role?.name || "");
  const [description, setDescription] = useState(role?.description || "");
  const [selected, setSelected] = useState<Set<string>>(
    new Set(role?.permissions || []),
  );
  const [search, setSearch] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(
    () => new Set(Object.keys(catalogue.grouped).slice(0, 3)),
  );

  const mutation = useMutation({
    mutationFn: (payload: { name: string; description: string | null; permissions: string[] }) => {
      if (mode === "edit" && role) {
        return api.put(`/roles/${role.id}`, payload).then((r) => r.data);
      }
      return api.post("/roles", payload).then((r) => r.data);
    },
    onSuccess: () => onSaved(),
  });

  const groups = useMemo(() => Object.entries(catalogue.grouped), [catalogue]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map(([g, perms]) => [
        g,
        perms.filter(
          (p) =>
            p.key.toLowerCase().includes(q) ||
            p.label.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q),
        ),
      ] as [string, PermissionDef[]])
      .filter(([, perms]) => perms.length > 0);
  }, [groups, search]);

  const toggleOne = (key: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const toggleGroup = (perms: PermissionDef[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allOn = perms.every((p) => next.has(p.key));
      if (allOn) perms.forEach((p) => next.delete(p.key));
      else perms.forEach((p) => next.add(p.key));
      return next;
    });
  };
  const toggleGroupOpen = (group: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  };

  const handleSave = () => {
    if (!name.trim()) return;
    mutation.mutate({
      name: name.trim(),
      description: description.trim() || null,
      permissions: [...selected],
    });
  };

  // Useful counts for the sticky header.
  const selectedCount = selected.size;
  const totalCount = catalogue.permissions.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="role-builder-title" className="bg-card rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id="role-builder-title" className="text-lg font-semibold text-foreground">
              {mode === "create"
                ? tx("createCustomRoleTitle")
                : isSystemRole
                  ? tx("editSystemRoleTitle")
                  : tx("editRoleTitle")}
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
              {tx("permissionsSelected", { selected: selectedCount, total: totalCount })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx("closeDialog") as string}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* Name + description */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="role-name" className="block text-[13px] font-medium text-muted-foreground mb-1">
                {tx("roleNameLabel")}
                {isSystemRole && (
                  <span className="text-[11px] font-normal text-muted-foreground ml-2">{tx("roleNameLocked")}</span>
                )}
              </label>
              <input
                type="text"
                id="role-name"
                name="roleName"
                autoComplete="off"
                value={
                  isSystemRole
                    ? (t(`roles.${name}`, { defaultValue: SYSTEM_ROLE_LABELS[name] || name }) as string)
                    : name
                }
                onChange={(e) => setName(e.target.value)}
                disabled={isSystemRole}
                placeholder={tx("roleNamePlaceholder") as string}
                className={`w-full border border-border rounded-md px-3 py-2 text-[13px] focus:ring-2 focus:ring-brand-500 ${
                  isSystemRole ? "bg-muted text-muted-foreground cursor-not-allowed" : "bg-card text-foreground"
                }`}
              />
            </div>
            <div>
              <label htmlFor="role-description" className="block text-[13px] font-medium text-muted-foreground mb-1">
                {tx("descriptionLabel")} <span className="text-[11px] font-normal text-muted-foreground">{tx("descriptionOptional")}</span>
              </label>
              <input
                type="text"
                id="role-description"
                name="roleDescription"
                autoComplete="off"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={tx("descriptionPlaceholder") as string}
                className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
              />
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              name="permissionSearch"
              autoComplete="off"
              aria-label={tx("searchPermissionsPlaceholder") as string}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tx("searchPermissionsPlaceholder") as string}
              className="bg-card text-foreground w-full pl-10 pr-4 py-2 border border-border rounded-md text-[13px] focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {/* Permission groups */}
          <div className="border border-border rounded-lg divide-y divide-border">
            {filteredGroups.length === 0 && (
              <div className="px-4 py-6 text-center text-[13px] text-muted-foreground">
                {tx("noPermissionsMatch", { query: search })}
              </div>
            )}
            {filteredGroups.map(([group, perms]) => {
              const open = openGroups.has(group) || search.trim().length > 0;
              const groupSelectedCount = perms.filter((p) => selected.has(p.key)).length;
              const allOn = groupSelectedCount === perms.length;
              const someOn = groupSelectedCount > 0 && !allOn;
              return (
                <div key={group}>
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-muted hover:bg-muted-foreground/10 transition-colors">
                    <button
                      type="button"
                      onClick={() => toggleGroupOpen(group)}
                      aria-expanded={open}
                      aria-label={`${open ? tx("collapseGroup") : tx("expandGroup")} ${group}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <input
                      type="checkbox"
                      checked={allOn}
                      ref={(el) => { if (el) el.indeterminate = someOn; }}
                      onChange={() => toggleGroup(perms)}
                      aria-label={`${tx("toggleGroupPermissions")} ${group}`}
                      className="accent-brand-600"
                    />
                    <span className="font-medium text-[13px] text-foreground flex-1">{group}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {groupSelectedCount} / {perms.length}
                    </span>
                  </div>
                  {open && (
                    <div className="divide-y divide-border">
                      {perms.map((p) => (
                        <label
                          key={p.key}
                          className="flex items-start gap-3 px-3 py-2 hover:bg-brand-50/40 dark:hover:bg-brand-950/30 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selected.has(p.key)}
                            onChange={() => toggleOne(p.key)}
                            className="mt-0.5 accent-brand-600"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[13px] text-foreground">{p.label}</span>
                              <span className="text-[10px] font-mono text-muted-foreground">{p.key}</span>
                              {p.scope && (
                                <span
                                  className={`text-[10px] font-semibold uppercase px-1 py-0.5 rounded ${
                                    p.scope === "all"
                                      ? "bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400"
                                      : p.scope === "team"
                                        ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                                        : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {p.scope}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground">{p.description}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-border px-6 py-3 flex items-center justify-between gap-3">
          {mutation.isError && (
            <span className="text-[11px] text-red-600 dark:text-red-400">{extractApiError(mutation.error)}</span>
          )}
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-[13px] font-medium text-muted-foreground border border-border rounded-md hover:bg-muted"
            >
              {t("common.cancel")}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!name.trim() || mutation.isPending}
              className="px-4 py-2 text-[13px] font-medium text-white bg-brand-600 rounded-md hover:bg-brand-700 disabled:opacity-50 flex items-center gap-2"
            >
              {mutation.isPending ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {mode === "create" ? tx("createRoleButton") : tx("saveChanges")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Confirmation dialog (delete / reset)
// ---------------------------------------------------------------------------

function ConfirmDialog({
  role,
  isPending,
  onConfirm,
  onCancel,
  error,
}: {
  role: Role;
  isPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  error: string | null;
}) {
  const { t } = useTranslation();
  const tx = (k: string, opts?: Record<string, unknown>) =>
    t(`roles.page.${k}`, opts ?? {});
  const isReset = role.type === 0 && role.organization_id !== null;
  const displayName = role.type === 0
    ? (t(`roles.${role.name}`, { defaultValue: SYSTEM_ROLE_LABELS[role.name] || role.name }) as string)
    : role.name;
  const title = isReset ? tx("resetTitle") : tx("deleteTitle");
  const verb = isReset ? tx("resetButton") : tx("deleteButton");
  const body = isReset
    ? tx("resetBody", { name: displayName })
    : tx("deleteBody", { name: displayName });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/40 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="role-confirm-title" aria-describedby="role-confirm-description" className="bg-card rounded-2xl shadow-2xl w-full max-w-md">
        <div className="px-6 py-5">
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isReset ? "bg-amber-50 dark:bg-amber-950/40" : "bg-red-50 dark:bg-red-950/40"}`}>
              <AlertTriangle className={`h-5 w-5 ${isReset ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`} />
            </div>
            <h3 id="role-confirm-title" className="text-lg font-semibold text-foreground">{title}</h3>
          </div>
          <p id="role-confirm-description" className="text-[13px] text-muted-foreground">{body}</p>
          {error && <p className="text-[13px] text-red-600 dark:text-red-400 mt-3">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 py-3 border-t border-border">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-[13px] font-medium text-muted-foreground border border-border rounded-md hover:bg-muted"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className={`px-4 py-2 text-[13px] font-medium text-white rounded-md disabled:opacity-50 flex items-center gap-2 ${
              isReset ? "bg-amber-600 hover:bg-amber-700" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {isPending && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
            {verb}
          </button>
        </div>
      </div>
    </div>
  );
}

// extractApiError stays untranslated by design: it returns server-side error
// messages verbatim so they aren't lossy in logs. Only the final-fallback
// string was previously hardcoded — that one goes through i18n at call site.
function extractApiError(err: any): string {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    "Request failed"
  );
}
