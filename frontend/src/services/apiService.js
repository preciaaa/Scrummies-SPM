// frontend/src/services/apiService.js
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json'
    }
});

export default {
    // Health check
    checkHealth() {
        return apiClient.get('/health');
    },
    
    // User operations (replace your Supabase calls)
    getProfiles() {
        return apiClient.get('/profiles');
    },
    
    getProfileById(id) {
        return apiClient.get(`/profiles/${id}`);
    },
    
    createProfile(profileData) {
        return apiClient.post('/profiles', profileData);
    },
    
    updateProfile(id, profileData) {
        return apiClient.put(`/profiles/${id}`, profileData);
    },
    
    deleteProfile(id) {
        return apiClient.delete(`/profiles/${id}`);
    },

    // Project operations
    getProjectCollaborators(projectId) {
        return apiClient.get(`/projects/${projectId}/collaborators`);
    },

    getProjectTasksByProject({ projectId, owner, createdBy } = {}) {
        const params = new URLSearchParams();
        if (projectId) params.append('projectId', projectId);
        if (owner) params.append('owner', owner);
        if (createdBy) params.append('createdBy', createdBy);

        const query = params.toString();
        const url = query ? `/tasks/userTaskByProject?${query}` : '/tasks/userTaskByProject';
        return apiClient.get(url);
    }
};
