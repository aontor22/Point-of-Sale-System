
import api from "@/lib/api";

export const getCustomerOptions = async () => {
    const response = await api.get("/customers/options");
    return response.data.data;
};

export const getCustomers = async (params = {}) => {
    const response = await api.get("/customers", { params });
    return response.data.data;
};

export const createCustomer = async (payload) => {
    const response = await api.post("/customers", payload);
    return response.data.data.customer;
};

export const updateCustomer = async (id, payload) => {
    const response = await api.put(`/customers/${id}`, payload);
    return response.data.data.customer;
};

export const deleteCustomer = async (id) => {
    const response = await api.delete(`/customers/${id}`);
    return response.data;
};