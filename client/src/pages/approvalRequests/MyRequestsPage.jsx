import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AppLayout } from '../../components/layout/AppLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { toast } from 'sonner';
import {
  X,
  Eye,
  Clock,
  Send,
  Search,
  CheckCircle2,
  AlertCircle,
  Slash,
  Calendar,
  Layers,
  ShieldCheck
} from 'lucide-react';
import { getApprovalRequests, cancelRequest } from '../../lib/api/approvalRequests';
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

export function MyRequestsPage() {
  const queryClient = useQueryClient();
  const lookups = useApprovalLookups();
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // The backend controller automatically filters by user ID for non-super admins
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['my-approval-requests'],
    queryFn: () => getApprovalRequests(),
  });

  const cancelMutation = useMutation({
    mutationFn: (publicId) => cancelRequest(publicId),
    onSuccess: () => {
      toast.success('تم إلغاء الطلب بنجاح');
      queryClient.invalidateQueries({ queryKey: ['my-approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setSelectedRequest(null);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'حدث خطأ أثناء الإلغاء');
    },
  });

  const handleCancel = (publicId) => {
    if (confirm('هل أنت متأكد من رغبتك في إلغاء هذا الطلب المعلق؟')) {
      cancelMutation.mutate(publicId);
    }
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
          if (!publicIdMatch && !opMatch) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [requests, statusFilter, moduleFilter, searchQuery]);

  // Calculate counters
  const counters = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const executed = requests.filter((r) => r.status === 'EXECUTED').length;
    const rejected = requests.filter((r) => r.status === 'REJECTED').length;
    const cancelled = requests.filter((r) => r.status === 'CANCELLED').length;
    const failed = requests.filter((r) => r.status === 'FAILED').length;
    return { total, pending, executed, rejected, cancelled, failed };
  }, [requests]);

  return (
    <AppLayout title="طلباتي للموافقة">
      <div className="space-y-6">
        {/* Top Header Banner & Stats */}
        <div className="bg-card p-5 rounded-2xl border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Send className="size-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">سجل طلباتي (My Requests)</h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  متابعة حالة ونتائج جميع العمليات المحمية التي قمت بتقديمها للإدارة للاعتماد
                </p>
              </div>
            </div>
            {counters.pending > 0 && (
              <div className="flex items-center gap-2 bg-amber-500/10 text-amber-600 px-4 py-2 rounded-xl border border-amber-500/20 text-sm font-semibold">
                <Clock className="size-4 animate-pulse" />
                <span>لديك {counters.pending} طلب بانتظار موافقة المسؤول</span>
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
              <div className="text-xs font-medium opacity-80">إجمالي طلباتي</div>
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
              onClick={() => setStatusFilter('CANCELLED')}
              className={`p-3 rounded-xl border text-right transition-all ${
                statusFilter === 'CANCELLED'
                  ? 'bg-slate-600 text-white border-slate-600 shadow-sm'
                  : 'bg-slate-500/10 hover:bg-slate-500/20 border-slate-500/30 text-slate-700 dark:text-slate-400'
              }`}
            >
              <div className="text-xs font-medium flex items-center gap-1">
                <Slash className="size-3.5" />
                <span>ملغاة</span>
              </div>
              <div className="text-xl font-bold mt-1">{counters.cancelled}</div>
            </button>
          </div>
        </div>

        {/* Search and Module Filter Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
          <div className="relative w-full sm:w-80">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث برقم الطلب أو اسم العملية..."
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

        {/* Requests Table */}
        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground text-sm">جاري تحميل سجل طلباتك...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-xl border border-border text-muted-foreground text-sm">
            لا توجد طلبات مطابقة للبحث أو التصفية المختارة.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                  <th className="py-3 px-4 font-semibold">رقم الطلب</th>
                  <th className="py-3 px-4 font-semibold">العملية والوصف</th>
                  <th className="py-3 px-4 font-semibold">الوحدة</th>
                  <th className="py-3 px-4 font-semibold">تاريخ التقديم</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRequests.map((req) => {
                  const statusConf = STATUS_CONFIG[req.status] || { label: req.status, variant: 'default' };
                  const desc = getRequestDescription(req, lookups);

                  return (
                    <tr key={req.publicId} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-primary text-xs">
                        {req.publicId}
                      </td>
                      <td className="py-3 px-4 max-w-sm">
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
                            عرض التفاصيل
                          </Button>
                          {req.status === 'PENDING' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:bg-destructive/10"
                              onClick={() => handleCancel(req.publicId)}
                              disabled={cancelMutation.isPending}
                            >
                              <X className="size-4 ml-1" />
                              إلغاء
                            </Button>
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

        {/* Detailed Info Dialog */}
        <Dialog
          open={!!selectedRequest}
          onOpenChange={(open) => !open && setSelectedRequest(null)}
          title="تفاصيل الطلب ومسار الاعتماد"
          className="max-w-3xl"
        >
          {selectedRequest && (
            <div className="space-y-6">
              {/* Section 1: Request Identity & Metadata */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">رقم الطلب:</span>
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
                      {selectedRequest.requestedBy?.displayName || selectedRequest.requestedBy?.username || 'أنت'}
                    </span>
                  </div>
                </div>

                {/* Dynamic Description */}
                <div className="p-3 bg-muted/40 rounded-lg text-sm text-foreground leading-relaxed border border-border/60">
                  <span className="font-semibold ml-1">ملخص العملية المطلوب تنفيذها:</span>
                  {getRequestDescription(selectedRequest, lookups)}
                </div>
              </div>

              {/* Section 2: Status Message Box & Alerts */}
              <div className="rounded-xl border border-border bg-card p-3.5">
                <p className="text-sm font-medium text-foreground">
                  {STATUS_CONFIG[selectedRequest.status]?.message || ''}
                </p>
                {selectedRequest.rejectionReason && (
                  <div className="mt-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 text-sm">
                    <span className="font-bold block mb-0.5">سبب رفض الطلب من الإدارة:</span>
                    {selectedRequest.rejectionReason}
                  </div>
                )}
                {selectedRequest.status === 'FAILED' && selectedRequest.executionResult && (
                  <div className="mt-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-700 text-sm">
                    <span className="font-bold block mb-0.5">تفاصيل سبب الفشل:</span>
                    {typeof selectedRequest.executionResult === 'string'
                      ? selectedRequest.executionResult
                      : JSON.stringify(selectedRequest.executionResult)}
                  </div>
                )}
              </div>

              {/* Section 3: Important Dates & Review Record */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground border-b border-border pb-1.5">
                    <Calendar className="size-3.5" />
                    <span>سجل المواعيد</span>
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

                <div className="rounded-xl border border-border bg-card p-3.5 space-y-2 text-sm">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground border-b border-border pb-1.5">
                    <ShieldCheck className="size-3.5" />
                    <span>سجل الاعتماد والمراجعة</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">المراجع المسؤول:</span>
                      <span className="font-medium text-foreground">
                        {selectedRequest.reviewedBy?.displayName || selectedRequest.reviewedBy?.username || (selectedRequest.status === 'PENDING' ? 'قيد انتظار المراجعة' : 'الإدارة')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">قرار المراجعة:</span>
                      <span className="font-semibold text-foreground">
                        {selectedRequest.status === 'PENDING'
                          ? 'بانتظار المراجعة'
                          : selectedRequest.status === 'EXECUTED'
                          ? 'تمت الموافقة والتنفيذ'
                          : selectedRequest.status === 'REJECTED'
                          ? 'تم الرفض'
                          : selectedRequest.status === 'CANCELLED'
                          ? 'تم الإلغاء'
                          : 'فشل التنفيذ'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 4: Dynamic Business Details */}
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2 flex items-center gap-2">
                  <Layers className="size-4 text-primary" />
                  <span>البيانات والمحتوى المرسل مع الطلب</span>
                </h3>
                <PayloadSummaryView
                  payload={selectedRequest.payload}
                  requestType={selectedRequest.requestType}
                />
              </div>

              {/* Section 5: Complete Lifecycle Timeline */}
              <ApprovalTimeline request={selectedRequest} />

              {/* Section 6: Actions (Cancel if PENDING) */}
              {selectedRequest.status === 'PENDING' && (
                <div className="flex items-center justify-between pt-4 border-t border-border">
                  <span className="text-xs text-muted-foreground">
                    يمكنك إلغاء هذا الطلب طالما أنه لا يزال قيد الانتظار ولم يتم اعتماده بعد.
                  </span>
                  <Button
                    variant="destructive"
                    onClick={() => handleCancel(selectedRequest.publicId)}
                    disabled={cancelMutation.isPending}
                  >
                    <X className="size-4 ml-1.5" />
                    إلغاء الطلب الآن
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
