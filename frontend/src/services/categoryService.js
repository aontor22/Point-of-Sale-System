import api from "@/lib/api";

export const getCategories = async (params = {}) => {
    const response = await api.get("/categories", { params });
    return response.data.data;
};

export const createCategory = async (payload) => {
    const response = await api.post("/categories", payload);
    return response.data.data.category;
};

export const updateCategory = async (id, payload) => {
    const response = await api.put(`/categories/${id}`, payload);
    return response.data.data.category;
};

export const deleteCategory = async (id) => {
    const response = await api.delete(`/categories/${id}`);
    return response.data;
};