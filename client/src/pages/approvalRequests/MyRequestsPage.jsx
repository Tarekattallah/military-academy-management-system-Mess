import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../../components/layout/AppLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { toast } from 'sonner';
import { X, Eye } from 'lucide-react';
import { getApprovalRequests, cancelRequest } from '../../lib/api/approvalRequests';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { useAuth } from '../../contexts/AuthContext';

const statusMap = {
  PENDING: { label: 'قيد الانتظار', variant: 'warning' },
  EXECUTED: { label: 'تم التنفيذ', variant: 'success' },
  REJECTED: { label: 'مرفوض', variant: 'destructive' },
  CANCELLED: { label: 'ملغي', variant: 'secondary' },
  FAILED: { label: 'فشل التنفيذ', variant: 'destructive' },
};

const statusMessages = {
  PENDING: 'الطلب في انتظار موافقة المسؤول.',
  EXECUTED: 'تمت الموافقة وتنفيذ العملية بنجاح.',
  REJECTED: 'تم رفض الطلب.',
  CANCELLED: 'تم إلغاء الطلب.',
  FAILED: 'تمت الموافقة على الطلب ولكن فشل تنفيذ العملية.',
};

export function MyRequestsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [selectedRequest, setSelectedRequest] = useState(null);

  // The backend controller automatically filters by user ID if not super admin
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['my-approval-requests'],
    queryFn: () => getApprovalRequests(),
  });

  const cancelMutation = useMutation({
    mutationFn: (publicId) => cancelRequest(publicId),
    onSuccess: () => {
      toast.success('تم إلغاء الطلب بنجاح');
      queryClient.invalidateQueries(['my-approval-requests']);
      setSelectedRequest(null);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'حدث خطأ أثناء الإلغاء');
    },
  });

  const handleCancel = (publicId) => {
    if (confirm('هل أنت متأكد من إلغاء هذا الطلب؟')) {
      cancelMutation.mutate(publicId);
    }
  };

  const columns = [
    {
      header: 'رقم الطلب',
      accessorKey: 'publicId',
      cell: (row) => <span className="font-mono text-sm">{row.publicId}</span>
    },
    {
      header: 'نوع العملية',
      accessorKey: 'operation',
      cell: (row) => row.requestType
    },
    {
      header: 'الوحدة (Module)',
      accessorKey: 'module',
    },
    {
      header: 'تاريخ الطلب',
      accessorKey: 'createdAt',
      cell: (row) => row.createdAt ? format(new Date(row.createdAt), 'PPpp', { locale: ar }) : 'غير محدد'
    },
    {
      header: 'الحالة',
      accessorKey: 'status',
      cell: (row) => {
        const status = statusMap[row.status] || { label: row.status, variant: 'default' };
        return <Badge variant={status.variant}>{status.label}</Badge>;
      }
    },
    {
      id: 'actions',
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedRequest(row)}
          >
            <Eye className="size-4 ml-2" />
            عرض التفاصيل
          </Button>
        </div>
      )
    }
  ];

  const sortedRequests = [...requests].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return (
    <AppLayout title="طلباتي">
      <div className="space-y-4">
        <DataTable
          columns={columns}
          data={sortedRequests}
          isLoading={isLoading}
          searchPlaceholder="البحث في الطلبات..."
          searchColumn="publicId"
        />

        {/* Details Dialog */}
        <Dialog
          open={!!selectedRequest}
          onOpenChange={(open) => !open && setSelectedRequest(null)}
          title="تفاصيل الطلب"
          className="max-w-2xl"
        >
          {selectedRequest && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">رقم الطلب</h4>
                  <p className="font-mono">{selectedRequest.publicId}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">نوع العملية</h4>
                  <p>{selectedRequest.requestType}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">تاريخ الطلب</h4>
                  <p>{selectedRequest.createdAt ? format(new Date(selectedRequest.createdAt), 'PPpp', { locale: ar }) : 'غير محدد'}</p>
                </div>
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">الحالة</h4>
                  <Badge variant={statusMap[selectedRequest.status]?.variant || 'default'}>
                    {statusMap[selectedRequest.status]?.label || selectedRequest.status}
                  </Badge>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">البيانات المرسلة (Payload)</h4>
                <pre className="bg-muted p-4 rounded-md overflow-x-auto text-sm text-left dir-ltr">
                  {JSON.stringify(selectedRequest.payload, null, 2)}
                </pre>
              </div>

              <div className="bg-muted/50 p-4 rounded-md">
                <p className="text-sm font-medium">
                  {statusMessages[selectedRequest.status] || ''}
                </p>
              </div>

              {selectedRequest.rejectionReason && (
                <div>
                  <h4 className="text-sm font-medium text-destructive mb-1">سبب الرفض</h4>
                  <p className="text-sm text-destructive">{selectedRequest.rejectionReason}</p>
                </div>
              )}

              {selectedRequest.status === 'PENDING' && selectedRequest.requestedBy?._id === user?._id && (
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    variant="destructive"
                    onClick={() => handleCancel(selectedRequest.publicId)}
                    disabled={cancelMutation.isPending}
                  >
                    <X className="size-4 ml-2" />
                    إلغاء الطلب
                  </Button>
                </div>
              )}
            </div>
          )}
        </Dialog>
      </div>
    </AppLayout>
  );
}
