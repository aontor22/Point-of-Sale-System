import api, { resolveAssetUrl } from "@/lib/api";
import { USER_KEY } from "@/services/authService";

const prepareProfilePayload = (payload = {}) => {
  const { avatarFile, ...body } = payload;
  if (!(avatarFile instanceof File)) return body;

  const formData = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined) return;
    formData.append(key, value === null ? "" : String(value));
  });
  formData.append("avatar", avatarFile);
  return formData;
};

const normalizeProfileUser = (user = null) => {
  if (!user) return null;

  return {
    ...user,
    avatar: resolveAssetUrl(
      user.avatar || user.image || user.photo || "",
      user.avatar || "",
      "users"
    ),
  };
};

export const getProfile = async () => {
  const response = await api.get("/profile");
  return normalizeProfileUser(response.data?.data?.user);
};

export const updateProfile = async (payload) => {
  const response = await api.put("/profile", prepareProfilePayload(payload));
  const user = normalizeProfileUser(response.data?.data?.user);

  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.dispatchEvent(
      new CustomEvent("zensoft:profile-updated", { detail: { user } })
    );
  }

  return user;
};

export const updateProfilePassword = async (payload) => {
  const response = await api.put("/profile/password", payload);
  return response.data;
};
