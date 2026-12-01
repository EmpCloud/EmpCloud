import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  X,
  GripVertical,
  Eye,
  SlidersHorizontal,
  ListPlus,
  Loader2,
} from "lucide-react";
import api from "@/api/client";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PagePattern";
import { EmptyState } from "@/components/ui/EmptyState";

const ENTITY_TYPES = [
  { key: "employee", label: "Employee" },
  { key: "department", label: "Department" },
  { key: "location", label: "Location" },
  { key: "project", label: "Project" },
  { key: "document", label: "Document" },
] as const;

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "textarea", label: "Text Area" },
  { value: "number", label: "Number" },
  { value: "decimal", label: "Decimal" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date & Time" },
  { value: "dropdown", label: "Dropdown" },
  { value: "multi_select", label: "Multi Select" },
  { value: "checkbox", label: "Checkbox" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "url", label: "URL" },
  { value: "file", label: "File" },
] as const;

type FieldDefinition = {
  id: number;
  entity_type: string;
  field_name: string;
  field_key: string;
  field_type: string;
  options: string[] | null;
  default_value: string | null;
  placeholder: string | null;
  is_required: boolean;
  is_active: boolean;
  is_searchable: boolean;
  validation_regex: string | null;
  min_value: number | null;
  max_value: number | null;
  sort_order: number;
  section: string;
  help_text: string | null;
};

const INITIAL_FORM = {
  field_name: "",
  field_type: "text" as string,
  options: [] as string[],
  default_value: "",
  placeholder: "",
  is_required: false,
  is_searchable: false,
  validation_regex: "",
  min_value: "" as string | number,
  max_value: "" as string | number,
  section: "Custom Fields",
  help_text: "",
};

export default function CustomFieldsSettingsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("employee");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...INITIAL_FORM });
  const [optionInput, setOptionInput] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const formRef = useRef<HTMLDivElement | null>(null);
  // Confirm-deactivate dialog state (replaces window.confirm). Holds the
  // field awaiting confirmation so the dialog can show its name.
  const [deleteFieldTarget, setDeleteFieldTarget] = useState<{ id: number; field_name: string } | null>(null);

  // #1491 — After the create/edit form is rendered, scroll it into view so the
  // user doesn't have to manually scroll up. Previously the form rendered above
  // the list but the page stayed scrolled near the row the user clicked, making
  // it look like nothing happened.
  useEffect(() => {
    if (showForm && formRef.current) {
      formRef.current.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [showForm, editingId]);

  // Fetch definitions
  const { data: fields = [], isLoading } = useQuery<FieldDefinition[]>({
    queryKey: ["custom-field-definitions", activeTab],
    queryFn: () =>
      api
        .get("/custom-fields/definitions", {
          params: { entity_type: activeTab },
        })
        .then((r) => r.data.data),
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (data: any) => api.post("/custom-fields/definitions", data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["custom-field-definitions"],
      });
      resetForm();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      api.put(`/custom-fields/definitions/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["custom-field-definitions"],
      });
      resetForm();
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/custom-fields/definitions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["custom-field-definitions"],
      });
      setDeleteFieldTarget(null);
    },
  });

  // Reorder mutation
  const reorderMutation = useMutation({
    mutationFn: (data: { entity_type: string; field_ids: number[] }) =>
      api.put("/custom-fields/definitions/reorder", data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["custom-field-definitions"],
      });
    },
  });

  function resetForm() {
    setForm({ ...INITIAL_FORM });
    setEditingId(null);
    setShowForm(false);
    setOptionInput("");
    setShowPreview(false);
  }

  function startEdit(field: FieldDefinition) {
    setForm({
      field_name: field.field_name,
      field_type: field.field_type,
      options: field.options || [],
      default_value: field.default_value || "",
      placeholder: field.placeholder || "",
      is_required: field.is_required,
      is_searchable: field.is_searchable,
      validation_regex: field.validation_regex || "",
      min_value: field.min_value ?? "",
      max_value: field.max_value ?? "",
      section: field.section || "Custom Fields",
      help_text: field.help_text || "",
    });
    setEditingId(field.id);
    setShowForm(true);
    // #1491 — scrollIntoView on the form ref runs via useEffect above once the
    // form mounts; this ensures the edit form is actually visible on screen.
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload: any = {
      field_name: form.field_name,
      field_type: form.field_type,
      is_required: form.is_required,
      is_searchable: form.is_searchable,
      section: form.section || "Custom Fields",
    };

    if (form.options.length > 0) payload.options = form.options;
    if (form.default_value) payload.default_value = form.default_value;
    if (form.placeholder) payload.placeholder = form.placeholder;
    if (form.validation_regex) payload.validation_regex = form.validation_regex;
    if (form.min_value !== "" && form.min_value !== null)
      payload.min_value = Number(form.min_value);
    if (form.max_value !== "" && form.max_value !== null)
      payload.max_value = Number(form.max_value);
    if (form.help_text) payload.help_text = form.help_text;

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: payload });
    } else {
      payload.entity_type = activeTab;
      createMutation.mutate(payload);
    }
  }

  function addOption() {
    const trimmed = optionInput.trim();
    if (trimmed && !form.options.includes(trimmed)) {
      setForm({ ...form, options: [...form.options, trimmed] });
      setOptionInput("");
    }
  }

  function removeOption(idx: number) {
    setForm({
      ...form,
      options: form.options.filter((_, i) => i !== idx),
    });
  }

  function moveField(fieldId: number, direction: "up" | "down") {
    const idx = fields.findIndex((f) => f.id === fieldId);
    if (idx === -1) return;
    if (direction === "up" && idx === 0) return;
    if (direction === "down" && idx === fields.length - 1) return;

    const newFields = [...fields];
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    [newFields[idx], newFields[swapIdx]] = [newFields[swapIdx], newFields[idx]];

    reorderMutation.mutate({
      entity_type: activeTab,
      field_ids: newFields.map((f) => f.id),
    });
  }

  const needsOptions = form.field_type === "dropdown" || form.field_type === "multi_select";
  const isNumeric = form.field_type === "number" || form.field_type === "decimal";

  // Group fields by section
  const sections: Record<string, FieldDefinition[]> = {};
  for (const f of fields) {
    const sec = f.section || "Custom Fields";
    if (!sections[sec]) sections[sec] = [];
    sections[sec].push(f);
  }

  const activeEntity = ENTITY_TYPES.find((entity) => entity.key === activeTab);
  const activeEntityLabel = activeEntity
    ? t(`customFieldsSettings.entityType.${activeEntity.key}`, { defaultValue: activeEntity.label })
    : activeTab;

  return (
    <PageShell>
      <PageHeader
        title={t("customFieldsSettings.page.title")}
        description={t("customFieldsSettings.page.subtitle")}
        icon={SlidersHorizontal}
        size="prominent"
        actions={!showForm ? (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 sm:w-auto"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            {t("customFieldsSettings.actions.addField")}
          </button>
        ) : undefined}
      />

      {/* Entity Type Tabs */}
      <div className="border-b border-border">
        <nav aria-label={t("customFieldsSettings.page.title")} className="flex gap-1 overflow-x-auto">
          {ENTITY_TYPES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeTab === key}
              onClick={() => {
                setActiveTab(key);
                resetForm();
              }}
              className={`min-h-11 whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${
                activeTab === key
                  ? "border-brand-600 text-brand-600 dark:text-brand-400"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
              }`}
            >
              {t(`customFieldsSettings.entityType.${key}`, { defaultValue: label })}
            </button>
          ))}
        </nav>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <div
          ref={formRef}
          className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground">
                {editingId ? t("customFieldsSettings.form.editTitle") : t("customFieldsSettings.form.newTitle")}
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">{activeEntityLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(!showPreview)}
                aria-pressed={showPreview}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-[13px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <Eye aria-hidden="true" className="h-4 w-4" />
                {showPreview ? t("customFieldsSettings.form.hidePreview") : t("customFieldsSettings.form.preview")}
              </button>
              <button
                type="button"
                onClick={resetForm}
                aria-label={t("customFieldsSettings.form.cancel")}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Field Name */}
              <div>
                <label htmlFor="custom-field-name" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.fieldNameLabel")}
                </label>
                <input
                  type="text"
                  id="custom-field-name"
                  name="fieldName"
                  autoComplete="off"
                  value={form.field_name}
                  onChange={(e) =>
                    setForm({ ...form, field_name: e.target.value })
                  }
                  placeholder={t("customFieldsSettings.form.fieldNamePlaceholder")}
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                  required
                />
              </div>

              {/* Field Type */}
              <div>
                <label htmlFor="custom-field-type" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.fieldTypeLabel")}
                </label>
                <select
                  id="custom-field-type"
                  name="fieldType"
                  value={form.field_type}
                  onChange={(e) =>
                    setForm({ ...form, field_type: e.target.value, options: [] })
                  }
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                >
                  {FIELD_TYPES.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {t(`customFieldsSettings.fieldType.${value}`, { defaultValue: label })}
                    </option>
                  ))}
                </select>
              </div>

              {/* Section */}
              <div>
                <label htmlFor="custom-field-section" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.sectionLabel")}
                </label>
                <input
                  type="text"
                  id="custom-field-section"
                  name="fieldSection"
                  autoComplete="off"
                  value={form.section}
                  onChange={(e) =>
                    setForm({ ...form, section: e.target.value })
                  }
                  placeholder={t("customFieldsSettings.form.sectionPlaceholder")}
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                />
              </div>

              {/* Placeholder */}
              <div>
                <label htmlFor="custom-field-placeholder" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.placeholderLabel")}
                </label>
                <input
                  type="text"
                  id="custom-field-placeholder"
                  name="fieldPlaceholder"
                  autoComplete="off"
                  value={form.placeholder}
                  onChange={(e) =>
                    setForm({ ...form, placeholder: e.target.value })
                  }
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                />
              </div>

              {/* Default Value */}
              <div>
                <label htmlFor="custom-field-default" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.defaultValueLabel")}
                </label>
                <input
                  type="text"
                  id="custom-field-default"
                  name="fieldDefaultValue"
                  autoComplete="off"
                  value={form.default_value}
                  onChange={(e) =>
                    setForm({ ...form, default_value: e.target.value })
                  }
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                />
              </div>

              {/* Validation Regex */}
              <div>
                <label htmlFor="custom-field-regex" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.validationRegexLabel")}
                </label>
                <input
                  type="text"
                  id="custom-field-regex"
                  name="fieldValidationRegex"
                  autoComplete="off"
                  value={form.validation_regex}
                  onChange={(e) =>
                    setForm({ ...form, validation_regex: e.target.value })
                  }
                  placeholder="^[A-Z]{2}\d{4}$"
                  className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                />
              </div>

              {/* Min/Max for numeric fields */}
              {isNumeric && (
                <>
                  <div>
                    <label htmlFor="custom-field-min" className="block text-sm font-medium text-muted-foreground mb-1">
                      {t("customFieldsSettings.form.minValueLabel")}
                    </label>
                    <input
                      type="number"
                      id="custom-field-min"
                      name="fieldMinValue"
                      value={form.min_value}
                      onChange={(e) =>
                        setForm({ ...form, min_value: e.target.value })
                      }
                      className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                    />
                  </div>
                  <div>
                    <label htmlFor="custom-field-max" className="block text-sm font-medium text-muted-foreground mb-1">
                      {t("customFieldsSettings.form.maxValueLabel")}
                    </label>
                    <input
                      type="number"
                      id="custom-field-max"
                      name="fieldMaxValue"
                      value={form.max_value}
                      onChange={(e) =>
                        setForm({ ...form, max_value: e.target.value })
                      }
                      className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Help Text */}
            <div>
              <label htmlFor="custom-field-help" className="block text-sm font-medium text-muted-foreground mb-1">
                {t("customFieldsSettings.form.helpTextLabel")}
              </label>
              <textarea
                id="custom-field-help"
                name="fieldHelpText"
                autoComplete="off"
                value={form.help_text}
                onChange={(e) =>
                  setForm({ ...form, help_text: e.target.value })
                }
                rows={2}
                className="w-full border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                placeholder={t("customFieldsSettings.form.helpTextPlaceholder")}
              />
            </div>

            {/* Options for dropdown/multi-select */}
            {needsOptions && (
              <div>
                <label htmlFor="custom-field-option" className="block text-sm font-medium text-muted-foreground mb-1">
                  {t("customFieldsSettings.form.optionsLabel")}
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    id="custom-field-option"
                    name="fieldOption"
                    autoComplete="off"
                    value={optionInput}
                    onChange={(e) => setOptionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addOption();
                      }
                    }}
                    placeholder={t("customFieldsSettings.form.optionInputPlaceholder")}
                    className="flex-1 border border-border rounded-md px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-brand-500 bg-card text-foreground"
                  />
                  <button
                    type="button"
                    onClick={addOption}
                    className="px-3 py-2 bg-muted text-foreground rounded-md text-[13px] hover:bg-muted-foreground/10 transition-colors"
                  >
                    {t("customFieldsSettings.form.addOption")}
                  </button>
                </div>
                {form.options.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.options.map((opt, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 px-2.5 py-1 rounded-md text-[13px]"
                      >
                        {opt}
                        <button
                          type="button"
                          onClick={() => removeOption(idx)}
                          aria-label={`${t("customFieldsSettings.form.cancel")} ${opt}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-brand-500 hover:bg-brand-100 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400 dark:hover:bg-brand-900/40 dark:hover:text-brand-200"
                        >
                          <X aria-hidden="true" className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Checkboxes */}
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.is_required}
                  onChange={(e) =>
                    setForm({ ...form, is_required: e.target.checked })
                  }
                  className="rounded border-border text-brand-600 dark:text-brand-400 focus:ring-brand-500"
                />
                {t("customFieldsSettings.form.requiredLabel")}
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.is_searchable}
                  onChange={(e) =>
                    setForm({ ...form, is_searchable: e.target.checked })
                  }
                  className="rounded border-border text-brand-600 dark:text-brand-400 focus:ring-brand-500"
                />
                {t("customFieldsSettings.form.searchableLabel")}
              </label>
            </div>

            {/* Preview */}
            {showPreview && (
              <div className="border border-dashed border-border rounded-lg p-4 bg-muted">
                <p className="text-xs font-medium text-muted-foreground mb-2 uppercase">
                  {t("customFieldsSettings.form.fieldPreviewHeading")}
                </p>
                <FieldPreview form={form} />
              </div>
            )}

            {/* Error Display */}
            {(createMutation.isError || updateMutation.isError) && (() => {
              // #1372 — Surface backend validation errors clearly. Some Zod errors
              // arrive as { error: { message, details: [...] } }; render details too
              // so users can tell *why* a Required + Searchable combo was rejected.
              const err: any = createMutation.error || updateMutation.error;
              const resp = err?.response?.data?.error;
              const details: any[] = Array.isArray(resp?.details) ? resp.details : [];
              const message =
                resp?.message
                || err?.response?.data?.message
                || err?.message
                || t("customFieldsSettings.error.saveFailed");
              return (
                <div role="alert" className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3">
                  <div className="font-medium">{message}</div>
                  {details.length > 0 && (
                    <ul className="list-disc list-inside mt-1 text-xs">
                      {details.map((d, i) => (
                        <li key={i}>
                          {(d?.path && d.path.length > 0 ? `${d.path.join(".")}: ` : "") +
                            (d?.message || JSON.stringify(d))}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })()}

            {/* Actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border px-4 text-[13px] font-semibold text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                {t("customFieldsSettings.form.cancel")}
              </button>
              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand-600 px-4 text-[13px] font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {createMutation.isPending || updateMutation.isPending
                  ? t("customFieldsSettings.form.saving")
                  : editingId ? t("customFieldsSettings.form.updateField") : t("customFieldsSettings.form.createField")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Field Definitions List */}
      {isLoading ? (
        <div role="status" aria-live="polite" className="flex min-h-48 items-center justify-center gap-2 text-[13px] text-muted-foreground">
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
          {t("customFieldsSettings.list.loading")}
        </div>
      ) : fields.length === 0 ? (
        <div id="custom-fields-panel">
          <EmptyState
            icon={ListPlus}
            title={t("customFieldsSettings.list.emptyTitle", { name: activeEntityLabel })}
            description={t("customFieldsSettings.list.emptyHint")}
            action={!showForm ? (
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand-600 px-4 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                {t("customFieldsSettings.actions.addField")}
              </button>
            ) : undefined}
          />
        </div>
      ) : (
        <div id="custom-fields-panel" className="space-y-5">
        {Object.entries(sections).map(([sectionName, sectionFields]) => (
          <div key={sectionName} className="mb-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">{sectionName}</h2>
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">{sectionFields.length}</span>
            </div>
            {/*
              #1492 — overflow-x-auto on the scroll container and min-w on the
              table keep the action column (edit/delete icons) reachable on
              narrow widths instead of clipping them off-screen.
            */}
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
              <table className="w-full min-w-[720px]">
                <thead className="bg-muted">
                  <tr>
                    <th className="w-10" />
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.fieldName")}
                    </th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.key")}
                    </th>
                    <th className="text-left text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.type")}
                    </th>
                    <th className="text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.required")}
                    </th>
                    <th className="text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.searchable")}
                    </th>
                    <th className="text-right text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-4 py-2.5">
                      {t("customFieldsSettings.table.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sectionFields.map((field) => (
                    <tr key={field.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-2">
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveField(field.id, "up")}
                            aria-label={`${field.field_name} ↑`}
                            disabled={fields.findIndex((item) => item.id === field.id) === 0}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-30"
                          >
                            <ChevronUp aria-hidden="true" className="h-4 w-4" />
                          </button>
                          <GripVertical aria-hidden="true" className="h-4 w-4 text-muted-foreground/50" />
                          <button
                            type="button"
                            onClick={() => moveField(field.id, "down")}
                            aria-label={`${field.field_name} ↓`}
                            disabled={fields.findIndex((item) => item.id === field.id) === fields.length - 1}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-30"
                          >
                            <ChevronDown aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-[13px] font-medium text-foreground">
                          {field.field_name}
                        </div>
                        {field.help_text && (
                          <div className="text-[11px] text-muted-foreground mt-0.5">
                            {field.help_text}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-[13px] text-muted-foreground font-mono tabular-nums">
                        {field.field_key}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="inline-block bg-muted text-muted-foreground px-2 py-0.5 rounded text-xs font-medium">
                          {t(`customFieldsSettings.fieldType.${field.field_type}`, { defaultValue: field.field_type })}
                        </span>
                        {field.options && field.options.length > 0 && (
                          <span className="text-xs text-muted-foreground ml-1">
                            {t("customFieldsSettings.table.optionCount", { count: field.options.length })}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {field.is_required ? (
                          <span className="text-green-600 dark:text-green-400 text-xs font-medium">
                            {t("customFieldsSettings.table.yes")}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50 text-xs">{t("customFieldsSettings.table.no")}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {field.is_searchable ? (
                          <span className="text-green-600 dark:text-green-400 text-xs font-medium">
                            {t("customFieldsSettings.table.yes")}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50 text-xs">{t("customFieldsSettings.table.no")}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => startEdit(field)}
                            aria-label={`${t("customFieldsSettings.table.editAria")} ${field.field_name}`}
                            className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-brand-950/40 dark:hover:text-brand-400"
                          >
                            <Pencil aria-hidden="true" className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteFieldTarget({ id: field.id, field_name: field.field_name })}
                            aria-label={`${t("customFieldsSettings.table.deleteAria")} ${field.field_name}`}
                            className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteFieldTarget !== null}
        title={
          deleteFieldTarget
            ? t("customFieldsSettings.confirm.titleNamed", { name: deleteFieldTarget.field_name })
            : t("customFieldsSettings.confirm.title")
        }
        description={t("customFieldsSettings.confirm.description")}
        confirmText={t("customFieldsSettings.confirm.confirmText")}
        variant="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteFieldTarget && deleteMutation.mutate(deleteFieldTarget.id)}
        onCancel={() => setDeleteFieldTarget(null)}
      />
    </PageShell>
  );
}

// ---------------------------------------------------------------------------
// Field Preview Component
// ---------------------------------------------------------------------------

function FieldPreview({ form }: { form: typeof INITIAL_FORM }) {
  const { t } = useTranslation();
  const commonClass =
    "w-full border border-border rounded-md px-3 py-2 text-[13px] bg-card text-foreground";

  return (
    <div className="max-w-md">
      <label className="block text-sm font-medium text-muted-foreground mb-1">
        {form.field_name || t("customFieldsSettings.preview.defaultFieldName")}
        {form.is_required && <span className="text-red-500 ml-1">*</span>}
      </label>

      {form.field_type === "text" ||
      form.field_type === "email" ||
      form.field_type === "phone" ||
      form.field_type === "url" ? (
        <input
          type={
            form.field_type === "email"
              ? "email"
              : form.field_type === "phone"
              ? "tel"
              : form.field_type === "url"
              ? "url"
              : "text"
          }
          placeholder={
            form.placeholder ||
            t("customFieldsSettings.preview.enterValue", {
              name: form.field_name || t("customFieldsSettings.preview.enterValueFallback"),
            })
          }
          className={commonClass}
          disabled
        />
      ) : form.field_type === "textarea" ? (
        <textarea
          placeholder={
            form.placeholder ||
            t("customFieldsSettings.preview.enterValue", {
              name: form.field_name || t("customFieldsSettings.preview.enterValueFallback"),
            })
          }
          rows={3}
          className={commonClass}
          disabled
        />
      ) : form.field_type === "number" || form.field_type === "decimal" ? (
        <input
          type="number"
          placeholder={form.placeholder || "0"}
          className={commonClass}
          disabled
        />
      ) : form.field_type === "date" ? (
        <input type="date" className={commonClass} disabled />
      ) : form.field_type === "datetime" ? (
        <input type="datetime-local" className={commonClass} disabled />
      ) : form.field_type === "dropdown" ? (
        <select className={commonClass} disabled>
          <option>
            {t("customFieldsSettings.preview.selectOption", {
              name: form.field_name || t("customFieldsSettings.preview.selectOptionFallback"),
            })}
          </option>
          {form.options.map((opt, i) => (
            <option key={i}>{opt}</option>
          ))}
        </select>
      ) : form.field_type === "multi_select" ? (
        <div className="flex flex-wrap gap-2 p-2 border border-border rounded-md bg-card min-h-[38px]">
          {form.options.length > 0 ? (
            form.options.map((opt, i) => (
              <span
                key={i}
                className="bg-muted text-muted-foreground px-2 py-0.5 rounded text-xs"
              >
                {opt}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted-foreground">{t("customFieldsSettings.preview.noOptions")}</span>
          )}
        </div>
      ) : form.field_type === "checkbox" ? (
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="rounded border-border"
            disabled
          />
          {form.field_name || t("customFieldsSettings.preview.checkboxFallback")}
        </label>
      ) : form.field_type === "file" ? (
        <input type="file" className={commonClass} disabled />
      ) : (
        <input type="text" className={commonClass} disabled />
      )}

      {form.help_text && (
        <p className="text-xs text-muted-foreground mt-1">{form.help_text}</p>
      )}
    </div>
  );
}
