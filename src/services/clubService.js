import { API_CONFIG, API_ENDPOINTS } from "../config/api.js";
import { apiClient } from "./apiClient.js";
import { mockClubService, resetSeedData } from "./mockClubService.js";

export const clubService = {
  isSeedMode() {
    return API_CONFIG.enableSeedData;
  },

  async getPublicOverview() {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.getPublicOverview();
    }
    return apiClient.get(API_ENDPOINTS.PUBLIC_OVERVIEW, { skipAuthRedirect: true });
  },

  async getDashboard() {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.getDashboard();
    }
    return apiClient.get(API_ENDPOINTS.DASHBOARD);
  },

  async getMyMemberDashboard(memberId) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.getMyMemberDashboard(memberId);
    }
    return apiClient.get(API_ENDPOINTS.MY_DASHBOARD);
  },

  async completeMyGoogleMemberProfile(payload) {
    if (API_CONFIG.enableSeedData) {
      throw new Error("Not applicable in local demo mode.");
    }
    return apiClient.post(API_ENDPOINTS.AUTH.MY_PROFILE, payload);
  },

  async updateMyMemberProfile(memberId, payload) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.updateMyMemberProfile(memberId, payload);
    }
    return apiClient.patch(API_ENDPOINTS.AUTH.MY_PROFILE, payload);
  },

  async createRecord(tableName, payload) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.createRecord(tableName, payload);
    }
    return apiClient.post(API_ENDPOINTS.RECORDS(tableName), payload);
  },

  async updateRecord(tableName, id, payload) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.updateRecord(tableName, id, payload);
    }
    return apiClient.patch(API_ENDPOINTS.RECORD(tableName, id), payload);
  },

  async deleteRecord(tableName, id) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.deleteRecord(tableName, id);
    }
    return apiClient.delete(API_ENDPOINTS.RECORD(tableName, id));
  },

  async saveRollCall(payload) {
    if (API_CONFIG.enableSeedData) {
      return mockClubService.saveRollCall(payload);
    }
    return apiClient.post(API_ENDPOINTS.ATTENDANCE_ROLL_CALL, payload);
  },

  async uploadAsset(formData) {
    if (!(formData instanceof FormData)) {
      throw new Error("uploadAsset requires a FormData payload.");
    }
    if (API_CONFIG.enableSeedData) {
      return { ok: true, isSeedMode: true, message: "Asset upload simulated in local seed mode." };
    }
    return apiClient.post(API_ENDPOINTS.UPLOAD_ASSET, formData);
  },

  resetSeed() {
    if (!API_CONFIG.enableSeedData) return null;
    return resetSeedData();
  },
};
