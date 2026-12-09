import { useLocalizedLabels } from "@/components/ui/LocalizedText";
// =============================================================================
// EMP CLOUD — Confirmation Dialog (replaces window.confirm)
// =============================================================================
//
// Usage:
//   <ConfirmDialog
//     open={open}
//     title="Mark as filled?"
//     description="This position will be removed from the open vacancies list."
//     confirmText="Mark as Filled"
//     variant="success"
//     loading={mutation.isPending}
//     onConfirm={() => mutation.mutate(id)}
//     onCancel={() => setOpen(false)}
//   />
// =============================================================================

import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

type Variant = "danger" | "success" | "info";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: Variant;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_STYLES: Record<Variant, { icon: typeof AlertTriangle; iconBg: string; iconColor: string; button: string }> = {
  danger: {
    icon: AlertTriangle,
    iconBg: "bg-red-50 dark:bg-red-950/40",
    iconColor: "text-red-600 dark:text-red-400",
    button: "bg-red-600 hover:bg-red-700",
  },
  success: {
    icon: CheckCircle2,
    iconBg: "bg-green-50 dark:bg-green-950/40",
    iconColor: "text-green-600 dark:text-green-400",
    button: "bg-green-600 hover:bg-green-700",
  },
  info: {
    icon: AlertTriangle,
    iconBg: "bg-blue-50 dark:bg-blue-950/40",
    iconColor: "text-blue-600 dark:text-blue-400",
    button: "bg-brand-600 hover:bg-brand-700",
  },
};

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText,
  variant = "info",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const translateLabel = useLocalizedLabels();
  const style = VARIANT_STYLES[variant];
  const Icon = style.icon;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div aria-hidden="true" className={`shrink-0 rounded-full p-2 ${style.iconBg}`}>
                <Icon className={`h-5 w-5 ${style.iconColor}`} />
              </div>
              <div className="flex-1">
                <Dialog.Title className="text-base font-semibold text-foreground">
                  {title}
                </Dialog.Title>
                {description && (
                  <Dialog.Description className="mt-2 text-sm text-muted-foreground">
                    {description}
                  </Dialog.Description>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-col-reverse justify-end gap-3 rounded-b-xl border-t border-border bg-muted px-6 py-4 sm:flex-row">
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              className="min-h-10 rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50"
            >
              {cancelText ?? translateLabel("common.cancel")}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className={`min-h-10 rounded-lg px-4 py-2 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:opacity-50 ${style.button}`}
            >
              {loading ? translateLabel("assetDetail.confirm.working") : (confirmText ?? translateLabel("common.confirm"))}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
