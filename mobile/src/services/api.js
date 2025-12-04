import axios from 'axios';
import { Platform } from 'react-native';

// Use 10.0.2.2 for Android Emulator, localhost for iOS Simulator
// For physical device, use your machine's IP address
const BASE_URL = 'https://migingo-backend.onrender.com/api'

const api = axios.create({
    baseURL: BASE_URL,
});

export const register = async (email, password, username) => {
    const response = await api.post('/auth/register', { email, password, username });
    return response.data;
};

export const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
};

export const collectLayer = async (issuanceId, itemIndex, layerIndex) => {
    const response = await api.patch(`/stock-issuance/${issuanceId}/item/${itemIndex}/layer/${layerIndex}/collect`);
    return response.data;
};

export const getCollectedItems = (vehicleId) => api.get(`/vehicles/${vehicleId}/collected-items`);

export const getVehicles = () => api.get('/vehicles');
export const getIssuances = (vehicleId) => api.get(`/vehicles/${vehicleId}/issuances`);

export const breakVehicleUnit = (vehicleId, inventoryId, unit, quantityToBreak, targetUnit) =>
    api.post(`/vehicles/${vehicleId}/break-unit`, { inventoryId, unit, quantityToBreak, targetUnit });

export const recordSale = (saleData) => api.post('/sales', saleData);
export const getSalesStats = (params) => api.get('/sales/stats', { params });
export const getSales = (params) => api.get('/sales', { params });


export default api;

