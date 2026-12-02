import api from "@/lib/api";

export const getWarranties = async (params = {}) => {
    const response = await api.get("/warranties", { params });
    return response.data.data;
};

export const createWarranty = async (payload) => {
    const response = await api.post("/warranties", payload);
    return response.data.data.warranty;
};

export const updateWarranty = async (id, payload) => {
    const response = await api.put(`/warranties/${id}`, payload);
    return response.data.data.warranty;
};

export const deleteWarranty = async (id) => {
    const response = await api.delete(`/warranties/${id}`);
    return response.data;
};