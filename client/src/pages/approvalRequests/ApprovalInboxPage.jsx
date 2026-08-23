import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../../components/layout/AppLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { toast } from 'sonner';
import { Check, X, Eye } from 'lucide-react';
import { getApprovalRequests, approveRequest, rejectRequest } from '../../lib/api/approvalRequests';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

const statusMap = {
  PENDING: { label: 'قيد الانتظار', variant: 'warning' },
  EXECUTED: { label: 'تم التنفيذ', variant: 'success' },
  REJECTED: { label: 'مرفوض', variant: 'destructive' },
  CANCELLED: { label: 'ملغي', variant: 'secondary' },
  FAILED: { label: 'فشل التنفيذ', variant: 'destructive' },
};

export function ApprovalInboxPage() {
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['approval-requests'],
    queryFn: () => getApprovalRequests(),
  });

  const approveMutation = useMutation({
    mutationFn: (publicId) => approveRequest(publicId),
    onSuccess: () => {
      toast.success('تمت الموافقة على الطلب بنجاح');
      queryClient.invalidateQueries(['approval-requests']);
      setSelectedRequest(null);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'حدث خطأ أثناء الموافقة');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ publicId, reason }) => rejectRequest({ publicId, reason }),
    onSuccess: () => {
      toast.success('تم رفض الطلب');
      queryClient.invalidateQueries(['approval-requests']);
      setIsRejectDialogOpen(false);
      setSelectedRequest(null);
      setRejectReason('');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'حدث خطأ أثناء الرفض');
    },
  });

  const handleApprove = (publicId) => {
    approveMutation.mutate(publicId);
  };

  const handleReject = () => {
    if (!rejectReason.trim()) {
      toast.error('الرجاء إدخال سبب الرفض');
      return;
    }
    rejectMutation.mutate({ publicId: selectedRequest.publicId, reason: rejectReason });
  };

  const columns = [
    {
      header: 'رقم الطلب',
      accessorKey: 'publicId',
      cell: (row) => <span className="font-mono text-sm">{row.publicId}</span>
    },
    {
      header: 'مقدم الطلب',
      accessorKey: 'requestedBy',
      cell: (row) => row.requestedBy?.name || 'غير معروف'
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

  // Sort: PENDING first, then by date descending
  const sortedRequests = [...requests].sort((a, b) => {
    if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
    if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  return (
    <AppLayout title="طلبات الموافقة">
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
          open={!!selectedRequest && !isRejectDialogOpen}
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
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">مقدم الطلب</h4>
                  <p>{selectedRequest.requestedBy?.name}</p>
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
              
              {selectedRequest.rejectionReason && (
                <div>
                  <h4 className="text-sm font-medium text-destructive mb-1">سبب الرفض</h4>
                  <p className="text-sm text-destructive">{selectedRequest.rejectionReason}</p>
                </div>
              )}

              {selectedRequest.status === 'PENDING' && (
                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button
                    variant="outline"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => setIsRejectDialogOpen(true)}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    <X className="size-4 ml-2" />
                    رفض
                  </Button>
                  <Button
                    onClick={() => handleApprove(selectedRequest.publicId)}
                    disabled={approveMutation.isPending || rejectMutation.isPending}
                  >
                    <Check className="size-4 ml-2" />
                    موافقة
                  </Button>
                </div>
              )}
            </div>
          )}
        </Dialog>

        {/* Reject Reason Dialog */}
        <Dialog
          open={isRejectDialogOpen}
          onOpenChange={setIsRejectDialogOpen}
          title="سبب الرفض"
        >
          <div className="space-y-4">
            <FormField label="السبب">
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="أدخل سبب الرفض..."
                autoFocus
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setIsRejectDialogOpen(false);
                  setRejectReason('');
                }}
              >
                إلغاء
              </Button>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={!rejectReason.trim() || rejectMutation.isPending}
              >
                تأكيد الرفض
              </Button>
            </div>
          </div>
        </Dialog>
      </div>
    </AppLayout>
  );
}
