import api from "@/lib/api";

export const getSubCategories = async (params = {}) => {
    const response = await api.get("/sub-categories", { params });
    return response.data.data;
};

export const createSubCategory = async (payload) => {
    const response = await api.post("/sub-categories", payload, {
        headers:
            payload instanceof FormData
                ? { "Content-Type": "multipart/form-data" }
                : {},
    });

    return response.data.data.subCategory;
};

export const updateSubCategory = async (id, payload) => {
    const response = await api.put(`/sub-categories/${id}`, payload, {
        headers:
            payload instanceof FormData
                ? { "Content-Type": "multipart/form-data" }
                : {},
    });

    return response.data.data.subCategory;
};

export const deleteSubCategory = async (id) => {
    const response = await api.delete(`/sub-categories/${id}`);
    return response.data;
};

export const getSubCategoryOptions = async () => {
    const response = await api.get("/sub-categories/options");
    return response.data.data;
};
