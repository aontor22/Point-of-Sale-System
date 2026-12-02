import React from "react";
import { Archive, Building2, Loader2, PauseCircle, PlayCircle, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const actionConfig = {
  suspend: {
    title: "Suspend company",
    description: "Tenant users will lose access immediately and all existing sessions will be revoked.",
    confirmLabel: "Suspend Company",
    icon: PauseCircle,
    buttonVariant: "destructive",
    notice: "Company data and subscriptions will remain preserved. Reactivating the company will require users to sign in again.",
  },
  reactivate: {
    title: "Reactivate company",
    description: "Tenant access will be restored, but previously revoked sessions will remain invalid.",
    confirmLabel: "Reactivate Company",
    icon: PlayCircle,
    buttonVariant: "default",
    notice: "Users must sign in again after reactivation.",
  },
  archive: {
    title: "Archive company",
    description: "The company will be removed from active Super Admin lists and tenant access will be blocked.",
    confirmLabel: "Archive Company",
    icon: Archive,
    buttonVariant: "destructive",
    notice: "This is a soft archive. Company data, subscriptions and transactions remain preserved for audit and recovery purposes.",
  },
};

const CompanyLifecycleModal = ({
  open,
  onOpenChange,
  action = "suspend",
  company,
  loading = false,
  onConfirm,
}) => {
  const config = actionConfig[action] || actionConfig.suspend;
  const Icon = config.icon;

  const handleOpenChange = (nextOpen) => {
    if (loading) return;
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5" />
            {config.title}
          </DialogTitle>
          <DialogDescription>{config.description}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-lg border bg-slate-50 p-3 dark:bg-slate-950">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-200">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold">{company?.company || company?.name || "Selected company"}</p>
            <p className="truncate text-xs text-muted-foreground">{company?.ownerEmail || company?.email || "No owner email"}</p>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{config.notice}</p>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={config.buttonVariant}
            disabled={loading}
            onClick={onConfirm}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Processing..." : config.confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CompanyLifecycleModal;
