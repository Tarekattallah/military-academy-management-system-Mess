import api from '../api';

export async function getApprovalRequests(params) {
  const { data } = await api.get('/approval-requests', { params });
  return data.data;
}

export async function getApprovalRequest(publicId) {
  const { data } = await api.get(`/approval-requests/${publicId}`);
  return data.data;
}

export async function approveRequest(publicId) {
  const { data } = await api.post(`/approval-requests/${publicId}/approve`);
  return data;
}

export async function rejectRequest({ publicId, reason }) {
  const { data } = await api.post(`/approval-requests/${publicId}/reject`, { reason });
  return data;
}

export async function cancelRequest(publicId) {
  const { data } = await api.post(`/approval-requests/${publicId}/cancel`);
  return data;
}
