import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleOff,
  FolderOpen,
  Grid2X2,
  Layers3,
  List,
  Loader2,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import api from "@/api/client";
import { AdminTableIconButton } from "@/components/admin/AdminTableIconButton";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  FilterPanel,
  PageShell,
  StatCard,
  StatGrid,
  SurfacePanel,
} from "@/components/ui/PagePattern";
import { showToast } from "@/components/ui/Toast";
import { cn } from "@/lib/utils";

type AssetCategory = {
  id: number;
  name: string;
  description?: string | null;
  is_active?: boolean;
};

type AssetDashboardSummary = {
  total?: number;
  category_breakdown?: Array<{
    category: string;
    count: number;
  }>;
};

type ViewMode = "table" | "grid";
type StatusFilter = "all" | "active" | "inactive";
type SortOrder = "asc" | "desc";

const PAGE_SIZE_OPTIONS = [10, 20, 50];

function getErrorMessage(error: unknown, fallback: string) {
  if (typeof error !== "object" || error === null) return fallback;
  const response = "response" in error ? error.response : undefined;
  if (typeof response !== "object" || response === null || !("data" in response)) return fallback;
  const data = response.data;
  if (typeof data !== "object" || data === null) return fallback;
  const nestedError = "error" in data ? data.error : undefined;
  if (
    typeof nestedError === "object" &&
    nestedError !== null &&
    "message" in nestedError &&
    typeof nestedError.message === "string"
  ) {
    return nestedError.message;
  }
  if ("message" in data && typeof data.message === "string") return data.message;
  return fallback;
}

export default function AssetCategoriesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const {
    data: categories = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<AssetCategory[]>({
    queryKey: ["asset-categories"],
    queryFn: async () => {
      const response = await api.get("/assets/categories");
      return response.data.data as AssetCategory[];
    },
  });

  const {
    data: dashboardSummary,
    isError: isDashboardSummaryError,
    refetch: refetchDashboardSummary,
  } = useQuery<AssetDashboardSummary>({
    queryKey: ["asset-dashboard"],
    queryFn: async () => {
      const response = await api.get("/assets/dashboard");
      return response.data.data as AssetDashboardSummary;
    },
  });

  const refreshAssetData = () => {
    void queryClient.invalidateQueries({ queryKey: ["asset-categories"] });
    void queryClient.invalidateQueries({ queryKey: ["asset-dashboard"] });
  };

  const createCategory = useMutation({
    mutationFn: (data: { name: string; description: string | null }) =>
      api.post("/assets/categories", data),
    onSuccess: () => {
      refreshAssetData();
      resetForm();
      showToast("success", t("assetCategories.toast.created"));
    },
  });

  const updateCategory = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: { name: string; description: string | null };
    }) => api.put(`/assets/categories/${id}`, data),
    onSuccess: () => {
      refreshAssetData();
      resetForm();
      showToast("success", t("assetCategories.toast.updated"));
    },
  });

  const deleteCategory = useMutation({
    mutationFn: (id: number) => api.delete(`/assets/categories/${id}`),
    onSuccess: () => {
      refreshAssetData();
      setDeleteTarget(null);
      setDeleteError(null);
      showToast("success", t("assetCategories.toast.deactivated"));
    },
    onError: (error: unknown) => {
      setDeleteError(
        getErrorMessage(
          error,
          t("assetCategories.errors.deactivateFailed", {
            defaultValue: "The category could not be deactivated.",
          }),
        ),
      );
    },
  });

  const categoryAssetCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of dashboardSummary?.category_breakdown ?? []) {
      counts.set(item.category.trim().toLocaleLowerCase(), item.count);
    }
    return counts;
  }, [dashboardSummary?.category_breakdown]);

  const getCategoryAssetCount = (categoryName: string) => {
    if (
      isDashboardSummaryError ||
      !Array.isArray(dashboardSummary?.category_breakdown)
    ) {
      return null;
    }
    return categoryAssetCounts.get(categoryName.trim().toLocaleLowerCase()) ?? 0;
  };

  const filteredCategories = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
    return categories
      .filter((category) => {
        const isActive = category.is_active === true;
        const isInactive = category.is_active === false;
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "active" && isActive) ||
          (statusFilter === "inactive" && isInactive);
        const matchesSearch =
          !normalizedSearch ||
          category.name.toLocaleLowerCase().includes(normalizedSearch) ||
          (category.description ?? "").toLocaleLowerCase().includes(normalizedSearch);
        return matchesStatus && matchesSearch;
      })
      .sort((left, right) => {
        const result = left.name.localeCompare(right.name, undefined, { sensitivity: "base" });
        return sortOrder === "asc" ? result : -result;
      });
  }, [categories, searchQuery, sortOrder, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCategories.length / pageSize));
  const visibleCategories = filteredCategories.slice((page - 1) * pageSize, page * pageSize);
  const visibleIds = visibleCategories.map((category) => category.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((categoryId) => selectedIds.has(categoryId));
  const statusDataAvailable =
    categories.length === 0 ||
    categories.every((category) => typeof category.is_active === "boolean");

  useEffect(() => {
    setPage(1);
  }, [pageSize, searchQuery, sortOrder, statusFilter]);

  useEffect(() => {
    setPage((currentPage) => Math.min(currentPage, totalPages));
  }, [totalPages]);

  useEffect(() => {
    const currentIds = new Set(categories.map((category) => category.id));
    setSelectedIds((currentSelection) => {
      const nextSelection = new Set(
        [...currentSelection].filter((categoryId) => currentIds.has(categoryId)),
      );
      return nextSelection.size === currentSelection.size ? currentSelection : nextSelection;
    });
  }, [categories]);

  function resetForm() {
    setShowForm(false);
    setEditingId(null);
    setFormName("");
    setFormDescription("");
  }

  function openCreateForm() {
    resetForm();
    setShowForm(true);
  }

  function startEdit(category: AssetCategory) {
    setEditingId(category.id);
    setFormName(category.name);
    setFormDescription(category.description ?? "");
    setShowForm(true);
  }

  function resetFilters() {
    setSearchQuery("");
    setStatusFilter("all");
    setSortOrder("asc");
  }

  function toggleCategorySelection(categoryId: number) {
    setSelectedIds((currentSelection) => {
      const nextSelection = new Set(currentSelection);
      if (nextSelection.has(categoryId)) nextSelection.delete(categoryId);
      else nextSelection.add(categoryId);
      return nextSelection;
    });
  }

  function toggleVisibleSelection() {
    setSelectedIds((currentSelection) => {
      const nextSelection = new Set(currentSelection);
      if (allVisibleSelected) visibleIds.forEach((categoryId) => nextSelection.delete(categoryId));
      else visibleIds.forEach((categoryId) => nextSelection.add(categoryId));
      return nextSelection;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = {
      name: formName.trim(),
      description: formDescription.trim() || null,
    };
    const isEditing = editingId !== null;
    try {
      if (isEditing) await updateCategory.mutateAsync({ id: editingId, data });
      else await createCategory.mutateAsync(data);
    } catch (error: unknown) {
      showToast(
        "error",
        getErrorMessage(
          error,
          isEditing
            ? t("assetCategories.toast.updateFailed", {
                defaultValue: "The category could not be updated.",
              })
            : t("assetCategories.toast.createFailed", {
                defaultValue: "The category could not be created.",
              }),
        ),
      );
    }
  }

  const resultStart = filteredCategories.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const resultEnd = Math.min(page * pageSize, filteredCategories.length);
  const activeCount = categories.filter((category) => category.is_active === true).length;
  const inactiveCount = categories.filter((category) => category.is_active === false).length;
  const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== "all";
  const isSubmitting = createCategory.isPending || updateCategory.isPending;

  return (
    <PageShell>
      <PageHeader
        size="prominent"
        icon={Layers3}
        title={t("assetCategories.header.title")}
        description={t("assetCategories.header.subtitle")}
        actions={
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:w-auto"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("assetCategories.actions.addCategory")}
          </button>
        }
      />

      <StatGrid>
        <StatCard
          icon={Layers3}
          tone="brand"
          label={t("assetCategories.stats.totalCategories", {
            defaultValue: "Total Categories",
          })}
          value={categories.length}
          detail={t("assetCategories.stats.visibleCategories", {
            defaultValue: "Visible active categories",
          })}
        />
        <StatCard
          icon={Boxes}
          tone="success"
          label={t("assetCategories.stats.totalAssets", { defaultValue: "Total Assets" })}
          value={isDashboardSummaryError ? "—" : dashboardSummary?.total ?? "—"}
          detail={t("assetCategories.stats.acrossCategories", {
            defaultValue: "Across all categories",
          })}
        />
        <StatCard
          icon={CheckCircle2}
          tone="warning"
          label={t("assetCategories.stats.activeCategories", {
            defaultValue: "Active Categories",
          })}
          value={statusDataAvailable ? activeCount : "—"}
          detail={t("assetCategories.stats.activeHelp", {
            defaultValue: statusDataAvailable
              ? "Available for assignment"
              : "Status data unavailable",
          })}
        />
        <StatCard
          icon={CircleOff}
          tone="danger"
          label={t("assetCategories.stats.inactiveCategories", {
            defaultValue: "Inactive Categories",
          })}
          value={statusDataAvailable ? inactiveCount : "—"}
          detail={t("assetCategories.stats.inactiveHelp", {
            defaultValue: statusDataAvailable
              ? inactiveCount === 0
                ? "No inactive categories"
                : "Paused or unavailable"
              : "Status data unavailable",
          })}
        />
      </StatGrid>

      {isDashboardSummaryError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100 sm:flex-row sm:items-center"
        >
          <AlertTriangle
            aria-hidden="true"
            className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {t("assetCategories.summaryError.title", {
                defaultValue: "Asset totals are temporarily unavailable",
              })}
            </p>
            <p className="mt-0.5 text-sm text-amber-800 dark:text-amber-200">
              {t("assetCategories.summaryError.description", {
                defaultValue: "Category management is still available, but asset counts cannot be shown right now.",
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refetchDashboardSummary()}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-background px-4 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100 dark:hover:bg-amber-900/50"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t("common.retry", { defaultValue: "Try again" })}
          </button>
        </div>
      )}

      <FilterPanel aria-label={t("assetCategories.filters.label", { defaultValue: "Category filters" })}>
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_210px_210px_auto]">
          <label className="relative block">
            <span className="sr-only">
              {t("assetCategories.filters.searchLabel", { defaultValue: "Search categories" })}
            </span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t("assetCategories.filters.searchPlaceholder", {
                defaultValue: "Search categories by name or description...",
              })}
              className="min-h-11 w-full rounded-lg border border-border bg-background py-2 pl-10 pr-3 text-sm text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
            />
          </label>

          <label>
            <span className="sr-only">
              {t("assetCategories.filters.statusLabel", { defaultValue: "Filter by status" })}
            </span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="all">
                {t("assetCategories.filters.allStatuses", { defaultValue: "All Statuses" })}
              </option>
              <option value="active">
                {t("assetCategories.filters.active", { defaultValue: "Active" })}
              </option>
              <option value="inactive">
                {t("assetCategories.filters.inactive", { defaultValue: "Inactive" })}
              </option>
            </select>
          </label>

          <label>
            <span className="sr-only">
              {t("assetCategories.filters.sortLabel", { defaultValue: "Sort categories" })}
            </span>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="asc">
                {t("assetCategories.filters.sortAscending", {
                  defaultValue: "Sort: A to Z",
                })}
              </option>
              <option value="desc">
                {t("assetCategories.filters.sortDescending", {
                  defaultValue: "Sort: Z to A",
                })}
              </option>
            </select>
          </label>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!searchQuery && statusFilter === "all" && sortOrder === "asc"}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            {t("assetCategories.filters.reset", { defaultValue: "Reset" })}
          </button>
        </div>
      </FilterPanel>

      <SurfacePanel>
        <div className="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300"
            >
              <Layers3 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-foreground">
                {t("assetCategories.list.title", { defaultValue: "Asset Categories" })}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("assetCategories.list.resultCount", {
                  count: filteredCategories.length,
                  defaultValue: `${filteredCategories.length} visible categories`,
                })}
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label={t("assetCategories.view.label", { defaultValue: "View options" })}
            className="inline-flex self-start rounded-lg border border-border bg-muted/40 p-1 sm:self-auto"
          >
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              aria-label={t("assetCategories.view.table", { defaultValue: "Table view" })}
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                viewMode === "table"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-muted-foreground hover:bg-background hover:text-foreground",
              )}
            >
              <List aria-hidden="true" className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              aria-label={t("assetCategories.view.grid", { defaultValue: "Grid view" })}
              onClick={() => setViewMode("grid")}
              className={cn(
                "inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                viewMode === "grid"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-muted-foreground hover:bg-background hover:text-foreground",
              )}
            >
              <Grid2X2 aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
            {t("assetCategories.list.loading")}
          </div>
        ) : isError ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 px-4 text-center">
            <CircleOff aria-hidden="true" className="h-10 w-10 text-rose-500" />
            <div>
              <p className="font-semibold text-foreground">
                {t("assetCategories.list.loadError", {
                  defaultValue: "Categories could not be loaded",
                })}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("assetCategories.list.loadErrorHelp", {
                  defaultValue: "Check your connection and try again.",
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              {t("common.retry", { defaultValue: "Try again" })}
            </button>
          </div>
        ) : visibleCategories.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-4 text-center">
            <FolderOpen aria-hidden="true" className="h-11 w-11 text-muted-foreground/50" />
            <p className="mt-3 font-semibold text-foreground">
              {hasActiveFilters
                ? t("assetCategories.list.noFilterMatches", {
                    defaultValue: "No categories match your filters",
                  })
                : t("assetCategories.list.empty")}
            </p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {hasActiveFilters
                ? t("assetCategories.list.noMatches", {
                    defaultValue: "Try changing or resetting the current filters.",
                  })
                : t("assetCategories.list.emptyHelp", {
                    defaultValue: "Create a category to start organizing company assets.",
                  })}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                  setSortOrder("asc");
                }}
                className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
                {t("common.resetFilters", { defaultValue: "Reset filters" })}
              </button>
            )}
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto">
            <table className="min-w-[860px] w-full text-sm">
              <caption className="sr-only">
                {t("assetCategories.table.caption", {
                  defaultValue: "Asset categories with descriptions, asset counts, status, and actions",
                })}
              </caption>
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th scope="col" className="w-14 px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleVisibleSelection}
                      aria-label={t("assetCategories.selection.selectPage", {
                        defaultValue: "Select all categories on this page",
                      })}
                      className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                    />
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("assetCategories.table.name")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("assetCategories.table.description")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("assetCategories.table.assetCount", { defaultValue: "Asset Count" })}
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("assetCategories.table.status", { defaultValue: "Status" })}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("assetCategories.table.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleCategories.map((category) => {
                  const statusKnown = typeof category.is_active === "boolean";
                  const isActive = category.is_active === true;
                  const assetCount = getCategoryAssetCount(category.name);
                  return (
                    <tr
                      key={category.id}
                      className="border-b border-border transition-colors last:border-b-0 hover:bg-muted/40"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(category.id)}
                          onChange={() => toggleCategorySelection(category.id)}
                          aria-label={t("assetCategories.selection.selectCategory", {
                            name: category.name,
                            defaultValue: `Select ${category.name}`,
                          })}
                          className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300"
                          >
                            <Layers3 className="h-5 w-5" />
                          </span>
                          <span className="font-semibold text-foreground">{category.name}</span>
                        </div>
                      </td>
                      <td className="max-w-md px-4 py-3 text-muted-foreground">
                        <span className="line-clamp-2">{category.description || "—"}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-brand-600 dark:text-brand-300">
                          <Boxes aria-hidden="true" className="h-4 w-4" />
                           {assetCount ?? "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                            !statusKnown
                              ? "bg-muted text-muted-foreground"
                              : isActive
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
                          )}
                        >
                          {!statusKnown ? (
                            <CircleOff aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : isActive ? (
                            <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                          ) : (
                            <CircleOff aria-hidden="true" className="h-3.5 w-3.5" />
                          )}
                          {!statusKnown
                            ? t("assetCategories.status.unavailable", {
                                defaultValue: "Status unavailable",
                              })
                            : isActive
                            ? t("assetCategories.status.active", { defaultValue: "Active" })
                            : t("assetCategories.status.inactive", { defaultValue: "Inactive" })}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <AdminTableIconButton
                            label={t("assetCategories.actions.edit")}
                            onClick={() => startEdit(category)}
                          >
                            <Pencil aria-hidden="true" className="h-4 w-4" />
                          </AdminTableIconButton>
                          <AdminTableIconButton
                            label={t("assetCategories.actions.deactivate", {
                              defaultValue: "Deactivate category",
                            })}
                            onClick={() => {
                              setDeleteTarget({ id: category.id, name: category.name });
                              setDeleteError(null);
                            }}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <PauseCircle aria-hidden="true" className="h-4 w-4" />
                          </AdminTableIconButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleCategories.map((category) => {
              const statusKnown = typeof category.is_active === "boolean";
              const isActive = category.is_active === true;
              const assetCount = getCategoryAssetCount(category.name);
              return (
                <article
                  key={category.id}
                  className="rounded-xl border border-border bg-background p-4 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(category.id)}
                      onChange={() => toggleCategorySelection(category.id)}
                      aria-label={t("assetCategories.selection.selectCategory", {
                        name: category.name,
                        defaultValue: `Select ${category.name}`,
                      })}
                      className="mt-3 h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                    />
                    <span
                      aria-hidden="true"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300"
                    >
                      <Layers3 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-semibold text-foreground">{category.name}</h3>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
                            !statusKnown
                              ? "bg-muted text-muted-foreground"
                              : isActive
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
                          )}
                        >
                          {!statusKnown ? (
                            <CircleOff aria-hidden="true" className="h-3 w-3" />
                          ) : isActive ? (
                            <CheckCircle2 aria-hidden="true" className="h-3 w-3" />
                          ) : (
                            <CircleOff aria-hidden="true" className="h-3 w-3" />
                          )}
                          {!statusKnown
                            ? t("assetCategories.status.unavailable", {
                                defaultValue: "Status unavailable",
                              })
                            : isActive
                            ? t("assetCategories.status.active", { defaultValue: "Active" })
                            : t("assetCategories.status.inactive", { defaultValue: "Inactive" })}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 min-h-10 text-sm text-muted-foreground">
                        {category.description ||
                          t("assetCategories.list.noDescription", {
                            defaultValue: "No description provided.",
                          })}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-300">
                      <Boxes aria-hidden="true" className="h-4 w-4" />
                      {assetCount === null
                        ? t("assetCategories.list.assetCountUnavailable", {
                            defaultValue: "Asset count unavailable",
                          })
                        : t("assetCategories.list.assetsCount", {
                            count: assetCount,
                            defaultValue: `${assetCount} assets`,
                          })}
                    </span>
                    <div className="flex items-center gap-1">
                      <AdminTableIconButton
                        label={t("assetCategories.actions.edit")}
                        onClick={() => startEdit(category)}
                      >
                        <Pencil aria-hidden="true" className="h-4 w-4" />
                      </AdminTableIconButton>
                      <AdminTableIconButton
                        label={t("assetCategories.actions.deactivate", {
                          defaultValue: "Deactivate category",
                        })}
                        onClick={() => {
                          setDeleteTarget({ id: category.id, name: category.name });
                          setDeleteError(null);
                        }}
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <PauseCircle aria-hidden="true" className="h-4 w-4" />
                      </AdminTableIconButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!isLoading && !isError && filteredCategories.length > 0 && (
          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">
              {t("assetCategories.pagination.summary", {
                start: resultStart,
                end: resultEnd,
                total: filteredCategories.length,
                defaultValue: `Showing ${resultStart}–${resultEnd} of ${filteredCategories.length} categories`,
              })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-muted-foreground">
                <span>
                  {t("assetCategories.pagination.perPage", { defaultValue: "Per page" })}
                </span>
                <select
                  value={pageSize}
                  onChange={(event) => setPageSize(Number(event.target.value))}
                  className="min-h-10 rounded-md border border-border bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <AdminTableIconButton
                label={t("assetCategories.pagination.previous", { defaultValue: "Previous page" })}
                disabled={page === 1}
                onClick={() => setPage((currentPage) => Math.max(1, currentPage - 1))}
              >
                <ChevronLeft aria-hidden="true" className="h-4 w-4" />
              </AdminTableIconButton>
              <span className="min-w-16 text-center font-medium tabular-nums text-foreground">
                {page} / {totalPages}
              </span>
              <AdminTableIconButton
                label={t("assetCategories.pagination.next", { defaultValue: "Next page" })}
                disabled={page === totalPages}
                onClick={() =>
                  setPage((currentPage) => Math.min(totalPages, currentPage + 1))
                }
              >
                <ChevronRight aria-hidden="true" className="h-4 w-4" />
              </AdminTableIconButton>
            </div>
          </div>
        )}
      </SurfacePanel>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) resetForm();
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !isSubmitting) resetForm();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="asset-category-form-title"
            className="w-full max-w-md rounded-xl border border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 id="asset-category-form-title" className="text-lg font-semibold text-foreground">
                {editingId
                  ? t("assetCategories.form.editTitle")
                  : t("assetCategories.form.newTitle")}
              </h2>
              <AdminTableIconButton
                label={t("common.close", { defaultValue: "Close" })}
                onClick={resetForm}
                disabled={isSubmitting}
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </AdminTableIconButton>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div>
                <label
                  htmlFor="asset-category-name"
                  className="mb-1.5 block text-sm font-medium text-foreground"
                >
                  {t("assetCategories.form.nameLabel")}
                </label>
                <input
                  id="asset-category-name"
                  type="text"
                  required
                  autoFocus
                  maxLength={120}
                  value={formName}
                  onChange={(event) => setFormName(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                  placeholder={t("assetCategories.form.namePlaceholder")}
                />
              </div>
              <div>
                <label
                  htmlFor="asset-category-description"
                  className="mb-1.5 block text-sm font-medium text-foreground"
                >
                  {t("assetCategories.form.descriptionLabel")}
                </label>
                <textarea
                  id="asset-category-description"
                  value={formDescription}
                  onChange={(event) => setFormDescription(event.target.value)}
                  rows={4}
                  maxLength={500}
                  className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={isSubmitting}
                  className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
                >
                  {t("assetCategories.form.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !formName.trim()}
                  aria-busy={isSubmitting}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  )}
                  {editingId
                    ? t("assetCategories.form.update")
                    : t("assetCategories.form.create")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleteCategory.isPending) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !deleteCategory.isPending) {
              setDeleteTarget(null);
              setDeleteError(null);
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="asset-category-delete-title"
            aria-describedby="asset-category-delete-description"
            className="w-full max-w-md rounded-xl border border-border bg-card shadow-2xl"
          >
            <div className="px-6 py-5">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/40">
                  <PauseCircle
                    aria-hidden="true"
                    className="h-5 w-5 text-rose-600 dark:text-rose-400"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <h3
                    id="asset-category-delete-title"
                    className="text-lg font-semibold text-foreground"
                  >
                    {t("assetCategories.delete.title")}
                  </h3>
                  <p
                    id="asset-category-delete-description"
                    className="mt-1 text-sm text-muted-foreground"
                  >
                    {t("assetCategories.delete.message", { name: deleteTarget.name })}
                  </p>
                </div>
              </div>
            </div>
            {deleteError && (
              <div
                role="alert"
                className="mx-6 mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {deleteError}
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 rounded-b-xl border-t border-border bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError(null);
                }}
                disabled={deleteCategory.isPending}
                className="min-h-11 rounded-lg border border-border bg-background px-4 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
              >
                {t("assetCategories.delete.cancel")}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => deleteCategory.mutate(deleteTarget.id)}
                disabled={deleteCategory.isPending}
                aria-busy={deleteCategory.isPending}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:opacity-50"
              >
                {deleteCategory.isPending && (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                )}
                {deleteCategory.isPending
                  ? t("assetCategories.delete.inProgress")
                  : t("assetCategories.delete.confirm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
