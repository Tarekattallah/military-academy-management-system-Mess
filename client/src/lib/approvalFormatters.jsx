import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  FileCode,
  CheckCircle2,
  AlertCircle,
  Clock,
  XCircle,
  Slash,
  Package,
  Layers,
  Building2,
  Truck,
  RotateCcw,
  Trash2,
  UtensilsCrossed,
  BookOpen,
  Calendar,
  ClipboardList,
  AlertTriangle,
  ArrowLeftRight
} from 'lucide-react';
import {
  getAllProducts,
  getWarehouses,
  getSuppliers,
  getCategories,
  getUnits,
} from './api/entities';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export const OPERATION_LABELS = {
  // Receiving
  RECEIVING_CREATE: 'إضافة استلام وتوريد مخزني',
  RECEIVING_CANCEL: 'إلغاء استلام مخزني',

  // Waste
  WASTE_CREATE: 'تسجيل هالك وتالف',
  WASTE_CANCEL: 'إلغاء هالك وتالف',

  // Transfer
  TRANSFER_CREATE: 'إنشاء تحويل مخزني',
  TRANSFER_CANCEL: 'إلغاء تحويل مخزني',

  // Returns
  RETURN_CREATE: 'إنشاء مرتجع مخزني',
  RETURN_CANCEL: 'إلغاء مرتجع مخزني',

  // Batches
  BATCH_CREATE: 'إضافة دفعة مخزنية',
  BATCH_UPDATE: 'تعديل دفعة مخزنية',
  BATCH_DELETE: 'حذف دفعة مخزنية',

  // Inventory Transactions
  INVENTORY_TRANSACTION_CREATE: 'تسجيل حركة مخزنية',

  // Products
  PRODUCT_CREATE: 'إضافة صنف / منتج جديد',
  PRODUCT_UPDATE: 'تعديل بيانات صنف',
  PRODUCT_DELETE: 'حذف صنف',

  // Categories
  CATEGORY_CREATE: 'إضافة تصنيف جديد',
  CATEGORY_UPDATE: 'تعديل تصنيف',
  CATEGORY_DELETE: 'حذف تصنيف',

  // Units
  UNIT_CREATE: 'إضافة وحدة قياس جديدة',
  UNIT_UPDATE: 'تعديل وحدة قياس',
  UNIT_DELETE: 'حذف وحدة قياس',

  // Suppliers
  SUPPLIER_CREATE: 'إضافة مورد جديد',
  SUPPLIER_UPDATE: 'تعديل بيانات مورد',
  SUPPLIER_DELETE: 'حذف مورد',

  // Warehouses
  WAREHOUSE_CREATE: 'إضافة مستودع جديد',
  WAREHOUSE_UPDATE: 'تعديل بيانات مستودع',
  WAREHOUSE_DELETE: 'حذف مستودع',

  // Meal Distributions
  MEAL_DISTRIBUTION_CREATE: 'تسجيل توزيع وجبات',
  MEAL_DISTRIBUTION_COMPLETE: 'اعتماد إنهاء توزيع الوجبات',
  MEAL_DISTRIBUTION_CANCEL: 'إلغاء توزيع وجبات',
  MEAL_DISTRIBUTION_STATUS: 'تحديث حالة توزيع الوجبات',

  // Reservations
  RESERVATION_CREATE: 'إنشاء حجز مخزني للوجبات',
  RESERVATION_RELEASE: 'فك حجز مخزني',
  RESERVATION_CONSUME: 'استهلاك حجز مخزني',
  RESERVATION_STATUS: 'تحديث حالة الحجز',

  // Menus
  MENU_CREATE: 'إنشاء قائمة وجبات جديدة',
  MENU_UPDATE: 'تعديل قائمة وجبات',
  MENU_STATUS: 'تحديث حالة قائمة الوجبات',

  // Recipes
  RECIPE_CREATE: 'إضافة وصفة غذائية جديدة',
  RECIPE_UPDATE: 'تعديل وصفة غذائية',
  RECIPE_STATUS: 'تحديث حالة الوصفة',

  // Daily Closing
  DAILY_CLOSING_RECONCILE: 'بدء تسوية الإغلاق اليومي',
};

export const MODULE_LABELS = {
  receiving: 'الاستلام والتوريد',
  waste: 'الهالك والتالف',
  wastes: 'الهالك والتالف',
  transfers: 'التحويلات المخزنية',
  transfer: 'التحويلات المخزنية',
  returns: 'المرتجعات',
  return: 'المرتجعات',
  batches: 'الدفعات',
  batch: 'الدفعات',
  'inventory-transactions': 'المخزون',
  products: 'المنتجات والأصناف',
  product: 'المنتجات والأصناف',
  categories: 'التصنيفات',
  category: 'التصنيفات',
  units: 'وحدات القياس',
  unit: 'وحدات القياس',
  suppliers: 'الموردين',
  supplier: 'الموردين',
  warehouses: 'المستودعات',
  warehouse: 'المستودعات',
  'meal-attendance': 'تحضير وتوزيع الوجبات',
  'meal-distributions': 'توزيع الوجبات',
  reservations: 'حجوزات المخزون',
  menus: 'قوائم الطعام',
  menu: 'قوائم الطعام',
  recipes: 'الوصفات الغذائية',
  recipe: 'الوصفات الغذائية',
  'daily-closing': 'الإغلاق اليومي',
  'stock-counts': 'جرد المخزون',
  'purchase-requests': 'طلبات الشراء',
  'purchase-orders': 'أوامر الشراء',
};

export const STATUS_CONFIG = {
  PENDING: {
    label: 'قيد انتظار الموافقة',
    variant: 'warning',
    icon: Clock,
    badgeBg: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    message: 'الطلب في انتظار موافقة المسؤول.',
  },
  EXECUTED: {
    label: 'تمت الموافقة والتنفيذ',
    variant: 'success',
    icon: CheckCircle2,
    badgeBg: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    message: 'تمت الموافقة على الطلب وتنفيذ العملية بنجاح.',
  },
  REJECTED: {
    label: 'مرفوض',
    variant: 'destructive',
    icon: AlertCircle,
    badgeBg: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
    message: 'تم رفض الطلب.',
  },
  CANCELLED: {
    label: 'ملغي',
    variant: 'secondary',
    icon: Slash,
    badgeBg: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
    message: 'تم إلغاء الطلب.',
  },
  FAILED: {
    label: 'فشل التنفيذ',
    variant: 'destructive',
    icon: XCircle,
    badgeBg: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
    message: 'تمت الموافقة على الطلب، ولكن فشل تنفيذ العملية.',
  },
};

export function getOperationLabel(requestType, module) {
  if (OPERATION_LABELS[requestType]) {
    return OPERATION_LABELS[requestType];
  }
  const clean = requestType ? requestType.replace(/_/g, ' ') : '';
  const modLabel = MODULE_LABELS[module] || module || '';
  return modLabel ? `${clean} (${modLabel})` : clean || 'عملية غير محددة';
}

export function getModuleLabel(module) {
  return MODULE_LABELS[module] || module || 'عام';
}

/**
 * Generates dynamic human-readable Arabic business description of the request
 */
export function getRequestDescription(request, lookups) {
  if (!request) return '';
  const body = request.payload?.body || (request.payload && !request.payload.body && !request.payload.params ? request.payload : {});
  const params = request.payload?.params || {};
  const items = Array.isArray(body?.items) ? body.items : [];
  const reqType = request.requestType;

  if (reqType === 'WASTE_CREATE') {
    const whName = lookups?.resolveWarehouse(body.warehouse) || 'المستودع';
    return items.length
      ? `طلب تسجيل هالك لعدد ${items.length} أصناف من ${whName}.`
      : `طلب تسجيل هالك في ${whName}.`;
  }
  if (reqType === 'WASTE_CANCEL') {
    return `طلب إلغاء سجل هالك سابق رقم (${params.id || 'المحدد'}).`;
  }
  if (reqType === 'RECEIVING_CREATE') {
    const supName = lookups?.resolveSupplier(body.supplier) || 'المورد';
    const whName = lookups?.resolveWarehouse(body.warehouse) || 'المستودع';
    return items.length
      ? `طلب استلام وتوريد لعدد ${items.length} أصناف من ${supName} إلى ${whName}.`
      : `طلب استلام وتوريد شحنة من ${supName}.`;
  }
  if (reqType === 'RECEIVING_CANCEL') {
    return `طلب إلغاء مستند استلام وتوريد سابق (${params.id || 'المحدد'}).`;
  }
  if (reqType === 'TRANSFER_CREATE') {
    const src = lookups?.resolveWarehouse(body.sourceWarehouse) || 'المستودع المصدر';
    const dst = lookups?.resolveWarehouse(body.destinationWarehouse) || 'المستودع الوجهة';
    return items.length
      ? `طلب تحويل ${items.length} أصناف من ${src} إلى ${dst}.`
      : `طلب تحويل مخزني من ${src} إلى ${dst}.`;
  }
  if (reqType === 'TRANSFER_CANCEL') {
    return `طلب إلغاء تحويل مخزني سابق (${params.id || 'المحدد'}).`;
  }
  if (reqType === 'RETURN_CREATE') {
    const supName = lookups?.resolveSupplier(body.supplier) || 'المورد';
    const whName = lookups?.resolveWarehouse(body.warehouse) || 'المستودع';
    return `طلب إنشاء مرتجع بضاعة إلى ${supName} من ${whName}.`;
  }
  if (reqType === 'RETURN_CANCEL') {
    return `طلب إلغاء مرتجع بضاعة سابق (${params.id || 'المحدد'}).`;
  }
  if (reqType === 'PRODUCT_CREATE') {
    return `طلب إضافة صنف جديد (${body.name || 'بدون اسم'}) برمز (${body.sku || 'تلقائي'}).`;
  }
  if (reqType === 'PRODUCT_UPDATE') {
    return `طلب تعديل بيانات الصنف (${body.name || params.id || 'المحدد'}).`;
  }
  if (reqType === 'PRODUCT_DELETE') {
    return `طلب حذف الصنف (${params.id || 'المحدد'}).`;
  }
  if (reqType === 'CATEGORY_CREATE') {
    return `طلب إضافة تصنيف أصناف جديد (${body.name || ''}).`;
  }
  if (reqType === 'CATEGORY_UPDATE') {
    return `طلب تعديل بيانات التصنيف (${body.name || params.id || ''}).`;
  }
  if (reqType === 'UNIT_CREATE') {
    return `طلب إضافة وحدة قياس جديدة (${body.name || ''} - ${body.abbreviation || ''}).`;
  }
  if (reqType === 'UNIT_UPDATE') {
    return `طلب تعديل وحدة القياس (${body.name || params.id || ''}).`;
  }
  if (reqType === 'SUPPLIER_CREATE') {
    return `طلب إضافة مورد جديد (${body.name || ''}) إلى دليل الموردين.`;
  }
  if (reqType === 'SUPPLIER_UPDATE') {
    return `طلب تعديل بيانات المورد (${body.name || params.id || ''}).`;
  }
  if (reqType === 'WAREHOUSE_CREATE') {
    return `طلب إنشاء مستودع جديد (${body.name || ''}).`;
  }
  if (reqType === 'WAREHOUSE_UPDATE') {
    return `طلب تعديل بيانات المستودع (${body.name || params.id || ''}).`;
  }
  if (reqType === 'RECIPE_CREATE') {
    return `طلب إضافة وصفة غذائية (${body.name || ''}) لعدد ${body.servings || 0} حصة.`;
  }
  if (reqType === 'RECIPE_UPDATE') {
    return `طلب تعديل بيانات الوصفة الغذائية (${body.name || params.id || ''}).`;
  }
  if (reqType === 'MENU_CREATE') {
    return `طلب إنشاء قائمة وجبات جديدة (${body.name || ''}) للفترة ${body.startDate || ''} إلى ${body.endDate || ''}.`;
  }
  if (reqType === 'MENU_UPDATE') {
    return `طلب تعديل قائمة الوجبات (${body.name || params.id || ''}).`;
  }
  if (reqType === 'MEAL_DISTRIBUTION_CREATE') {
    return `طلب تسجيل توزيع وجبات للجهة (${body.requestingUnit || ''}) لعدد ${body.actualBeneficiaries || 0} مستفيد.`;
  }
  if (reqType === 'MEAL_DISTRIBUTION_COMPLETE') {
    return `طلب اعتماد إنهاء توزيع وجبات (${params.id || body.distributionNumber || ''}).`;
  }
  if (reqType === 'MEAL_DISTRIBUTION_CANCEL') {
    return `طلب إلغاء توزيع الوجبات (${params.id || ''}).`;
  }
  if (reqType === 'RESERVATION_CREATE') {
    return `طلب حجز مخزون للوجبات في ${lookups?.resolveWarehouse(body.warehouse) || 'المستودع'}.`;
  }
  if (reqType === 'RESERVATION_RELEASE') {
    return `طلب فك حجز مخزني (${params.id || ''}).`;
  }
  if (reqType === 'RESERVATION_CONSUME') {
    return `طلب استهلاك حجز مخزني (${params.id || ''}).`;
  }
  if (reqType === 'DAILY_CLOSING_RECONCILE') {
    return `طلب بدء تسوية ومطابقة الإغلاق اليومي (${params.id || ''}).`;
  }

  return `طلب تنفيذ عملية (${getOperationLabel(request.requestType, request.module)}).`;
}

/**
 * Hook to provide cached lookup dictionaries for resolving IDs to Arabic names
 */
export function useApprovalLookups() {
  const { data: products = [] } = useQuery({
    queryKey: ['products', 'all'],
    queryFn: getAllProducts,
    staleTime: 5 * 60 * 1000,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehouses'],
    queryFn: getWarehouses,
    staleTime: 5 * 60 * 1000,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: getSuppliers,
    staleTime: 5 * 60 * 1000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const { data: units = [] } = useQuery({
    queryKey: ['units'],
    queryFn: getUnits,
    staleTime: 5 * 60 * 1000,
  });

  const productMap = {};
  products.forEach((p) => {
    productMap[p._id] = p;
  });

  const warehouseMap = {};
  warehouses.forEach((w) => {
    warehouseMap[w._id] = w;
  });

  const supplierMap = {};
  suppliers.forEach((s) => {
    supplierMap[s._id] = s;
  });

  const categoryMap = {};
  categories.forEach((c) => {
    categoryMap[c._id] = c;
  });

  const unitMap = {};
  units.forEach((u) => {
    unitMap[u._id] = u;
  });

  const resolveProduct = (id) => {
    if (!id) return '-';
    if (typeof id === 'object' && id.name) return id.name;
    const p = productMap[id];
    return p ? p.name : id;
  };

  const resolveWarehouse = (id) => {
    if (!id) return '-';
    if (typeof id === 'object' && id.name) return id.name;
    const w = warehouseMap[id];
    return w ? w.name : id;
  };

  const resolveSupplier = (id) => {
    if (!id) return '-';
    if (typeof id === 'object' && id.name) return id.name;
    const s = supplierMap[id];
    return s ? s.name : id;
  };

  const resolveCategory = (id) => {
    if (!id) return '-';
    if (typeof id === 'object' && id.name) return id.name;
    const c = categoryMap[id];
    return c ? c.name : id;
  };

  const resolveUnit = (id) => {
    if (!id) return '-';
    if (typeof id === 'object' && id.name) return id.name;
    const u = unitMap[id];
    return u ? `${u.name} (${u.abbreviation || ''})` : id;
  };

  return {
    resolveProduct,
    resolveWarehouse,
    resolveSupplier,
    resolveCategory,
    resolveUnit,
  };
}

/**
 * Complete Lifecycle Timeline Component
 */
export function ApprovalTimeline({ request }) {
  if (!request) return null;

  const steps = [];

  // Step 1: Created / Submitted
  const createdDate = request.requestedAt || request.createdAt;
  if (createdDate) {
    steps.push({
      title: 'تم تقديم الطلب',
      subtitle: `بواسطة ${request.requestedBy?.displayName || request.requestedBy?.username || 'مقدم الطلب'}`,
      date: createdDate,
      status: 'completed',
      color: 'text-primary',
      dotColor: 'bg-primary',
    });
  }

  // Step 2: Pending
  if (request.status === 'PENDING') {
    steps.push({
      title: 'قيد انتظار موافقة المسؤول',
      subtitle: 'الطلب بانتظار اتخاذ قرار الاعتماد والمراجعة',
      date: createdDate,
      status: 'current',
      color: 'text-amber-600',
      dotColor: 'bg-amber-500 animate-pulse',
    });
  }

  // Step 3: Decisions
  if (request.status === 'REJECTED') {
    steps.push({
      title: 'تمت مراجعة الطلب ورفضه',
      subtitle: `${request.reviewedBy?.displayName ? `بواسطة ${request.reviewedBy.displayName} — ` : ''}${request.rejectionReason ? `سبب الرفض: ${request.rejectionReason}` : 'تم الرفض بدون إبداء أسباب إضافية'}`,
      date: request.reviewedAt || request.updatedAt,
      status: 'rejected',
      color: 'text-destructive',
      dotColor: 'bg-destructive',
    });
  } else if (request.status === 'CANCELLED') {
    steps.push({
      title: 'تم إلغاء الطلب',
      subtitle: 'تم إلغاء الطلب من قبل مقدم الطلب قبل اعتماده',
      date: request.updatedAt,
      status: 'cancelled',
      color: 'text-slate-600',
      dotColor: 'bg-slate-400',
    });
  } else if (request.status === 'EXECUTED') {
    steps.push({
      title: 'تمت المراجعة والموافقة',
      subtitle: request.reviewedBy?.displayName ? `تمت الموافقة بواسطة ${request.reviewedBy.displayName}` : 'تمت الموافقة من قبل الإدارة',
      date: request.reviewedAt || request.updatedAt,
      status: 'completed',
      color: 'text-emerald-600',
      dotColor: 'bg-emerald-500',
    });
    steps.push({
      title: 'تم تنفيذ العملية بنجاح',
      subtitle: 'تم تطبيق التغييرات على قاعدة البيانات وسجلات النظام',
      date: request.reviewedAt || request.updatedAt,
      status: 'completed',
      color: 'text-emerald-600',
      dotColor: 'bg-emerald-500',
    });
  } else if (request.status === 'FAILED') {
    steps.push({
      title: 'تمت الموافقة',
      subtitle: request.reviewedBy?.displayName ? `بواسطة ${request.reviewedBy.displayName}` : 'تمت الموافقة من قبل الإدارة',
      date: request.reviewedAt || request.updatedAt,
      status: 'completed',
      color: 'text-emerald-600',
      dotColor: 'bg-emerald-500',
    });
    steps.push({
      title: 'فشل تنفيذ العملية',
      subtitle: request.executionResult ? `السبب: ${typeof request.executionResult === 'string' ? request.executionResult : JSON.stringify(request.executionResult)}` : 'حدث خطأ أثناء معالجة العملية',
      date: request.updatedAt,
      status: 'failed',
      color: 'text-destructive',
      dotColor: 'bg-destructive',
    });
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-4">
      <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
        <Clock className="size-4 text-primary" />
        <span>سجل المراحل الزمنية للطلب (Timeline)</span>
      </h4>
      <div className="relative border-r-2 border-border/80 mr-3 pr-5 space-y-5">
        {steps.map((step, idx) => (
          <div key={idx} className="relative">
            {/* Dot */}
            <div
              className={`absolute -right-[27px] top-1 size-3 rounded-full ${step.dotColor} ring-4 ring-background`}
            />
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-sm font-bold ${step.color}`}>{step.title}</span>
                {step.date && (
                  <span className="text-xs text-muted-foreground font-mono">
                    {format(new Date(step.date), 'PPpp', { locale: ar })}
                  </span>
                )}
              </div>
              {step.subtitle && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {step.subtitle}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Unified Component to Render Payload with Real Business Context
 */
export function PayloadSummaryView({ payload, requestType }) {
  const [showRaw, setShowRaw] = useState(false);
  const lookups = useApprovalLookups();

  const body = payload?.body || (payload && !payload.body && !payload.params ? payload : {});
  const params = payload?.params || {};

  const items = Array.isArray(body?.items) ? body.items : [];
  const ingredients = Array.isArray(body?.ingredients) ? body.ingredients : [];
  const reason = body?.reason || body?.notes || body?.description;

  // Format date helper
  const formatDateVal = (d) => {
    if (!d) return '-';
    try {
      return format(new Date(d), 'PPP', { locale: ar });
    } catch {
      return String(d);
    }
  };

  return (
    <div className="space-y-4">
      {/* ── 1. Specific Request Type Sections ── */}

      {/* WASTE_CREATE */}
      {requestType === 'WASTE_CREATE' && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Trash2 className="size-4" />
            <span>بيانات تسجيل الهالك والتالف</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">المستودع:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveWarehouse(body.warehouse)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ الهالك:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.wasteDate)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">نوع/تصنيف الهالك:</span>
              <span className="font-medium text-foreground">{body.wasteType || 'عادي'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">عدد الأصناف التالفة:</span>
              <span className="font-bold text-destructive">{items.length} أصناف</span>
            </div>
          </div>
        </div>
      )}

      {/* RECEIVING_CREATE */}
      {requestType === 'RECEIVING_CREATE' && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Truck className="size-4" />
            <span>بيانات الاستلام والتوريد المخزني</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">المورد:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveSupplier(body.supplier)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">مستودع الاستلام:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveWarehouse(body.warehouse)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ الاستلام:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.receivingDate)}</span>
            </div>
            {body.purchaseOrder && (
              <div>
                <span className="text-muted-foreground ml-2">أمر الشراء المرتبط:</span>
                <span className="font-mono text-xs text-foreground">{body.purchaseOrder}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TRANSFER_CREATE */}
      {requestType === 'TRANSFER_CREATE' && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <ArrowLeftRight className="size-4" />
            <span>بيانات التحويل المخزني</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">المستودع المصدر:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveWarehouse(body.sourceWarehouse)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">المستودع الوجهة:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveWarehouse(body.destinationWarehouse)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ التحويل:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.transferDate)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">عدد الأصناف المحولة:</span>
              <span className="font-bold text-primary">{items.length} أصناف</span>
            </div>
          </div>
        </div>
      )}

      {/* RETURN_CREATE */}
      {requestType === 'RETURN_CREATE' && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <RotateCcw className="size-4" />
            <span>بيانات المرتجع المخزني</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">المورد:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveSupplier(body.supplier)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">المستودع:</span>
              <span className="font-semibold text-foreground">
                {lookups.resolveWarehouse(body.warehouse)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ الارجاع:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.returnDate)}</span>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT_CREATE / PRODUCT_UPDATE */}
      {(requestType === 'PRODUCT_CREATE' || requestType === 'PRODUCT_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Package className="size-4" />
            <span>بيانات الصنف / المنتج</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم الصنف:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">رمز الصنف (SKU):</span>
              <span className="font-mono font-medium text-foreground">{body.sku || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">التصنيف:</span>
              <span className="font-medium text-foreground">{lookups.resolveCategory(body.category)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">وحدة القياس:</span>
              <span className="font-medium text-foreground">{lookups.resolveUnit(body.unit)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الحد الأدنى للمخزون:</span>
              <span className="font-medium text-foreground">{body.minStockLevel ?? '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">سعر الوحدة الافتراضي:</span>
              <span className="font-medium text-foreground">{body.unitPrice ? `${body.unitPrice} ر.س` : '-'}</span>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORY_CREATE / CATEGORY_UPDATE */}
      {(requestType === 'CATEGORY_CREATE' || requestType === 'CATEGORY_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Layers className="size-4" />
            <span>بيانات التصنيف</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم التصنيف:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الحالة:</span>
              <span className="font-medium text-foreground">{body.isActive === false ? 'غير نشط' : 'نشط'}</span>
            </div>
          </div>
        </div>
      )}

      {/* UNIT_CREATE / UNIT_UPDATE */}
      {(requestType === 'UNIT_CREATE' || requestType === 'UNIT_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Package className="size-4" />
            <span>بيانات وحدة القياس</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم الوحدة:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الاختصار:</span>
              <span className="font-mono font-medium text-foreground">{body.abbreviation || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">نوع الوحدة:</span>
              <span className="font-medium text-foreground">{body.category || 'عام'}</span>
            </div>
          </div>
        </div>
      )}

      {/* SUPPLIER_CREATE / SUPPLIER_UPDATE */}
      {(requestType === 'SUPPLIER_CREATE' || requestType === 'SUPPLIER_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Truck className="size-4" />
            <span>بيانات المورد</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم المورد:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">كود المورد:</span>
              <span className="font-mono font-medium text-foreground">{body.code || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الهاتف:</span>
              <span className="font-medium text-foreground">{body.phone || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">البريد الإلكتروني:</span>
              <span className="font-medium text-foreground">{body.email || '-'}</span>
            </div>
          </div>
        </div>
      )}

      {/* WAREHOUSE_CREATE / WAREHOUSE_UPDATE */}
      {(requestType === 'WAREHOUSE_CREATE' || requestType === 'WAREHOUSE_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Building2 className="size-4" />
            <span>بيانات المستودع</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم المستودع:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">كود المستودع:</span>
              <span className="font-mono font-medium text-foreground">{body.code || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الموقع:</span>
              <span className="font-medium text-foreground">{body.location || '-'}</span>
            </div>
          </div>
        </div>
      )}

      {/* RECIPE_CREATE / RECIPE_UPDATE */}
      {(requestType === 'RECIPE_CREATE' || requestType === 'RECIPE_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <UtensilsCrossed className="size-4" />
            <span>بيانات الوصفة الغذائية</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم الوصفة:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">نوع الوجبة:</span>
              <span className="font-medium text-foreground">{body.mealType || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">عدد الحصص المقدرة:</span>
              <span className="font-medium text-foreground">{body.servings || '-'}</span>
            </div>
          </div>
        </div>
      )}

      {/* MENU_CREATE / MENU_UPDATE */}
      {(requestType === 'MENU_CREATE' || requestType === 'MENU_UPDATE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <BookOpen className="size-4" />
            <span>بيانات قائمة الوجبات</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">اسم القائمة:</span>
              <span className="font-bold text-foreground">{body.name || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ البدء:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.startDate)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ الانتهاء:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.endDate)}</span>
            </div>
          </div>
        </div>
      )}

      {/* MEAL_DISTRIBUTION_CREATE / MEAL_DISTRIBUTION_COMPLETE */}
      {(requestType === 'MEAL_DISTRIBUTION_CREATE' || requestType === 'MEAL_DISTRIBUTION_COMPLETE') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <UtensilsCrossed className="size-4" />
            <span>بيانات توزيع الوجبات</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">رقم التوزيع:</span>
              <span className="font-mono font-bold text-foreground">{body.distributionNumber || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">الجهة المستفيدة:</span>
              <span className="font-semibold text-foreground">{body.requestingUnit || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">تاريخ التوزيع:</span>
              <span className="font-medium text-foreground">{formatDateVal(body.distributionDate)}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">عدد المستفيدين الفعلي:</span>
              <span className="font-bold text-primary">{body.actualBeneficiaries || body.plannedBeneficiaries || '-'}</span>
            </div>
          </div>
        </div>
      )}

      {/* RESERVATION_CREATE / RELEASE / CONSUME */}
      {(requestType === 'RESERVATION_CREATE' || requestType === 'RESERVATION_RELEASE' || requestType === 'RESERVATION_CONSUME') && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <Calendar className="size-4" />
            <span>بيانات حجز المخزون</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {params.id && (
              <div>
                <span className="text-muted-foreground ml-2">رقم الحجز:</span>
                <span className="font-mono text-foreground">{params.id}</span>
              </div>
            )}
            {body.warehouse && (
              <div>
                <span className="text-muted-foreground ml-2">المستودع:</span>
                <span className="font-semibold text-foreground">{lookups.resolveWarehouse(body.warehouse)}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DAILY_CLOSING_RECONCILE */}
      {requestType === 'DAILY_CLOSING_RECONCILE' && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-primary font-semibold text-sm">
            <ClipboardList className="size-4" />
            <span>بيانات تسوية الإغلاق اليومي</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground ml-2">معرف اليومية:</span>
              <span className="font-mono font-medium text-foreground">{params.id || '-'}</span>
            </div>
            <div>
              <span className="text-muted-foreground ml-2">نوع الإجراء:</span>
              <span className="font-semibold text-foreground">بدء التسوية والمطابقة</span>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL OPERATIONS (RECEIVING_CANCEL, WASTE_CANCEL, TRANSFER_CANCEL, RETURN_CANCEL, etc.) */}
      {requestType?.endsWith('_CANCEL') && (
        <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4 space-y-2 text-sm">
          <div className="flex items-center gap-2 text-rose-600 font-semibold">
            <AlertTriangle className="size-4" />
            <span>إلغاء عملية معتمدة سابقة</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm pt-1">
            {params.id && (
              <div>
                <span className="text-muted-foreground ml-2">رقم/معرف العملية المطلوب إلغاؤها:</span>
                <span className="font-mono font-bold text-foreground">{params.id}</span>
              </div>
            )}
            {body.reason && (
              <div className="col-span-full">
                <span className="text-muted-foreground ml-2 font-medium">سبب طلب الإلغاء:</span>
                <span className="font-semibold text-rose-700 bg-rose-500/10 px-2 py-1 rounded">
                  {body.reason}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 2. Items Table (for Waste, Receiving, Transfer, Return, etc.) ── */}
      {items.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Package className="size-4 text-primary" />
              الأصناف المشمولة في الطلب ({items.length})
            </h4>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs bg-muted/40">
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">الصنف / المنتج</th>
                  <th className="py-2.5 px-3 font-semibold">الكمية</th>
                  <th className="py-2.5 px-3 font-semibold">رقم الدفعة (Batch)</th>
                  <th className="py-2.5 px-3 font-semibold">السعر / التكلفة</th>
                  <th className="py-2.5 px-3 font-semibold">تاريخ الصلاحية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item, idx) => {
                  const prodName = lookups.resolveProduct(item.product);
                  const qty = item.quantity ?? item.receivedQuantity ?? item.wastedQuantity ?? item.transferredQuantity ?? '-';
                  const batchNo = item.batchNumber || (item.batch ? String(item.batch) : '-');

                  return (
                    <tr key={idx} className="hover:bg-muted/20 transition-colors">
                      <td className="py-2.5 px-3 text-muted-foreground text-xs">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold text-foreground">{prodName}</td>
                      <td className="py-2.5 px-3 font-bold text-primary">{qty}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-muted-foreground">{batchNo}</td>
                      <td className="py-2.5 px-3 text-xs text-foreground">
                        {item.unitPrice !== undefined ? `${item.unitPrice} ر.س` : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-muted-foreground">
                        {formatDateVal(item.expiryDate)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 3. Ingredients Table (for Recipes) ── */}
      {ingredients.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
            <UtensilsCrossed className="size-4 text-primary" />
            المكونات والمقادير ({ingredients.length})
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-xs bg-muted/40">
                  <th className="py-2 px-3 font-semibold">#</th>
                  <th className="py-2 px-3 font-semibold">المكون / الصنف</th>
                  <th className="py-2 px-3 font-semibold">الكمية</th>
                  <th className="py-2 px-3 font-semibold">الوحدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ingredients.map((ing, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 text-muted-foreground text-xs">{idx + 1}</td>
                    <td className="py-2 px-3 font-medium text-foreground">{lookups.resolveProduct(ing.product)}</td>
                    <td className="py-2 px-3 font-bold text-primary">{ing.quantity}</td>
                    <td className="py-2 px-3 text-xs text-muted-foreground">{lookups.resolveUnit(ing.unit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 4. Reason / Notes Box ── */}
      {reason && !requestType?.endsWith('_CANCEL') && (
        <div className="rounded-xl border border-border bg-card p-3.5 space-y-1">
          <span className="text-xs font-semibold text-muted-foreground block">
            الملاحظات / البيان المرفق:
          </span>
          <p className="text-sm bg-muted/50 p-2.5 rounded-lg text-foreground leading-relaxed">
            {reason}
          </p>
        </div>
      )}

      {/* ── 5. Collapsible Raw JSON for Technical Debugging ── */}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => setShowRaw(!showRaw)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <FileCode className="size-3.5" />
          <span>{showRaw ? 'إخفاء البيانات التقنية (JSON)' : 'عرض البيانات التقنية (JSON)'}</span>
          {showRaw ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </button>

        {showRaw && (
          <pre className="mt-2 bg-muted/90 p-3.5 rounded-lg overflow-x-auto text-xs text-left font-mono dir-ltr border border-border">
            {JSON.stringify(payload, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
}
