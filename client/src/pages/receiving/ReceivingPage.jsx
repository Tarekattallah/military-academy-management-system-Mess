import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { ar } from 'date-fns/locale';
import { 
  PackagePlus, 
  Plus, 
  Eye
} from 'lucide-react';

import { useAuth } from '../../contexts/AuthContext';
import { getReceivings, createReceiving } from '../../lib/api/receiving';
import { AppLayout } from '../../components/layout/AppLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { ReceivingForm } from './components/ReceivingForm';
import { showApprovalToast } from '../../lib/api';

const STATUS_VARIANTS = {
  draft: 'secondary',
  completed: 'success',
  cancelled: 'destructive'
};

export function ReceivingPage() {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [openCreate, setOpenCreate] = useState(false);

  const canCreate = hasPermission('receiving:create');

  const { data: receivings = [], isLoading } = useQuery({
    queryKey: ['receivings'],
    queryFn: async () => {
      return getReceivings();
    }
  });

  const createMutation = useMutation({
    mutationFn: createReceiving,
    onSuccess: (res) => {
      queryClient.invalidateQueries(['receivings']);
      setOpenCreate(false);
      if (res?.isApprovalRequest) { showApprovalToast(); return; }
    }
  });

  const columns = [
    {
      header: t('receiving.fields.receivingNumber'),
      accessorKey: 'receivingNumber',
      cell: ({ row }) => (
        <span className="font-medium text-foreground">{row.original.receivingNumber}</span>
      )
    },
    {
      header: t('receiving.fields.purchaseOrder'),
      accessorKey: 'purchaseOrder',
      cell: ({ row }) => row.original.purchaseOrder?.orderNumber || '-'
    },
    {
      header: t('receiving.fields.supplier'),
      accessorKey: 'supplier',
      cell: ({ row }) => row.original.supplier?.name || '-'
    },
    {
      header: t('receiving.fields.warehouse'),
      accessorKey: 'warehouse',
      cell: ({ row }) => row.original.warehouse?.name || '-'
    },
    {
      header: t('receiving.fields.status'),
      accessorKey: 'status',
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANTS[row.original.status]}>
          {t(`receiving.status.${row.original.status}`)}
        </Badge>
      )
    },
    {
      header: t('receiving.fields.receivingDate'),
      accessorKey: 'receivingDate',
      cell: ({ row }) => row.original.receivingDate ? format(new Date(row.original.receivingDate), 'dd MMM yyyy', { locale: ar }) : '-'
    },
    {
      header: t('receiving.fields.items'),
      accessorKey: 'items',
      cell: ({ row }) => (
        <span className="font-medium">{row.original.items?.length || 0}</span>
      )
    },
    {
      header: '',
      id: 'actions',
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`/receiving/${row.original._id}`)}
            title={t('receiving.actions.viewDetails')}
          >
            <Eye className="size-4" />
          </Button>
        </div>
      )
    }
  ];

  return (
    <AppLayout title={t('receiving.title')}>
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <PackagePlus className="size-5 text-primary" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">{t('receiving.title')}</h1>
          </div>
          
          {canCreate && (
            <Button onClick={() => setOpenCreate(true)}>
              <Plus className="size-4 ml-2" />
              {t('receiving.create')}
            </Button>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
          <DataTable
            data={receivings}
            columns={columns}
            searchPlaceholder="البحث برقم الاستلام..."
            searchField="receivingNumber"
            isLoading={isLoading}
            emptyMessage={t('receiving.messages.empty')}
          />
        </div>
      </div>

      <Dialog
        open={openCreate}
        onOpenChange={setOpenCreate}
        title={t('receiving.create')}
      >
        <ReceivingForm
          onSubmit={(data) => createMutation.mutate(data)}
          isSubmitting={createMutation.isPending}
          onCancel={() => setOpenCreate(false)}
        />
      </Dialog>
    </AppLayout>
  );
}