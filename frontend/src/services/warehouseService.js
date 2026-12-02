import api from "@/lib/api";

export const getWarehouses = async (params = {}) => {
    const response = await api.get("/warehouses", { params });
    return response.data.data;
};

export const createWarehouse = async (payload) => {
    const response = await api.post("/warehouses", payload);
    return response.data.data.warehouse;
};

export const updateWarehouse = async (id, payload) => {
    const response = await api.put(`/warehouses/${id}`, payload);
    return response.data.data.warehouse;
};

export const deleteWarehouse = async (id) => {
    const response = await api.delete(`/warehouses/${id}`);
    return response.data;
};