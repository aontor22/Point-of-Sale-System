import React, { useEffect, useMemo, useState } from "react";
import { Camera, KeyRound, Mail, Phone, Save, ShieldCheck, UserRound } from "lucide-react";
import { appToast } from "@/components/ui/AppToast";
import { getProfile, updateProfile, updateProfilePassword } from "@/services/profileService";
import { resolveAssetUrl } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";

const emptyPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const getInitials = (name = "") => {
  const parts = String(name || "User").trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "US";
};

const compressImage = (file) => {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);

    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSize = 420;
        const ratio = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = () => reject(new Error("Failed to process image"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });
};

export default function Profile() {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", avatar: "" });
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);

  const roleLabel = useMemo(() => {
    return profile?.role?.name || String(profile?.roleType || "User").replaceAll("_", " ");
  }, [profile]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const user = await getProfile();
      setProfile(user);
      setForm({
        fullName: user?.fullName || "",
        email: user?.email || "",
        phone: user?.phone || "",
        avatar: resolveAssetUrl(user?.avatar || user?.image || user?.photo || "", "", "users"),
      });
    } catch (error) {
      appToast.error(error?.response?.data?.message || t("Failed to load profile"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const image = await compressImage(file);
      if (image?.length > 2 * 1024 * 1024) {
        appToast.error(t("Image is too large. Please choose a smaller image."));
        return;
      }
      setForm((prev) => ({ ...prev, avatar: image }));
    } catch (error) {
      appToast.error(error.message || t("Failed to upload image"));
    }
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    if (!form.fullName || !form.email) {
      appToast.error(t("Full name and email are required"));
      return;
    }

    try {
      setSaving(true);
      const user = await updateProfile(form);
      setProfile(user);
      appToast.success(t("Profile updated successfully"));
    } catch (error) {
      appToast.error(error?.response?.data?.message || t("Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      appToast.error(t("Current password and new password are required"));
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      appToast.error(t("Confirm password does not match"));
      return;
    }

    try {
      setSaving(true);
      await updateProfilePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm(emptyPasswordForm);
      appToast.success(t("Password updated successfully"));
    } catch (error) {
      appToast.error(error?.response?.data?.message || t("Failed to update password"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t("My Profile")}</h1>
        <p className="text-sm text-slate-500">{t("Update your account information, avatar and password.")}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              {form.avatar ? (
                <img src={form.avatar} alt={t("Profile")} className="h-28 w-28 rounded-full object-cover ring-4 ring-blue-100" />
              ) : (
                <div className="flex h-28 w-28 items-center justify-center rounded-full bg-blue-100 text-3xl font-bold text-blue-700 ring-4 ring-blue-100">
                  {getInitials(form.fullName)}
                </div>
              )}
              <label className="absolute bottom-1 right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-blue-600 text-white shadow hover:bg-blue-700">
                <Camera size={17} />
                <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
              </label>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">{form.fullName || t("User")}</h2>
            <p className="text-sm text-slate-500">{roleLabel}</p>
            <div className="mt-5 grid w-full grid-cols-1 gap-3 text-left">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t("User ID")}</p>
                <p className="text-sm font-semibold text-slate-800">{profile?.userNo || "-"}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t("Company")}</p>
                <p className="text-sm font-semibold text-slate-800">{profile?.company?.name || "-"}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{t("Status")}</p>
                <p className="text-sm font-semibold text-green-700">{profile?.status || "-"}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <form onSubmit={handleProfileSave} className="rounded-xl border bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2">
              <UserRound className="text-blue-600" size={20} />
              <h2 className="text-lg font-semibold text-slate-900">{t("Profile Information")}</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Full Name *")}</label>
                <input
                  value={form.fullName}
                  onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Email *")}</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                    className="w-full rounded-md border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Phone")}</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={form.phone}
                    onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                    className="w-full rounded-md border border-slate-200 py-2 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Role")}</label>
                <div className="flex h-[38px] items-center rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">
                  <ShieldCheck size={16} className="mr-2 text-blue-600" /> {roleLabel}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button type="submit" disabled={saving || loading} className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60">
                <Save size={16} /> {saving ? t("Saving...") : t("Save Profile")}
              </button>
            </div>
          </form>

          <form onSubmit={handlePasswordSave} className="rounded-xl border bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2">
              <KeyRound className="text-blue-600" size={20} />
              <h2 className="text-lg font-semibold text-slate-900">{t("Change Password")}</h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Current Password")}</label>
                <input
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(event) => setPasswordForm((prev) => ({ ...prev, currentPassword: event.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("New Password")}</label>
                <input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(event) => setPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">{t("Confirm Password")}</label>
                <input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(event) => setPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60">
                <KeyRound size={16} /> {t("Update Password")}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
