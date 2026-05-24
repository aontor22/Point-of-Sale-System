import api from "../lib/api";

export const loginUser = async (password) => {
  const response = await api.post("/auth/login", {
    email: "admin@zensoftlab.com",
    password,
  });

  const { token, user } = response.data.data;

  localStorage.setItem("zensoft_pos_token", token);
  localStorage.setItem("zensoft_pos_user", JSON.stringify(user));

  return user;
};

export const logoutUser = () => {
  localStorage.removeItem("zensoft_pos_token");
  localStorage.removeItem("zensoft_pos_user");
  window.location.href = "/logout";
};