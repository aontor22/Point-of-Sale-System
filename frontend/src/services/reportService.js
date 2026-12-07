import api from "@/lib/api";

export const getReportOptions = async (reportKey) => {
  const response = await api.get("/reports/options", { params: { reportKey } });
  return response.data.data;
};

export const getReportData = async (reportKey, params = {}) => {
  const response = await api.get(`/reports/${reportKey}`, { params });
  return response.data.data;
};

const getDownloadFilename = (contentDisposition, fallback) => {
  const value = String(contentDisposition || "");
  const utf8Match = value.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) return decodeURIComponent(utf8Match[1].replace(/["']/g, ""));

  const basicMatch = value.match(/filename=["']?([^;"']+)["']?/i);
  return basicMatch?.[1]?.trim() || fallback;
};

const getBlobErrorMessage = async (error) => {
  const data = error?.response?.data;
  if (!(data instanceof Blob)) return error?.response?.data?.message || error?.message;

  try {
    const text = await data.text();
    const parsed = JSON.parse(text);
    return parsed?.message || error?.message;
  } catch (_parseError) {
    return error?.message;
  }
};

export const downloadReportExport = async (reportKey, format, params = {}, allowed) => {
  if (typeof allowed !== "function" || !allowed()) throw new Error("Report export access changed");
  try {
    const response = await api.get(`/reports/${reportKey}/export`, {
      params: { ...params, format },
      responseType: "blob",
    });

    if (!allowed()) throw new Error("Report export access changed");
    const fallback = `${reportKey}-report.${format}`;
    const filename = getDownloadFilename(
      response.headers?.["content-disposition"],
      fallback
    );
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    return filename;
  } catch (error) {
    const message = await getBlobErrorMessage(error);
    if (message) error.message = message;
    throw error;
  }
};

