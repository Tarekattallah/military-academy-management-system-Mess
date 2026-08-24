import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../../components/layout/AppLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { FormField } from '../../components/ui/FormField';
import { toast } from 'sonner';
import {
  Check,
  X,
  Eye,
  Clock,
  AlertTriangle,
  Search,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldCheck,
  User,
  Calendar,
  Layers
} from 'lucide-react';
import { getApprovalRequests, approveRequest, rejectRequest } from '../../lib/api/approvalRequests';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import {
  getOperationLabel,
  getModuleLabel,
  getRequestDescription,
  useApprovalLookups,
  STATUS_CONFIG,
  PayloadSummaryView,
  ApprovalTimeline,
} from '../../lib/approvalFormatters';

export function ApprovalInboxPage() {
  const queryClient = useQueryClient();
  const lookups = useApprovalLookups();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['approval-requests'],
    queryFn: () => getApprovalRequests(),
  });

  const approveMutation = useMutation({
    mutationFn: (publicId) => approveRequest(publicId),
    onSuccess: () => {
      toast.success('تمت الموافقة على الطلب وتنفيذ العملية بنجاح');
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setSelectedRequest(null);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'حدث خطأ أثناء الموافقة');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ publicId, reason }) => rejectRequest({ publicId, reason }),
    onSuccess: () => {
      toast.success('تم رفض الطلب بنجاح');
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['my-approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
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

  // Extract unique modules
  const uniqueModules = useMemo(() => {
    const mods = new Set();
    requests.forEach((r) => {
      if (r.module) mods.add(r.module);
    });
    return Array.from(mods);
  }, [requests]);

  // Filter and sort requests
  const filteredRequests = useMemo(() => {
    return requests
      .filter((r) => {
        // Status filter
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        // Module filter
        if (moduleFilter !== 'ALL' && r.module !== moduleFilter) return false;
        // Search filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const publicIdMatch = r.publicId?.toLowerCase().includes(q);
          const opMatch = getOperationLabel(r.requestType, r.module)?.toLowerCase().includes(q);
          const requesterMatch = (
            r.requestedBy?.displayName ||
            r.requestedBy?.username ||
            ''
          ).toLowerCase().includes(q);
          if (!publicIdMatch && !opMatch && !requesterMatch) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // PENDING first, then by date descending
        if (a.status === 'PENDING' && b.status !== 'PENDING') return -1;
        if (a.status !== 'PENDING' && b.status === 'PENDING') return 1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
  }, [requests, statusFilter, moduleFilter, searchQuery]);

  // Calculate counters
  const counters = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const executed = requests.filter((r) => r.status === 'EXECUTED').length;
    const rejected = requests.filter((r) => r.status === 'REJECTED').length;
    const failed = requests.filter((r) => r.status === 'FAILED').length;
    return { total, pending, executed, rejected, failed };
  }, [requests]);

  return (
    <AppLayout title="صندوق طلبات الموافقة">
      <div className="space-y-6">
        {/* Top Header Banner & Stats */}
        <div className="bg-card p-5 rounded-2xl border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <ShieldCheck className="size-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">صندوق موافقات العمليات (Approval Inbox)</h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  مراجعة واعتماد العمليات الحساسة والمحمية المقدمة من مسؤولي ومستخدمي النظام
                </p>
              </div>
            </div>
            {counters.pending > 0 && (
              <div className="flex items-center gap-2.5 bg-amber-500/10 text-amber-600 px-4 py-2 rounded-xl border border-amber-500/20 text-sm font-semibold">
                <Clock className="size-4 animate-pulse" />
                <span>{counters.pending} طلبات بانتظار اتخاذ قرار</span>
              </div>
            )}
          </div>

          {/* Quick Counter Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'ALL'
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'bg-muted/40 hover:bg-muted/70 border-border text-foreground'
              }`}
            >
              <div className="text-xs font-medium opacity-80">إجمالي الطلبات</div>
              <div className="text-xl font-bold mt-1">{counters.total}</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('PENDING')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'PENDING'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                  : 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-700 dark:text-amber-400'
              }`}
            >
              <div className="text-xs font-medium flex items-center gap-1">
                <Clock className="size-3.5" />
                <span>قيد الانتظار</span>
              </div>
              <div className="text-xl font-bold mt-1">{counters.pending}</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('EXECUTED')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'EXECUTED'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              }`}
            >
              <div className="text-xs font-medium flex items-center gap-1">
                <CheckCircle2 className="size-3.5" />
                <span>تم التنفيذ</span>
              </div>
              <div className="text-xl font-bold mt-1">{counters.executed}</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('REJECTED')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'REJECTED'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-700 dark:text-rose-400'
              }`}
            >
              <div className="text-xs font-medium flex items-center gap-1">
                <AlertCircle className="size-3.5" />
                <span>مرفوضة</span>
              </div>
              <div className="text-xl font-bold mt-1">{counters.rejected}</div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('FAILED')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'FAILED'
                  ? 'bg-rose-700 text-white border-rose-700 shadow-sm'
                  : 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/30 text-rose-700 dark:text-rose-400'
              }`}
            >
              <div className="text-xs font-medium flex items-center gap-1">
                <XCircle className="size-3.5" />
                <span>فشل التنفيذ</span>
              </div>
              <div className="text-xl font-bold mt-1">{counters.failed}</div>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
          <div className="relative w-full sm:w-80">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث برقم الطلب، اسم العملية، مقدم الطلب..."
              className="pr-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs text-muted-foreground whitespace-nowrap">تصفية بالوحدة:</span>
            <select
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              aria-label="تصفية حسب الوحدة"
              className="w-full sm:w-48 text-xs bg-background border border-border rounded-lg px-3 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="ALL">جميع الوحدات</option>
              {uniqueModules.map((m) => (
                <option key={m} value={m}>
                  {getModuleLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Requests Table / Cards */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground text-sm">جاري تحميل طلبات الموافقة...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-xl border border-border text-muted-foreground text-sm">
            لا توجد طلبات موافقة مطابقة لمعايير البحث أو التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="py-3 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3 px-4 font-semibold">العملية والوصف</th>
                  <th className="py-3 px-4 font-semibold">الوحدة</th>
                  <th className="py-3 px-4 font-semibold">مقدم الطلب</th>
                  <th className="py-3 px-4 font-semibold">تاريخ التقديم</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRequests.map((req) => {
                  const statusConf = STATUS_CONFIG[req.status] || { label: req.status, variant: 'default' };
                  const desc = getRequestDescription(req, lookups);
                  const requesterName = req.requestedBy?.displayName || req.requestedBy?.username || 'مستخدم';

                  return (
                    <tr key={req.publicId} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-primary text-xs">
                        {req.publicId}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <span className="font-semibold text-foreground block text-sm">
                          {getOperationLabel(req.requestType, req.module)}
                        </span>
                        <span className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {desc}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="text-xs">
                          {getModuleLabel(req.module)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">
                        <div className="flex items-center gap-1.5">
                          <User className="size-3.5 text-muted-foreground" />
                          <span>{requesterName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                        {req.createdAt ? format(new Date(req.createdAt), 'PPpp', { locale: ar }) : '-'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <Badge variant={statusConf.variant}>{statusConf.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedRequest(req)}
                          >
                            <Eye className="size-4 ml-1.5" />
                            مراجعة الطلب
                          </Button>
                          {req.status === 'PENDING' && (
                            <>
                              <Button
                                variant="default"
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                onClick={() => handleApprove(req.publicId)}
                                disabled={approveMutation.isPending}
                              >
                                <Check className="size-4 ml-1" />
                                موافقة
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => {
                                  setSelectedRequest(req);
                                  setIsRejectDialogOpen(true);
                                }}
                                disabled={rejectMutation.isPending}
                              >
                                <X className="size-4 ml-1" />
                                رفض
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Detailed Review Dialog */}
        <Dialog
          open={!!selectedRequest && !isRejectDialogOpen}
          onOpenChange={(open) => !open && setSelectedRequest(null)}
          title="تفاصيل ومراجعة طلب الموافقة"
          className="max-w-3xl"
        >
          {selectedRequest && (
            <div className="space-y-6">
              {/* Section 1: Request Identity & Metadata Header */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">رقم الطلب الرسمي:</span>
                    <span className="font-mono font-bold text-primary text-base">
                      {selectedRequest.publicId}
                    </span>
                  </div>
                  <Badge variant={STATUS_CONFIG[selectedRequest.status]?.variant || 'default'}>
                    {STATUS_CONFIG[selectedRequest.status]?.label || selectedRequest.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-xs text-muted-foreground block mb-0.5">نوع العملية:</span>
                    <span className="font-bold text-foreground">
                      {getOperationLabel(selectedRequest.requestType, selectedRequest.module)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-0.5">الوحدة (Module):</span>
                    <Badge variant="outline">{getModuleLabel(selectedRequest.module)}</Badge>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-0.5">مقدم الطلب:</span>
                    <span className="font-semibold text-foreground">
                      {selectedRequest.requestedBy?.displayName || selectedRequest.requestedBy?.username || 'مستخدم'}
                    </span>
                  </div>
                </div>

                {/* Dynamic Business Description */}
                <div className="p-3 bg-muted/40 rounded-lg text-sm text-foreground leading-relaxed border border-border/60">
                  <span className="font-semibold ml-1">الوصف العام للعملية:</span>
                  {getRequestDescription(selectedRequest, lookups)}
                </div>
              </div>

              {/* Section 2: Important Dates & Review Record */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Dates Card */}
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground border-b border-border pb-1.5">
                    <Calendar className="size-3.5" />
                    <span>التواريخ وسجل المواعيد</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">تاريخ التقديم:</span>
                      <span className="font-medium text-foreground">
                        {selectedRequest.createdAt ? format(new Date(selectedRequest.createdAt), 'PPpp', { locale: ar }) : '-'}
                      </span>
                    </div>
                    {selectedRequest.reviewedAt && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">تاريخ المراجعة:</span>
                        <span className="font-medium text-foreground">
                          {format(new Date(selectedRequest.reviewedAt), 'PPpp', { locale: ar })}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">آخر تحديث:</span>
                      <span className="font-medium text-foreground">
                        {selectedRequest.updatedAt ? format(new Date(selectedRequest.updatedAt), 'PPpp', { locale: ar }) : '-'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reviewer / Decision Record */}
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground border-b border-border pb-1.5">
                    <ShieldCheck className="size-3.5" />
                    <span>سجل المراجعة والقرار</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المراجع:</span>
                      <span className="font-medium text-foreground">
                        {selectedRequest.reviewedBy?.displayName || selectedRequest.reviewedBy?.username || (selectedRequest.status === 'PENDING' ? 'قيد انتظار المراجعة' : 'النظام')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">القرار:</span>
                      <span className="font-semibold text-foreground">
                        {selectedRequest.status === 'PENDING'
                          ? 'بانتظار اتخاذ القرار'
                          : selectedRequest.status === 'EXECUTED'
                          ? 'تمت الموافقة والتنفيذ'
                          : selectedRequest.status === 'REJECTED'
                          ? 'تم الرفض'
                          : selectedRequest.status === 'CANCELLED'
                          ? 'تم الإلغاء'
                          : 'فشل التنفيذ'}
                      </span>
                    </div>
                    {selectedRequest.rejectionReason && (
                      <div className="pt-1 text-rose-600 font-medium">
                        سبب الرفض: {selectedRequest.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 3: Dynamic Business Details (Items, Quantities, Batches) */}
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  <span>تفاصيل العملية والبيانات المرسلة</span>
                </h3>
                <PayloadSummaryView
                  payload={selectedRequest.payload}
                  requestType={selectedRequest.requestType}
                />
              </div>

              {/* Section 4: Full Lifecycle Timeline */}
              <ApprovalTimeline request={selectedRequest} />

              {/* Section 5: Decision Actions if PENDING */}
              {selectedRequest.status === 'PENDING' && (
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedRequest(null)}
                  >
                    إغلاق
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setIsRejectDialogOpen(true)}
                  >
                    <X className="size-4 ml-1.5" />
                    رفض الطلب
                  </Button>
                  <Button
                    variant="default"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => handleApprove(selectedRequest.publicId)}
                    disabled={approveMutation.isPending}
                  >
                    <Check className="size-4 ml-1.5" />
                    موافقة وتنفيذ العملية
                  </Button>
                </div>
              )}
            </div>
          )}
        </Dialog>

        {/* Rejection Prompt Dialog */}
        <Dialog
          open={isRejectDialogOpen}
          onOpenChange={(open) => {
            if (!open) {
              setIsRejectDialogOpen(false);
              setRejectReason('');
            }
          }}
          title="تأكيد رفض طلب الموافقة"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3.5 bg-rose-500/10 text-rose-700 rounded-xl border border-rose-500/20 text-sm">
              <AlertTriangle className="size-5 shrink-0" />
              <span>
                هل أنت متأكد من رغبتك في رفض هذا الطلب؟ يرجى توضيح سبب الرفض ليظهر لمقدم الطلب.
              </span>
            </div>

            <FormField label="سبب الرفض *" required>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="أدخل سبب الرفض هنا..."
                rows={4}
                className="w-full rounded-md border border-input bg-background p-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </FormField>

            <div className="flex justify-end gap-3 pt-2">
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
                disabled={rejectMutation.isPending || !rejectReason.trim()}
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
