import api from "@/lib/api";

export const getBillers = async (params = {}) => {
    const response = await api.get("/billers", { params });
    return response.data.data;
};

export const createBiller = async (payload) => {
    const response = await api.post("/billers", payload);
    return response.data.data.biller;
};

export const updateBiller = async (id, payload) => {
    const response = await api.put(`/billers/${id}`, payload);
    return response.data.data.biller;
};

export const deleteBiller = async (id) => {
    const response = await api.delete(`/billers/${id}`);
    return response.data;
};