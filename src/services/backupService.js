import api from "@/lib/api";

export const downloadCompanyBackup = async () => {
  const response = await api.get("/backup/export", {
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
