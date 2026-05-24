import api from "../lib/api";

const ADMIN_EMAIL = "admin@zensoftlab.com";

export const loginUser = async (password) => {
  const response = await api.post("/auth/login", {
    email: ADMIN_EMAIL,
    password,
  });

  console.log("LOGIN RESPONSE:", response.data);

  const token = response.data?.data?.token;
  const user = response.data?.data?.user;

  if (!token) {
    throw new Error("Token not found in login response");
  }

  localStorage.setItem("zensoft_pos_token", token);
  localStorage.setItem("zensoft_pos_user", JSON.stringify(user));

  console.log("SAVED TOKEN:", localStorage.getItem("zensoft_pos_token"));

  return user;
};

export const getCurrentUser = () => {
  const user = localStorage.getItem("zensoft_pos_user");
  return user ? JSON.parse(user) : null;
};

export const logoutUser = () => {
  localStorage.removeItem("zensoft_pos_token");
  localStorage.removeItem("zensoft_pos_user");
  window.location.href = "/login";
};