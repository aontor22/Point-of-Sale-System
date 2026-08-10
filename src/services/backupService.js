import api from "@/lib/api";

export const getBackupCompanies = async () => {
  const response = await api.get("/backup/companies");
  return response.data.data;
};

export const getBackupHistory = async (companyId = "") => {
  const response = await api.get("/backup/history", {
    params: companyId ? { companyId } : {},
  });

  return response.data.data;
};

export const downloadCompanyBackup = async (companyId = "") => {
  const response = await api.get("/backup/export", {
    params: companyId ? { companyId } : {},
    responseType: "blob",
    timeout: 120000,
  });

  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);

  return {
    blob: response.data,
    fileName: match?.[1] || `zensoft-pos-backup-${new Date().toISOString().slice(0, 10)}.json`,
  };
};


export const getStoredBackupDownload = async (
  backupId,
  companyId = ""
) => {
  const response = await api.get(
    `/backup/history/${encodeURIComponent(backupId)}/download`,
    {
      params: companyId ? { companyId } : {},
      timeout: 30000,
    }
  );

  return response.data.data;
};


export const getBackupRecoveryStatus = async (companyId = "") => {
  const response = await api.get("/backup/recovery-status", {
    params: companyId ? { companyId } : {},
    timeout: 30000,
  });

  return response.data.data;
};

export const verifyStoredBackup = async (backupId, companyId = "") => {
  const response = await api.post(
    `/backup/history/${encodeURIComponent(backupId)}/verify`,
    null,
    {
      params: companyId ? { companyId } : {},
      timeout: 120000,
    }
  );

  return response.data.data;
};

export const previewBackupRestore = async (file) => {
  const formData = new FormData();
  formData.append("backup", file);

  const response = await api.post("/backup/restore/preview", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    timeout: 120000,
  });

  return response.data.data;
};
