import axios from 'axios';
import { toast } from 'sonner';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true, // send/receive the httpOnly auth cookie
  headers: {
    'Content-Type': 'application/json'
  }
});

// Propagate isApprovalRequest flag from 202 responses into the nested data object
// so that mutation onSuccess handlers can detect approval requests via res?.isApprovalRequest
api.interceptors.response.use((response) => {
  if (response.data?.isApprovalRequest) {
    if (response.data.data && typeof response.data.data === 'object') {
      response.data.data.isApprovalRequest = true;
    }
  }
  return response;
});

export const showApprovalToast = () => {
  toast.success('تم إرسال الطلب للموافقة بنجاح', {
    description: 'الطلب الآن قيد انتظار موافقة المسؤول.',
    action: {
      label: 'عرض طلباتي',
      onClick: () => {
        window.location.href = '/my-requests';
      }
    },
    duration: 5000,
  });
};

export default api;