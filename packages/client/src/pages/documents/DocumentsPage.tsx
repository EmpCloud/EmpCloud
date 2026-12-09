import { getFormattingLocale } from "@/lib/formatting-locale";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useState, useCallback } from "react";
import { Navigate } from "react-router-dom";
import api from "@/api/client";
import { useAuthStore } from "@/lib/auth-store";
import {
  FileText,
  Search,
  Upload,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  X,
  Users,
  Download,
  Trash2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { showToast } from "@/components/ui/Toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageShell } from "@/components/ui/PagePattern";

// --- Hooks ---

function useDocuments(params?: { page?: number; user_id?: number; category_id?: number; search?: string }) {
  return useQuery({
    queryKey: ["documents", params],
    queryFn: () => api.get("/documents", { params }).then((r) => r.data),
  });
}

function useDocCategories() {
  return useQuery({
    queryKey: ["doc-categories"],
    queryFn: () => api.get("/documents/categories").then((r) => r.data.data),
  });
}

function useExpiryAlerts(days = 30) {
  return useQuery({
    queryKey: ["doc-expiry-alerts", days],
    queryFn: () => api.get("/documents/tracking/expiry", { params: { days } }).then((r) => r.data.data),
  });
}

function useMandatoryTracking() {
  return useQuery({
    queryKey: ["doc-mandatory-tracking"],
    queryFn: () => api.get("/documents/tracking/mandatory").then((r) => r.data.data),
  });
}

function useUploadDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      api.post("/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["doc-categories"] });
    },
  });
}

function useVerifyDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: number; is_verified: boolean; verification_remarks?: string }) =>
      api.put(`/documents/${id}/verify`, data).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["doc-expiry-alerts"] });
    },
  });
}

function useRejectDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, rejection_reason }: { id: number; rejection_reason: string }) =>
      api.post(`/documents/${id}/reject`, { rejection_reason }).then((r) => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["doc-expiry-alerts"] });
    },
  });
}

function useDeleteDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/documents/${id}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["documents"] });
      qc.invalidateQueries({ queryKey: ["doc-categories"] });
    },
  });
}

// --- Component ---

type DocTab = "all" | "expiring" | "mandatory";

const HR_ROLES = ["hr_admin", "org_admin", "super_admin"];

export default function DocumentsPage() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isHR = user && HR_ROLES.includes(user.role);

  // Employees should only see their own documents via /documents/my
  if (!isHR) {
    return <Navigate to="/documents/my" replace />;
  }

  const [page, setPage] = useState(1);
  const [searchUserId] = useState<string>("");
  const [searchText, setSearchText] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [showUpload, setShowUpload] = useState(false);
  const [activeTab, setActiveTab] = useState<DocTab>("all");
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedDocIds, setSelectedDocIds] = useState<number[]>([]);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [bulkDeleteIds, setBulkDeleteIds] = useState<number[]>([]);
  // Confirm-delete dialog state (replaces window.confirm for deleting a document).
  const [deleteDocId, setDeleteDocId] = useState<number | null>(null);

  const params: Record<string, number | string> = { page };
  if (searchUserId) params.user_id = Number(searchUserId);
  if (searchText) params.search = searchText;
  if (filterCategory) params.category_id = Number(filterCategory);

  const { data: docsData, isLoading } = useDocuments(params);
  const { data: categories } = useDocCategories();
  const { data: expiryAlerts } = useExpiryAlerts();
  const { data: mandatoryData } = useMandatoryTracking();

  const docs = docsData?.data || [];
  const meta = docsData?.meta;
  const missingCount = mandatoryData?.missing?.length || 0;
  const expiringCount = expiryAlerts?.length || 0;

  const uploadDoc = useUploadDocument();
  const verifyDoc = useVerifyDocument();
  const rejectDoc = useRejectDocument();
  const deleteDoc = useDeleteDocument();

  const allVisibleSelected = docs.length > 0 && docs.every((doc: any) => selectedDocIds.includes(doc.id));

  const toggleDocumentSelection = (id: number) => {
    setSelectedDocIds((current) =>
      current.includes(id) ? current.filter((docId) => docId !== id) : [...current, id],
    );
  };

  const toggleAllVisibleDocuments = () => {
    const visibleIds = docs.map((doc: any) => doc.id);
    setSelectedDocIds((current) =>
      allVisibleSelected
        ? current.filter((id) => !visibleIds.includes(id))
        : Array.from(new Set([...current, ...visibleIds])),
    );
  };

  const downloadSelectedDocuments = async () => {
    const selectedDocs = docs.filter((doc: any) => selectedDocIds.includes(doc.id));
    for (const doc of selectedDocs) {
      await handleDownload(doc.id, doc.name);
    }
  };

  // Fetch users for employee dropdown
  const [employeeSearch, setEmployeeSearch] = useState("");
  const { data: employeeList } = useQuery({
    queryKey: ["users-list-docs", employeeSearch],
    queryFn: () =>
      api
        .get("/users", { params: { per_page: 50, ...(employeeSearch && { search: employeeSearch }) } })
        .then((r) => r.data.data),
    enabled: showUpload,
  });

  // Upload form state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploadCategory, setUploadCategory] = useState("");
  const [uploadUserId, setUploadUserId] = useState("");
  const [uploadExpiry, setUploadExpiry] = useState("");

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadCategory) return;

    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("category_id", uploadCategory);
    formData.append("name", uploadName || uploadFile.name);
    if (uploadUserId) formData.append("user_id", uploadUserId);
    if (uploadExpiry) formData.append("expires_at", uploadExpiry);

    await uploadDoc.mutateAsync(formData);
    uploadDoc.reset();
    setShowUpload(false);
    setUploadFile(null);
    setUploadName("");
    setUploadCategory("");
    setUploadUserId("");
    setUploadExpiry("");
    setEmployeeSearch("");
  };

  const handleDownload = useCallback(async (docId: number, docName: string) => {
    try {
      const response = await api.get(`/documents/${docId}/download`, { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", docName || "document");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      showToast("error", t("documents.page.downloadFailed"));
    }
  }, [t]);

  const handleReject = (docId: number) => {
    if (!rejectReason.trim()) return;
    rejectDoc.mutate(
      { id: docId, rejection_reason: rejectReason },
      {
        onSuccess: () => {
          setRejectingId(null);
          setRejectReason("");
        },
      },
    );
  };

  const getExpiryClass = (expiresAt: string | null) => {
    if (!expiresAt) return "";
    const now = new Date();
    const expiry = new Date(expiresAt);
    if (expiry < now) return "text-red-600 dark:text-red-400 font-medium";
    const daysUntil = (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (daysUntil <= 30) return "text-orange-600 dark:text-orange-400 font-medium";
    return "text-muted-foreground";
  };

  const getStatusBadge = (doc: any) => {
    const status = doc.verification_status || (doc.is_verified ? "verified" : "pending");
    if (status === "verified" || doc.is_verified) {
      return (
        <span className="flex items-center gap-1 text-xs text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/40 px-2 py-0.5 rounded-md w-fit">
          <CheckCircle className="h-3 w-3" /> {t("documents.page.verified")}
        </span>
      );
    }
    if (status === "rejected") {
      return (
        <span className="flex items-center gap-1 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 px-2 py-0.5 rounded-md w-fit">
          <XCircle className="h-3 w-3" /> {t("documents.page.rejected")}
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md w-fit">
        <Clock className="h-3 w-3" /> {t("documents.page.pending")}
      </span>
    );
  };

  return (
    <PageShell>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-[24px] font-bold leading-tight tracking-tight text-foreground">
            {t("documents.page.title")}
          </h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{t("documents.page.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowUpload(!showUpload);
            // Clear previous upload error/warning when toggling the form
            if (showUpload) {
              uploadDoc.reset();
              setUploadFile(null);
              setUploadName("");
              setUploadCategory("");
              setUploadUserId("");
              setUploadExpiry("");
              setEmployeeSearch("");
            }
          }}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 sm:w-auto"
        >
          <Upload aria-hidden="true" className="h-4 w-4" /> {t("documents.page.uploadDocument")}
        </button>
      </header>

      {/* Missing-mandatory banner — surface compliance gap without making admins hunt for it.
          Shown only when there are outstanding mandatory-doc requirements and the user is not
          already looking at the mandatory tab (so it acts as a CTA, not a redundant header). */}
      {missingCount > 0 && activeTab !== "mandatory" && (
        <section className="flex flex-col gap-4 rounded-xl border border-rose-200 bg-rose-50/80 p-4 shadow-sm dark:border-rose-900/50 dark:bg-rose-950/30 sm:flex-row sm:items-center">
          <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="flex-1">
            <p className="text-[14px] font-semibold text-rose-800 dark:text-rose-200">
              {t("documents.page.mandatoryOutstanding", { count: missingCount })}
            </p>
            <p className="mt-0.5 text-[12px] text-rose-700 dark:text-rose-300">
              {t("documents.page.mandatoryOutstandingHint")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("mandatory")}
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-card px-4 text-[13px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 dark:border-rose-800 dark:text-rose-200 dark:hover:bg-rose-950/50"
          >
            {t("documents.page.reviewNow")}
          </button>
        </section>
      )}

      {/* Alert Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[
          { tab: "all" as DocTab, label: t("documents.page.totalDocuments"), value: meta?.total ?? 0, detail: t("documents.page.subtitle"), icon: FileText, border: "border-blue-200", bg: "bg-blue-50/65", iconBg: "bg-blue-100 text-blue-600", valueColor: "text-blue-900", bars: "bg-blue-300" },
          { tab: "expiring" as DocTab, label: t("documents.page.expiring30"), value: expiringCount, detail: t("documents.page.expiringHeading"), icon: Clock, border: "border-amber-200", bg: "bg-amber-50/65", iconBg: "bg-amber-100 text-amber-600", valueColor: "text-amber-700", bars: "bg-amber-300" },
          { tab: "mandatory" as DocTab, label: t("documents.page.missingMandatory"), value: missingCount, detail: t("documents.page.mandatoryOutstandingHint"), icon: AlertTriangle, border: "border-rose-200", bg: "bg-rose-50/65", iconBg: "bg-rose-100 text-rose-600", valueColor: "text-rose-700", bars: "bg-rose-300" },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.tab}
              type="button"
              onClick={() => setActiveTab(card.tab)}
              aria-pressed={activeTab === card.tab}
              className={`relative min-h-[88px] overflow-hidden rounded-xl border p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 ${card.border} ${card.bg} ${activeTab === card.tab ? "ring-2 ring-brand-500/20" : ""}`}
            >
              <div className="flex items-center gap-4">
                <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}>
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className={`text-[24px] font-bold leading-none ${card.valueColor}`}>{card.value}</p>
                  <p className="mt-1 text-[13px] font-medium text-slate-700 dark:text-slate-200">{card.label}</p>
                  <p className="mt-0.5 max-w-[300px] truncate text-[11px] text-muted-foreground">{card.detail}</p>
                </div>
              </div>
              <span aria-hidden="true" className="absolute bottom-4 right-5 flex h-7 items-end gap-1 opacity-80">
                {[10, 16, 22, 29].map((height) => <span key={height} className={`w-1.5 rounded-t-sm ${card.bars}`} style={{ height }} />)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Reject Modal */}
      {rejectingId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-card rounded-lg shadow-xl w-full max-w-md p-6 mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground">{t("documents.page.rejectTitle")}</h3>
              <button onClick={() => { setRejectingId(null); setRejectReason(""); }} className="text-muted-foreground hover:text-muted-foreground">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.rejectionReason")} *</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                rows={3}
                placeholder={t("documents.page.rejectionPlaceholder")}
                required
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => { setRejectingId(null); setRejectReason(""); }} className="bg-card text-foreground px-4 py-2 text-[13px] border border-border rounded-md">
                {t("documents.page.cancel")}
              </button>
              <button
                onClick={() => handleReject(rejectingId)}
                disabled={rejectDoc.isPending || !rejectReason.trim()}
                className="bg-red-600 text-white px-4 py-2 rounded-md text-[13px] font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {rejectDoc.isPending ? t("documents.page.rejecting") : t("documents.page.rejectDocument")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Form */}
      {showUpload && (
        <form onSubmit={handleUpload} className="bg-card rounded-lg border border-border p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">{t("documents.page.uploadDocument")}</h3>
            <button type="button" onClick={() => setShowUpload(false)} className="text-muted-foreground hover:text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.fieldFile")} *</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.docx"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.fieldDocName")}</label>
              <input
                type="text"
                value={uploadName}
                onChange={(e) => setUploadName(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                placeholder={t("documents.page.docNamePlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.fieldCategory")} *</label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                required
              >
                <option value="">{t("documents.page.selectCategory")}</option>
                {(categories || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.fieldEmployee")}</label>
              <div className="relative">
                <input
                  type="text"
                  value={employeeSearch}
                  onChange={(e) => { setEmployeeSearch(e.target.value); if (!e.target.value) setUploadUserId(""); }}
                  className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
                  placeholder={t("documents.page.employeePlaceholder")}
                />
                {employeeSearch && employeeList && employeeList.length > 0 && !uploadUserId && (
                  <div className="absolute z-10 mt-1 w-full bg-card border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
                    {employeeList.map((u: any) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setUploadUserId(String(u.id));
                          setEmployeeSearch(`${u.first_name} ${u.last_name} (${u.email})`);
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted border-b border-border last:border-0"
                      >
                        <span className="font-medium text-foreground">{u.first_name} {u.last_name}</span>
                        <span className="text-muted-foreground ml-2">{u.email}</span>
                      </button>
                    ))}
                  </div>
                )}
                {uploadUserId && (
                  <button
                    type="button"
                    onClick={() => { setUploadUserId(""); setEmployeeSearch(""); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">{t("documents.page.fieldExpiry")}</label>
              <input
                type="date"
                value={uploadExpiry}
                onChange={(e) => setUploadExpiry(e.target.value)}
                className="bg-card text-foreground w-full px-3 py-2 border border-border rounded-md text-[13px]"
              />
            </div>
          </div>
          {uploadDoc.isError && (
            <div className="mt-4 bg-red-50 dark:bg-red-950/40 border border-red-200 text-red-700 dark:text-red-300 text-sm rounded-md px-4 py-3">
              {(uploadDoc.error as any)?.response?.data?.error?.message || t("documents.page.uploadFailed")}
            </div>
          )}
          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              disabled={uploadDoc.isPending || !uploadFile || !uploadCategory}
              className="flex items-center gap-2 bg-brand-600 text-white px-4 py-2 rounded-md text-[13px] font-medium hover:bg-brand-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" /> {uploadDoc.isPending ? t("documents.page.uploading") : t("documents.page.upload")}
            </button>
          </div>
        </form>
      )}

      {/* Tab: Expiring Documents */}
      {activeTab === "expiring" && (
        <div className="mb-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" /> {t("documents.page.expiringHeading")}
          </h3>
          {expiringCount === 0 ? (
            <div className="bg-card rounded-lg border border-border p-8 text-center text-muted-foreground">
              {t("documents.page.noExpiring")}
            </div>
          ) : (
            <div className="bg-card rounded-lg border border-border overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-muted border-b border-border">
                  <tr>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colDocument")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colEmployee")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colCategory")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colExpires")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colStatus")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(expiryAlerts || []).map((doc: any) => {
                    const isExpired = new Date(doc.expires_at) < new Date();
                    return (
                      <tr key={doc.id} className={isExpired ? "bg-red-50/50 dark:bg-red-950/30" : "bg-orange-50/30 dark:bg-orange-950/20"}>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <FileText className={`h-5 w-5 ${isExpired ? "text-red-400" : "text-orange-400"}`} />
                            <span className="text-sm font-medium text-foreground">{doc.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-sm text-muted-foreground">
                          {doc.user_first_name} {doc.user_last_name}
                          {doc.user_emp_code && <span className="text-muted-foreground ml-1">({doc.user_emp_code})</span>}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[11px] bg-muted text-muted-foreground px-2 py-0.5 rounded-md">{doc.category_name}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`text-sm font-medium ${isExpired ? "text-red-600 dark:text-red-400" : "text-orange-600 dark:text-orange-400"}`}>
                            {isExpired ? t("documents.page.expiredPrefix") + " " : ""}{new Date(doc.expires_at).toLocaleDateString(getFormattingLocale())}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {doc.is_verified ? (
                            <span className="text-xs text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/40 px-2 py-0.5 rounded-md">{t("documents.page.verified")}</span>
                          ) : (
                            <span className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md">{t("documents.page.pending")}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Missing Mandatory */}
      {activeTab === "mandatory" && (
        <div className="mb-6">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-red-500" /> {t("documents.page.missingHeading")}
          </h3>
          {missingCount === 0 ? (
            <div className="bg-card rounded-lg border border-border p-8 text-center text-muted-foreground">
              {t("documents.page.allSubmitted")}
            </div>
          ) : (
            <div className="bg-card rounded-lg border border-border overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-muted border-b border-border">
                  <tr>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colEmployee")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colEmployeeCode")}</th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">{t("documents.page.colMissingDocument")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(mandatoryData?.missing || []).map((item: any, i: number) => (
                    <tr key={i} className="hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-2.5 text-sm font-medium text-foreground">{item.user_name}</td>
                      <td className="px-4 py-2.5 text-sm text-muted-foreground">{item.emp_code || "--"}</td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-md font-medium">{item.category_name}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: All Documents */}
      {activeTab === "all" && (
        <>
          {/* Compact filter row mirrors the document-management reference. */}
          <section className="rounded-xl border border-border bg-card p-3 shadow-sm">
            <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-[minmax(320px,1fr)_220px_auto]">
            <label className="relative block">
              <span className="sr-only">{t("documents.page.searchPlaceholder")}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                autoComplete="off"
                value={searchText}
                onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
                className="h-10 w-full rounded-lg border border-border bg-card pl-11 pr-4 text-[13px] text-foreground outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                placeholder={t("documents.page.searchPlaceholder")}
              />
            </label>
            <label className="relative block min-w-0">
              <span className="sr-only">{t("documents.page.fieldCategory")}</span>
              <select
                value={filterCategory}
                onChange={(e) => { setFilterCategory(e.target.value); setPage(1); }}
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-[13px] text-foreground outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="">{t("documents.page.allCategories")}</option>
                {(categories || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setShowMoreFilters((current) => !current)}
              aria-expanded={showMoreFilters}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-[13px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
            >
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4" /> {t("documents.page.moreFilters", "More Filters")}
            </button>
            </div>
            {showMoreFilters && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <span className="mr-1 text-[12px] font-medium text-muted-foreground">{t("documents.page.quickViews", "Quick views")}</span>
                <button type="button" onClick={() => setActiveTab("expiring")} className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[12px] font-medium text-amber-700 hover:bg-amber-100">
                  {t("documents.page.expiring30")} ({expiringCount})
                </button>
                <button type="button" onClick={() => setActiveTab("mandatory")} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-[12px] font-medium text-rose-700 hover:bg-rose-100">
                  {t("documents.page.missingMandatory")} ({missingCount})
                </button>
                {(searchText || filterCategory) && (
                  <button type="button" onClick={() => { setSearchText(""); setFilterCategory(""); setPage(1); }} className="ml-auto text-[12px] font-semibold text-brand-600 hover:text-brand-700">
                    {t("common.reset")}
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Documents Table */}
          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="flex min-h-12 flex-wrap items-center gap-3 border-b border-border px-4 py-2.5">
              <label className="inline-flex items-center gap-2 text-[12px] font-medium text-muted-foreground">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisibleDocuments}
                  aria-label={t("documents.page.selectAll", "Select all documents")}
                  className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500"
                />
                {selectedDocIds.length} {t("documents.page.selected", "selected")}
              </label>
              <span className="h-5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                onClick={downloadSelectedDocuments}
                disabled={selectedDocIds.length === 0}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-100 px-3 text-[12px] font-semibold text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-800 dark:text-slate-300"
              >
                <Download aria-hidden="true" className="h-3.5 w-3.5" /> {t("documents.page.download")}
              </button>
              <button
                type="button"
                onClick={() => setBulkDeleteIds(selectedDocIds)}
                disabled={selectedDocIds.length === 0}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-100 px-3 text-[12px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-slate-800 dark:text-slate-300"
              >
                <Trash2 aria-hidden="true" className="h-3.5 w-3.5" /> {t("documents.page.delete")}
              </button>
            </div>
            <div className="overflow-x-auto">
            <table className="min-w-[1120px] w-full">
              <caption className="sr-only">{t("documents.page.subtitle")}</caption>
              <thead className="border-b border-border bg-slate-50/90 dark:bg-slate-900/50">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3 text-left">
                    <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisibleDocuments} aria-label={t("documents.page.selectAll", "Select all documents")} className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500" />
                  </th>
                  {["colDocument", "colEmployee", "colCategory", "colExpiry", "colStatus", "colActions"].map((key) => (
                    <th key={key} scope="col" className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t(`documents.page.${key}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={7} className="px-6 py-10 text-center text-muted-foreground">{t("documents.page.loading")}</td></tr>
                ) : docs.length === 0 ? (
                  <tr><td colSpan={7} className="px-6 py-10 text-center text-muted-foreground">{t("documents.page.noDocuments")}</td></tr>
                ) : (
                  docs.map((doc: any) => (
                    <tr key={doc.id} className="h-[66px] transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                      <td className="px-4 py-3">
                        <input type="checkbox" checked={selectedDocIds.includes(doc.id)} onChange={() => toggleDocumentSelection(doc.id)} aria-label={`${t("documents.page.select", "Select")} ${doc.name}`} className="h-4 w-4 rounded border-border text-brand-600 focus:ring-brand-500" />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span aria-hidden="true" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-brand-600 dark:bg-brand-950/40 dark:text-brand-300">
                            <FileText className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-sm font-medium text-foreground">{doc.name}</p>
                            <p className="text-xs text-muted-foreground">{doc.mime_type} &middot; {doc.file_size ? `${(doc.file_size / 1024).toFixed(0)} KB` : ""}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {doc.user_first_name} {doc.user_last_name}
                        {doc.user_emp_code && <span className="text-muted-foreground ml-1">({doc.user_emp_code})</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">{doc.category_name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-sm ${getExpiryClass(doc.expires_at)}`}>
                          {doc.expires_at ? new Date(doc.expires_at).toLocaleDateString(getFormattingLocale()) : "--"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {getStatusBadge(doc)}
                        {doc.verification_status === "rejected" && doc.rejection_reason && (
                          <p className="text-xs text-red-500 mt-1 max-w-[200px] truncate" title={doc.rejection_reason}>
                            {doc.rejection_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                          <button
                            type="button"
                            onClick={() => handleDownload(doc.id, doc.name)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-brand-600 transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 dark:text-brand-400"
                          >
                            <Download aria-hidden="true" className="h-3.5 w-3.5" />
                            {t("documents.page.download")}
                          </button>
                          {isHR && !doc.is_verified && doc.verification_status !== "rejected" && (
                            <>
                              <button
                                type="button"
                                onClick={() => verifyDoc.mutate({ id: doc.id, is_verified: true })}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-emerald-600 transition-colors hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 dark:text-emerald-400"
                              >
                                <CheckCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                {t("documents.page.verify")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectingId(doc.id)}
                                className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-rose-600 transition-colors hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 dark:text-rose-400"
                              >
                                <XCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                {t("documents.page.reject")}
                              </button>
                            </>
                          )}
                          {isHR && doc.verification_status === "rejected" && (
                            <button
                              type="button"
                              onClick={() => verifyDoc.mutate({ id: doc.id, is_verified: true })}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-emerald-600 transition-colors hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 dark:text-emerald-400"
                            >
                              <CheckCircle aria-hidden="true" className="h-3.5 w-3.5" />
                              {t("documents.page.verify")}
                            </button>
                          )}
                          {isHR && (
                            <button
                              type="button"
                              onClick={() => setDeleteDocId(doc.id)}
                              aria-label={`${t("documents.page.delete")}: ${doc.name}`}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs font-semibold text-rose-600 transition-colors hover:text-rose-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 dark:text-rose-400"
                            >
                              <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                              {t("documents.page.delete")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>

            {/* Pagination */}
              <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row">
                <p className="text-[13px] text-muted-foreground">
                  {t("documents.page.pageOf", { page: meta?.page || 1, total_pages: meta?.total_pages || 1, total: meta?.total || 0 })}
                </p>
                <div className="flex items-center gap-2">
                  <span className="mr-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground">10 {t("documents.page.perPage", "per page")}</span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page === 1}
                    aria-label={t("documents.page.previous")}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                  >
                    <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg bg-brand-600 px-3 text-[13px] font-semibold text-white">{meta?.page || 1}</span>
                  <button
                    type="button"
                    onClick={() => setPage((p) => p + 1)}
                    disabled={!meta || page >= meta.total_pages}
                    aria-label={t("documents.page.next")}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                  >
                    <ChevronRight aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={deleteDocId !== null}
        title={t("documents.page.deleteTitle")}
        description={t("documents.page.deleteDesc")}
        confirmText={t("documents.page.delete")}
        variant="danger"
        loading={deleteDoc.isPending}
        onConfirm={() => {
          if (deleteDocId !== null) {
            deleteDoc.mutate(deleteDocId, {
              onSuccess: () => setDeleteDocId(null),
            });
          }
        }}
        onCancel={() => setDeleteDocId(null)}
      />
      <ConfirmDialog
        open={bulkDeleteIds.length > 0}
        title={t("documents.page.deleteTitle")}
        description={t("documents.page.deleteSelectedDesc", {
          count: bulkDeleteIds.length,
          defaultValue: `Delete ${bulkDeleteIds.length} selected document(s)? This action cannot be undone.`,
        })}
        confirmText={t("documents.page.delete")}
        variant="danger"
        loading={deleteDoc.isPending}
        onConfirm={async () => {
          await Promise.all(bulkDeleteIds.map((id) => deleteDoc.mutateAsync(id)));
          setSelectedDocIds([]);
          setBulkDeleteIds([]);
        }}
        onCancel={() => setBulkDeleteIds([])}
      />
    </PageShell>
  );
}
