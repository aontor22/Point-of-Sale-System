import api from "@/lib/api";

export const getUnits = async (params = {}) => {
    const response = await api.get("/units", { params });
    return response.data.data;
};

export const createUnit = async (payload) => {
    const response = await api.post("/units", payload);
    return response.data.data.unit;
};

export const updateUnit = async (id, payload) => {
    const response = await api.put(`/units/${id}`, payload);
    return response.data.data.unit;
};

export const deleteUnit = async (id) => {
    const response = await api.delete(`/units/${id}`);
    return response.data;
};