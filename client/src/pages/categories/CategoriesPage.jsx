import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { Dialog } from '../../components/ui/Dialog';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { AppLayout } from '../../components/layout/AppLayout';
import { Plus, Pencil, Trash2, Download } from 'lucide-react';
import { exportToCSV } from '../../lib/csvExport';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory } from
'../../lib/api/entities';

import { Label } from '../../components/ui/Input';
import { LogoLoader } from '../../components/ui/LogoLoader';
import { showApprovalToast } from '../../lib/api';

const categorySchema = z.object({
  name: z.string().trim().min(1, 'الاسم مطلوب').max(100),
  description: z.string().trim().max(500).optional().default(''),
  isActive: z.boolean().default(true)
});



const emptyForm = {
  name: '',
  description: '',
  isActive: true
};

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const { user, hasPermission } = useAuth();
  const isSuperAdmin = user?.roles?.some(r => r.key === 'super_admin' || r.name === 'Super Administrator');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const canCreate = hasPermission('categories:create');
  const canUpdate = hasPermission('categories:update');
  const canDelete = hasPermission('categories:delete');

  const { data: categories = [], isLoading, error } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories
  });

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setOpen(false);
      if (res?.isApprovalRequest) { showApprovalToast(); return; }
      else toast.success('تم إنشاء التصنيف بنجاح');
    },
    onError: (err) => toast.error(err.message || 'فشل إنشاء التصنيف')
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateCategory(id, data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setOpen(false);
      setEditing(null);
      if (res?.isApprovalRequest) { showApprovalToast(); return; }
      else toast.success('تم تحديث التصنيف بنجاح');
    },
    onError: (err) => toast.error(err.message || 'فشل تحديث التصنيف')
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setDeleteTarget(null);
      if (res?.isApprovalRequest) { showApprovalToast(); return; }
      else toast.success('تم حذف التصنيف بنجاح');
    },
    onError: (err) => toast.error(err.message || 'فشل حذف التصنيف')
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: emptyForm
  });

  function handleOpenCreate() {
    setEditing(null);
    reset(emptyForm);
    setOpen(true);
  }

  function handleOpenEdit(category) {
    setEditing(category);
    reset({
      name: category.name,
      description: category.description || '',
      isActive: category.isActive
    });
    setOpen(true);
  }

  function onSubmit(values) {
    if (editing) {
      updateMutation.mutate({ id: editing._id, data: values });
    } else {
      createMutation.mutate(values);
    }
  }

  const columns = [
  {
    accessorKey: 'name',
    header: 'التصنيف',
    cell: ({ row }) =>
    <span className="font-medium text-foreground">{row.original.name}</span>

  },
  {
    accessorKey: 'description',
    header: 'الوصف',
    cell: ({ row }) => row.original.description || '—'
  },
  {
    accessorKey: 'isActive',
    header: 'الحالة',
    cell: ({ row }) =>
    <Badge variant={row.original.isActive ? 'success' : 'secondary'}>
          {row.original.isActive ? 'نشط' : 'غير نشط'}
        </Badge>

  },
  {
    id: 'actions',
    header: 'إجراءات',
    cell: ({ row }) => (canUpdate || canDelete) ? (
      <div className="flex items-center gap-1">
        {canUpdate && (
          <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(row.original)} title="تعديل">
            <Pencil className="size-4" />
          </Button>
        )}
        {canDelete && (
          <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(row.original)} title="حذف">
            <Trash2 className="size-4 text-destructive" />
          </Button>
        )}
      </div>
    ) : null

  }];


  return (
    <AppLayout title="التصنيفات">
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <CardTitle>قائمة التصنيفات</CardTitle>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 sm:flex-initial justify-center"
              onClick={() =>
              exportToCSV(
                categories,
                [
                { header: 'الاسم', accessor: (r) => r.name },
                { header: 'الوصف', accessor: (r) => r.description || '' },
                { header: 'الحالة', accessor: (r) => r.isActive ? 'نشط' : 'غير نشط' }],

                'categories'
              )
              }>
              
              <Download className="size-4" />
              تصدير
            </Button>
            {canCreate && (
              <Button onClick={handleOpenCreate} className="flex-1 sm:flex-initial justify-center">
                <Plus className="size-4" />
                إضافة تصنيف
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ?
          <div className="py-12"><LogoLoader /></div> :
          error ?
          <div className="text-center text-destructive py-8 font-medium">فشل تحميل البيانات: {error.message}</div> :
          categories.length === 0 ?
          <EmptyState
            title="لا توجد تصنيفات"
            description="قم بإضافة تصنيف جديد للبدء" /> :


          <DataTable columns={columns} data={categories} searchKey="name" searchPlaceholder="بحث عن تصنيف..." />
          }
        </CardContent>
      </Card>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'تعديل تصنيف' : 'إضافة تصنيف'}
        description={editing ? 'تعديل بيانات التصنيف' : 'إدخال بيانات التصنيف الجديد'}
        footer={
        <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
              إلغاء
            </Button>
            <Button form="category-form" type="submit" isLoading={isSubmitting}>
              {isSuperAdmin ? 'حفظ' : 'إرسال طلب'}
            </Button>
          </div>
        }>
        
        <form id="category-form" onSubmit={handleSubmit((values) => onSubmit(values))} className="space-y-4">
          <FormField label="الاسم" required error={errors.name?.message}>
            <Input {...register('name')} placeholder="اسم التصنيف" />
          </FormField>

          <FormField label="الوصف" error={errors.description?.message}>
            <Input {...register('description')} placeholder="وصف اختياري" />
          </FormField>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              {...register('isActive')}
              className="h-4 w-4 rounded border-input accent-primary" />
            
            <Label htmlFor="isActive" className="text-sm">نشط</Label>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="حذف التصنيف"
        description={`هل أنت متأكد من حذف "${deleteTarget?.name}"؟ لا يمكن التراجع عن هذا الإجراء.`}
        footer={
        <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleteMutation.isPending}>
              إلغاء
            </Button>
            <Button
            variant="destructive"
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
            isLoading={deleteMutation.isPending}>
            
              {isSuperAdmin ? 'حذف' : 'طلب حذف'}
            </Button>
          </div>
        } />
      
    </AppLayout>);

}