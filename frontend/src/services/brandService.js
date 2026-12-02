import api from "@/lib/api";

export const getBrands = async (params = {}) => {
    const response = await api.get("/brands", { params });
    return response.data.data;
};

export const createBrand = async (payload) => {
    const response = await api.post("/brands", payload, {
        headers:
            payload instanceof FormData
                ? { "Content-Type": "multipart/form-data" }
                : {},
    });

    return response.data.data.brand;
};

export const updateBrand = async (id, payload) => {
    const response = await api.put(`/brands/${id}`, payload, {
        headers:
            payload instanceof FormData
                ? { "Content-Type": "multipart/form-data" }
                : {},
    });

    return response.data.data.brand;
};

export const deleteBrand = async (id) => {
    const response = await api.delete(`/brands/${id}`);
    return response.data;
};
