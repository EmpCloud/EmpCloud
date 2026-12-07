import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import api from "@/api/client";
import { useAuthStore } from "@/lib/auth-store";
import AssetBulkUploadModal from "@/components/AssetBulkUploadModal";
import {
  Plus,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  Upload,
  Download,
  ChevronDown,
  MoreVertical,
  RotateCcw,
} from "lucide-react";
import { showToast } from "@/components/ui/Toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { usePermissions } from "@/lib/use-permissions";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { FilterPanel, PageShell, SurfacePanel } from "@/components/ui/PagePattern";

const STATUS_COLORS: Record<string, string> = {
  available: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300",
  assigned: "bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
  in_repair: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  retired: "bg-muted text-muted-foreground",
  lost: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300",
  damaged: "bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300",
};

const CONDITION_COLORS: Record<string, string> = {
  new: "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
  good: "bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300",
  fair: "bg-yellow-100 dark:bg-yellow-950/40 text-yellow-700 dark:text-yellow-300",
  poor: "bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300",
};

const STATUSES = ["available", "assigned", "in_repair", "retired", "lost", "damaged"];
const CONDITIONS = ["new", "good", "fair", "poor"];

export default function AssetListPage() {
  const { t, i18n } = useTranslation();
  // #1531 — Seed `statusFilter` from ?status= so deep-links from the Asset
  // Dashboard top cards land on a pre-filtered list instead of showing every
  // asset. Whitelisted against known values so a bad URL doesn't wedge the
  // filter UI into an unlisted state.
  const [searchParams] = useSearchParams();
  const initialStatus = (() => {
    const raw = searchParams.get("status") || "";
    return ["available", "assigned", "in_repair", "retired", "lost", "damaged"].includes(raw) ? raw : "";
  })();
  const initialAssignee = searchParams.get("assigned_to") || "";
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [assignedToFilter, setAssignedToFilter] = useState(initialAssignee);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showForm, setShowForm] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const selectAllRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isHR = user && ["hr_admin", "org_admin", "super_admin"].includes(user.role);
  const { has } = usePermissions();
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const removeAsset = useMutation({
    mutationFn: (id: number) => api.delete(`/assets/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["assets"] });
      setDeleteTarget(null);
      showToast("success", "Asset retired");
    },
    onError: (error: any) => showToast("error", error?.response?.data?.error?.message || "Unable to delete asset"),
  });

  // Close export dropdown on outside click so it behaves like every other
  // menu in the app.
  useEffect(() => {
    if (!showExportMenu) return;
    function onDocClick(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setShowExportMenu(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [showExportMenu]);

  // Form state
  const [formName, setFormName] = useState("");
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSerialNumber, setFormSerialNumber] = useState("");
  const [formBrand, setFormBrand] = useState("");
  const [formModel, setFormModel] = useState("");
  const [formPurchaseDate, setFormPurchaseDate] = useState("");
  const [formPurchaseCost, setFormPurchaseCost] = useState("");
  const [formWarrantyExpiry, setFormWarrantyExpiry] = useState("");
  const [formCondition, setFormCondition] = useState("new");
  const [formLocation, setFormLocation] = useState("");
  const [formNotes, setFormNotes] = useState("");

  const { data: categories } = useQuery({
    queryKey: ["asset-categories"],
    queryFn: () => api.get("/assets/categories").then((r) => r.data.data),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["assets", page, pageSize, statusFilter, categoryFilter, assignedToFilter, search],
    queryFn: () =>
      api
        .get("/assets", {
          params: {
            page,
            per_page: pageSize,
            ...(statusFilter && { status: statusFilter }),
            ...(categoryFilter && { category_id: Number(categoryFilter) }),
            ...(assignedToFilter && { assigned_to: assignedToFilter }),
            ...(search && { search }),
          },
        })
        .then((r) => r.data),
  });

  const createAsset = useMutation({
    mutationFn: (payload: object) =>
      api.post("/assets", payload).then((r) => r.data.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assets"] });
      setShowForm(false);
      resetForm();
    },
  });

  function resetForm() {
    setFormName("");
    setFormCategoryId("");
    setFormDescription("");
    setFormSerialNumber("");
    setFormBrand("");
    setFormModel("");
    setFormPurchaseDate("");
    setFormPurchaseCost("");
    setFormWarrantyExpiry("");
    setFormCondition("new");
    setFormLocation("");
    setFormNotes("");
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formPurchaseDate && formWarrantyExpiry && formWarrantyExpiry < formPurchaseDate) {
      showToast("error", t("assets.list.warrantyBeforePurchase"));
      return;
    }
    await createAsset.mutateAsync({
      name: formName,
      category_id: formCategoryId ? Number(formCategoryId) : null,
      description: formDescription || null,
      serial_number: formSerialNumber || null,
      brand: formBrand || null,
      model: formModel || null,
      purchase_date: formPurchaseDate || null,
      purchase_cost: formPurchaseCost ? Number(formPurchaseCost) : null,
      warranty_expiry: formWarrantyExpiry || null,
      condition_status: formCondition,
      location_name: formLocation || null,
      notes: formNotes || null,
    });
  };

  const assets = data?.data || [];
  const meta = data?.meta;
  const locale = i18n.resolvedLanguage || i18n.language || undefined;
  const totalPages = Math.max(1, Number(meta?.total_pages || 1));
  const totalAssets = Number(meta?.total || 0);
  const firstVisible = totalAssets === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastVisible = Math.min(page * pageSize, totalAssets);
  const allVisibleSelected = assets.length > 0 && assets.every((asset: any) => selectedIds.has(asset.id));
  const someVisibleSelected = assets.some((asset: any) => selectedIds.has(asset.id));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const paginationPages = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
    const start = Math.min(Math.max(page - 2, 1), totalPages - 4);
    return Array.from({ length: 5 }, (_, index) => start + index);
  }, [page, totalPages]);

  function formatDate(value: unknown) {
    if (!value) return "-";
    const raw = String(value);
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
    const date = dateOnly
      ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
      : new Date(raw);
    if (Number.isNaN(date.getTime())) return raw;
    return new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  }

  function resetFilters() {
    setSearch("");
    setStatusFilter("");
    setCategoryFilter("");
    setAssignedToFilter("");
    setSelectedIds(new Set());
    setPage(1);
  }

  // Client-side CSV export of the currently-filtered list. We already have
  // every visible row in memory (React Query's cache), so a server round-
  // trip would just be wasted latency. Quotes and commas in values are
  // escaped per RFC 4180.
  function exportCsv() {
    const headers = [
      "asset_tag",
      "name",
      "category",
      "status",
      "condition",
      "assigned_to",
      "serial_number",
      "brand",
      "model",
      "location",
      "purchase_date",
      "purchase_cost_paise",
      "warranty_expiry",
    ];
    const esc = (val: unknown): string => {
      if (val === null || val === undefined) return "";
      const s = String(val);
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const rows = assets.map((a: any) =>
      [
        a.asset_tag,
        a.name,
        a.category_name || "",
        a.status,
        a.condition_status,
        a.assigned_to_name || "",
        a.serial_number || "",
        a.brand || "",
        a.model || "",
        a.location_name || "",
        a.purchase_date ? String(a.purchase_date).slice(0, 10) : "",
        a.purchase_cost ?? "",
        a.warranty_expiry ? String(a.warranty_expiry).slice(0, 10) : "",
      ]
        .map(esc)
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `assets-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  }

  // PDF export hits the backend so the full filtered set is rendered server-
  // side (respecting the same filters as the list view). The response is an
  // HTML-as-PDF stream — no PDF library required, works in every browser's
  // print-to-PDF pipeline.
  async function exportPdf() {
    setShowExportMenu(false);
    try {
      const res = await api.get("/assets/export", {
        params: {
          format: "pdf",
          ...(statusFilter && { status: statusFilter }),
          ...(categoryFilter && { category_id: Number(categoryFilter) }),
          ...(assignedToFilter && { assigned_to: assignedToFilter }),
          ...(search && { search }),
        },
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `asset-report-${new Date().toISOString().slice(0, 10)}.html`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      showToast("error", err?.response?.data?.error?.message || t("assets.list.exportPdfFailed"));
    }
  }

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={Package}
        title={t("assets.list.title")}
        description={t("assets.list.subtitle")}
        actions={isHR ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={showExportMenu}
                onClick={() => setShowExportMenu((value) => !value)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                {t("assets.list.export")}
                <ChevronDown aria-hidden="true" className="h-4 w-4" />
              </button>
              {showExportMenu && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-2 w-48 overflow-hidden rounded-lg border border-border bg-card shadow-xl"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={exportCsv}
                    className="w-full px-4 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    {t("assets.list.exportCsv")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={exportPdf}
                    className="w-full border-t border-border px-4 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  >
                    {t("assets.list.exportPdf")}
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowBulkUpload(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Upload aria-hidden="true" className="h-4 w-4" />
              {t("assets.list.bulkUpload")}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <Plus aria-hidden="true" className="h-4 w-4" />
              {t("assets.list.addAsset")}
            </button>
          </div>
        ) : undefined}
      />

      <FilterPanel aria-label={t("assets.list.filters", { defaultValue: "Asset filters" })}>
        <div className="grid gap-3 lg:grid-cols-[minmax(320px,1fr)_210px_210px_auto]">
          <label className="relative block">
            <span className="sr-only">{t("assets.list.searchPlaceholder")}</span>
            <Search aria-hidden="true" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              placeholder={t("assets.list.searchPlaceholder")}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="h-11 w-full rounded-lg border border-border bg-background pl-10 pr-4 text-sm text-foreground outline-none transition-shadow placeholder:text-muted-foreground focus:ring-2 focus:ring-brand-500"
            />
          </label>
          <select
            aria-label={t("assets.list.statusFilter", { defaultValue: "Filter by status" })}
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">{t("assets.list.allStatuses")}</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{t(`assets.list.status.${status}`)}</option>
            ))}
          </select>
          <select
            aria-label={t("assets.list.categoryFilter", { defaultValue: "Filter by category" })}
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
            className="h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">{t("assets.list.allCategories")}</option>
            {(categories || []).map((category: any) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t("assets.list.reset", { defaultValue: "Reset" })}
          </button>
        </div>
        {assignedToFilter && (
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <span>{t("assets.list.assigneeFilter", { defaultValue: "Filtered by assignee" })}: {assignedToFilter}</span>
            <button
              type="button"
              onClick={() => {
                setAssignedToFilter("");
                setPage(1);
              }}
              className="font-semibold text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {t("assets.list.clear", { defaultValue: "Clear" })}
            </button>
          </div>
        )}
      </FilterPanel>

      <SurfacePanel aria-busy={isLoading}>
        {isLoading ? (
          <div role="status" className="flex min-h-52 items-center justify-center px-6 py-14 text-sm text-muted-foreground">
            {t("assets.list.loading")}
          </div>
        ) : isError ? (
          <div role="alert" className="flex min-h-52 flex-col items-center justify-center gap-3 px-6 py-14 text-center">
            <AlertTriangle aria-hidden="true" className="h-9 w-9 text-rose-500" />
            <p className="text-sm font-medium text-foreground">{t("assets.list.loadFailed", { defaultValue: "Unable to load assets." })}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {t("common.retry", { defaultValue: "Retry" })}
            </button>
          </div>
        ) : assets.length === 0 ? (
          <div className="flex min-h-52 flex-col items-center justify-center px-6 py-14 text-center">
            <span aria-hidden="true" className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <Package className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-muted-foreground">{t("assets.list.empty")}</p>
          </div>
        ) : (
          <>
            {selectedIds.size > 0 && (
              <div className="border-b border-border bg-brand-50/70 px-4 py-2.5 text-sm font-medium text-brand-700 dark:bg-brand-950/30 dark:text-brand-300">
                {t("assets.list.selected", { count: selectedIds.size, defaultValue: `${selectedIds.size} selected` })}
              </div>
            )}
            <div className="max-w-full overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[1120px] border-collapse text-sm">
                <caption className="sr-only">{t("assets.list.tableCaption", { defaultValue: "Organization assets" })}</caption>
                <thead>
                  <tr className="border-b border-border bg-muted/70">
                    <th scope="col" className="w-12 px-4 py-3 text-left">
                      <input
                        ref={selectAllRef}
                        type="checkbox"
                        aria-label={t("assets.list.selectAll", { defaultValue: "Select all assets on this page" })}
                        checked={allVisibleSelected}
                        onChange={(event) => {
                          setSelectedIds((current) => {
                            const next = new Set(current);
                            assets.forEach((asset: any) => event.target.checked ? next.add(asset.id) : next.delete(asset.id));
                            return next;
                          });
                        }}
                        className="h-4 w-4 rounded border-border accent-brand-600"
                      />
                    </th>
                    {["colTag", "colName", "colCategory", "colStatus", "colAssignedTo", "colCondition", "colWarranty", "actions"].map((key) => (
                      <th key={key} scope="col" className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t(`assets.list.${key}`, { defaultValue: key === "actions" ? "Actions" : key })}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {assets.map((asset: any) => {
                    const status = String(asset.status || "");
                    const condition = String(asset.condition_status || "");
                    const warrantyExpired = Boolean(asset.warranty_expiry && new Date(asset.warranty_expiry) < new Date());
                    const rowSelected = selectedIds.has(asset.id);
                    return (
                      <tr key={asset.id} className={`transition-colors hover:bg-muted/45 ${rowSelected ? "bg-brand-50/50 dark:bg-brand-950/20" : ""}`}>
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={t("assets.list.selectAsset", { name: asset.name, defaultValue: `Select ${asset.name}` })}
                            checked={rowSelected}
                            onChange={(event) => {
                              setSelectedIds((current) => {
                                const next = new Set(current);
                                event.target.checked ? next.add(asset.id) : next.delete(asset.id);
                                return next;
                              });
                            }}
                            className="h-4 w-4 rounded border-border accent-brand-600"
                          />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Link to={`/assets/${asset.id}`} className="font-semibold text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400">
                            {asset.asset_tag}
                          </Link>
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-3 font-medium text-foreground">{asset.name}</td>
                        <td className="max-w-[180px] truncate px-4 py-3 text-muted-foreground">{asset.category_name || "-"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${STATUS_COLORS[status] || "bg-muted text-muted-foreground"}`}>
                            {t(`assets.list.status.${status}`, { defaultValue: status.replace(/_/g, " ") || "-" })}
                          </span>
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3 text-muted-foreground">{asset.assigned_to_name || "-"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${CONDITION_COLORS[condition] || "bg-muted text-muted-foreground"}`}>
                            {t(`assets.list.condition.${condition}`, { defaultValue: condition || "-" })}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {asset.warranty_expiry ? (
                            <span className={`inline-flex items-center gap-1.5 ${warrantyExpired ? "font-semibold text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}>
                              {warrantyExpired && <AlertTriangle aria-hidden="true" className="h-4 w-4" />}
                              {formatDate(asset.warranty_expiry)}
                            </span>
                          ) : "-"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={`/assets/${asset.id}`}
                            aria-label={t("assets.list.viewAsset", { name: asset.name, defaultValue: `View ${asset.name}` })}
                            title={t("assets.list.viewAsset", { name: asset.name, defaultValue: `View ${asset.name}` })}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          >
                            <MoreVertical aria-hidden="true" className="h-4 w-4" />
                          </Link>
                          {has("assets:manage") && <button type="button" onClick={() => setDeleteTarget({ id: asset.id, name: asset.name })} aria-label={`Delete ${asset.name}`} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:hover:bg-rose-950/40"><Trash2 aria-hidden="true" className="h-4 w-4" /></button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs tabular-nums text-muted-foreground">
                {t("assets.list.range", { first: firstVisible, last: lastVisible, total: totalAssets, defaultValue: `Showing ${firstVisible}-${lastVisible} of ${totalAssets} assets` })}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  {t("assets.list.rowsPerPage", { defaultValue: "Rows per page" })}
                  <select
                    aria-label={t("assets.list.rowsPerPage", { defaultValue: "Rows per page" })}
                    value={pageSize}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setSelectedIds(new Set());
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-border bg-background px-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {[15, 30, 50].map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  aria-label={t("common.previousPage", { defaultValue: "Previous page" })}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                {paginationPages.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    aria-current={pageNumber === page ? "page" : undefined}
                    aria-label={t("common.goToPage", { page: pageNumber, defaultValue: `Go to page ${pageNumber}` })}
                    onClick={() => setPage(pageNumber)}
                    className={`inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-semibold ${pageNumber === page ? "bg-brand-600 text-white" : "border border-border text-muted-foreground hover:bg-muted"}`}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label={t("common.nextPage", { defaultValue: "Next page" })}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </SurfacePanel>

      {/* Create Asset Modal */}
      {showForm && (
        <div role="presentation" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-asset-title"
            className="bg-card rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto mx-4"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 id="add-asset-title" className="text-lg font-semibold text-foreground">{t("assets.list.addModalTitle")}</h2>
              <button
                type="button"
                aria-label={t("common.close", { defaultValue: "Close" })}
                onClick={() => setShowForm(false)}
                className="p-1 rounded hover:bg-muted"
              >
                <X aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldName")} *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder={t("assets.list.namePlaceholder")}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldCategory")}</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="">{t("assets.list.selectCategory")}</option>
                    {(categories || []).map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldSerialNumber")}</label>
                  <input
                    type="text"
                    value={formSerialNumber}
                    onChange={(e) => setFormSerialNumber(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldBrand")}</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldModel")}</label>
                  <input
                    type="text"
                    value={formModel}
                    onChange={(e) => setFormModel(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldCondition")}</label>
                  <select
                    value={formCondition}
                    onChange={(e) => setFormCondition(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>{t(`assets.list.condition.${c}`)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldPurchaseDate")}</label>
                  <input
                    type="date"
                    value={formPurchaseDate}
                    onChange={(e) => setFormPurchaseDate(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldPurchaseCost")}</label>
                  <div className="flex items-stretch">
                    <span className="inline-flex items-center px-3 py-2 rounded-l-md border border-r-0 border-border bg-muted text-sm text-muted-foreground">
                      ₹ INR
                    </span>
                    <input
                      type="number"
                      value={formPurchaseCost}
                      onChange={(e) => setFormPurchaseCost(e.target.value)}
                      className="bg-card text-foreground flex-1 min-w-0 px-3 py-2 border border-border rounded-r-md text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                      placeholder={t("assets.list.costPlaceholder")}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{t("assets.list.costHint")}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldWarrantyExpiry")}</label>
                  <input
                    type="date"
                    value={formWarrantyExpiry}
                    onChange={(e) => setFormWarrantyExpiry(e.target.value)}
                    min={formPurchaseDate || undefined}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldLocation")}</label>
                  <input
                    type="text"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder={t("assets.list.locationPlaceholder")}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldDescription")}</label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  rows={2}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">{t("assets.list.fieldNotes")}</label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2 text-sm text-muted-foreground border border-border rounded-md hover:bg-muted"
                >
                  {t("assets.list.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={createAsset.isPending}
                  className="px-4 py-2 text-sm font-medium text-white bg-brand-600 rounded-lg hover:bg-brand-700 disabled:opacity-50"
                >
                  {createAsset.isPending ? t("assets.list.creating") : t("assets.list.create")}
                </button>
              </div>
              {createAsset.isError && (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {(createAsset.error as any)?.response?.data?.error?.message || t("assets.list.createFailed")}
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {showBulkUpload && (
        <AssetBulkUploadModal onClose={() => setShowBulkUpload(false)} />
      )}
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete asset?" description={`?${deleteTarget?.name}? will be retired. Assigned assets must be returned before they can be deleted.`} confirmText="Delete" variant="danger" loading={removeAsset.isPending} onConfirm={() => { if (deleteTarget) removeAsset.mutate(deleteTarget.id); }} onCancel={() => { if (!removeAsset.isPending) setDeleteTarget(null); }} />
    </PageShell>
  );
}
