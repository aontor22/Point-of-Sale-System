import React from "react";
import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";

import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const copyText = async (value) => {
  const text = String(value || "");
  if (!text) return false;

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  return copied;
};

const ValueRow = ({ label, value, copyable = false, secret = false }) => {
  const [revealed, setRevealed] = React.useState(!secret);
  const displayValue = secret && !revealed ? "••••••••••••" : value || "-";

  const handleCopy = async () => {
    try {
      const copied = await copyText(value);
      if (!copied) throw new Error("Copy is not available");
      appToast.success(`${label} copied`);
    } catch (_error) {
      appToast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  return (
    <div className="rounded-lg border bg-slate-50 p-3 dark:bg-slate-950">
      <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 break-all font-mono text-sm font-semibold text-slate-800 dark:text-slate-100">
          {displayValue}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {secret && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={revealed ? "Hide password" : "Show password"}
              onClick={() => setRevealed((current) => !current)}
            >
              {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          )}
          {copyable && value && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={`Copy ${label}`}
              onClick={handleCopy}
            >
              <Copy className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const CompanyProvisioningModal = ({ open, onOpenChange, data }) => {
  if (!data) return null;

  const owner = data.owner || {};
  const operation = data.operation || "provisioning";
  const heading = operation === "password-reset"
    ? "Owner password reset"
    : operation === "ownership-transfer"
      ? "Ownership transferred"
      : "Tenant admin ready";
  const description = operation === "password-reset"
    ? "The designated owner password was changed and all previous owner sessions were revoked."
    : operation === "ownership-transfer"
      ? "The designated company owner was updated successfully. Previous ownership sessions were revoked."
      : "The company and its login-ready Admin account were provisioned successfully.";
  const credentialsText = [
    `Company: ${data.companyName || "-"}`,
    `Owner: ${owner.fullName || "-"}`,
    `Login email: ${owner.email || "-"}`,
    `User number: ${owner.userNo || "-"}`,
    data.temporaryPassword ? `Temporary password: ${data.temporaryPassword}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const handleCopyAll = async () => {
    try {
      const copied = await copyText(credentialsText);
      if (!copied) throw new Error("Copy is not available");
      appToast.success("Login credentials copied");
    } catch (_error) {
      appToast.error("Failed to copy login credentials");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            {heading}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {data.temporaryPassword ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
            <div className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Save the temporary password now. It is returned only in this successful response and is never stored as plain text.
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-100">
            No new password was issued. The selected existing account keeps its current password.
          </div>
        )}

        <div className="space-y-3">
          <ValueRow label="Company" value={data.companyName} />
          <ValueRow label="Owner" value={owner.fullName} />
          <ValueRow label="Login email" value={owner.email} copyable />
          <ValueRow label="User number" value={owner.userNo} copyable />
          {data.temporaryPassword && (
            <ValueRow label="Temporary password" value={data.temporaryPassword} copyable secret />
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          The account has the company Admin role and cannot access Super Admin permissions.{data.sessionRevoked ? " Previous affected sessions were revoked." : ""}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={handleCopyAll}>
            <Copy className="mr-2 h-4 w-4" /> Copy credentials
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CompanyProvisioningModal;
