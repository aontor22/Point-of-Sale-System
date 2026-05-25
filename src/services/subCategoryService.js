import api from "@/lib/api";

export const getSubCategories = async (params = {}) => {
    const response = await api.get("/sub-categories", { params });
    return response.data.data;
};

export const createSubCategory = async (payload) => {
    const response = await api.post("/sub-categories", payload);
    return response.data.data.subCategory;
};

export const updateSubCategory = async (id, payload) => {
    const response = await api.put(`/sub-categories/${id}`, payload);
    return response.data.data.subCategory;
};

export const deleteSubCategory = async (id) => {
    const response = await api.delete(`/sub-categories/${id}`);
    return response.data;
};