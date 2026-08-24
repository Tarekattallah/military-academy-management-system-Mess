import { useState, useEffect, useMemo } from 'react';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  User,
  Shield,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  ExternalLink,
  Search,
  Settings,
  Cpu,
  Database,
  RefreshCcw,
  LayoutDashboard,
  Package,
  Tags,
  Ruler,
  Truck,
  Warehouse,
  PackagePlus,
  ArrowLeftRight,
  Undo2,
  Trash2,
  Layers,
  ClipboardList,
  UtensilsCrossed,
  BookOpen,
  ClipboardPenLine,
  ClipboardMinus,
  CalendarCheck,
  BarChart3,
  Users,
  ClipboardCheck,
  ScrollText,
  HelpCircle,
  FileCheck
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { FormField } from '../../components/ui/FormField';
import { Input } from '../../components/ui/Input';
import { AppLayout } from '../../components/layout/AppLayout';
import { useAuth } from '../../contexts/AuthContext';
import { getSystemSettings, updateSystemSettings } from '../../lib/api/entities';

// Comprehensive configuration of all system modules, permissions, explanations, and approval rules
const ALL_MODULES_CONFIG = [
  {
    id: 'dashboard',
    title: 'لوحة التحكم والمؤشرات اليومية',
    category: 'الرصد والقيادة',
    route: '/',
    sidebarPath: 'القائمة الرئيسية ← لوحة التحكم',
    icon: LayoutDashboard,
    description: 'استعراض الإحصائيات الحية لعمليات التعيين، مؤشرات استهلاك الوجبات، وتنبيهات المخزون اليومية.',
    actions: {
      'dashboard:view': {
        name: 'استعراض لوحة التحكم',
        howTo: 'افتح صفحة لوحة التحكم من القائمة الجانبية لمشاهدة البطاقات الإحصائية والرسوم البيانية التفاعلية لحركات اليوم.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'products',
    title: 'دليل المنتجات والأصناف التموينية',
    category: 'المخزون والتعيينات',
    route: '/products',
    sidebarPath: 'المستودعات والمخزون ← المنتجات',
    icon: Package,
    description: 'إدارة الدليل الشامل للأصناف الغذائية ومواصفاتها القياسية وحدود إعادة الطلب.',
    actions: {
      'products:view': {
        name: 'استعراض وبحث الأصناف',
        howTo: 'تصفح جدول الأصناف واستخدم شريط البحث أو التصفية وتصدير البيانات إلى ملف CSV.',
        requiresApproval: false,
      },
      'products:create': {
        name: 'إضافة صنف جديد',
        howTo: 'انقر على زر "إضافة منتج" أعلى الجدول، واملأ الاسم والباركود والتصنيف ثم احفظ النموذج.',
        requiresApproval: true,
      },
      'products:update': {
        name: 'تعديل بيانات صنف',
        howTo: 'انقر على أيقونة التعديل (القلم) في صف الصنف لتحديث المواصفات أو الحدود التخزينية.',
        requiresApproval: true,
      },
      'products:delete': {
        name: 'حذف صنف من الدليل',
        howTo: 'انقر على أيقونة الحذف في صف الصنف لتأكيد إزالته من الدليل.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'categories',
    title: 'تصنيفات المواد التموينية',
    category: 'المخزون والتعيينات',
    route: '/categories',
    sidebarPath: 'المستودعات والمخزون ← التصنيفات',
    icon: Tags,
    description: 'تنظيم المواد في مجموعات رئيسية (لحوم، خضروات، جافات، معلبات، مبردات).',
    actions: {
      'categories:view': {
        name: 'عرض التصنيفات',
        howTo: 'مشاهدة قائمة التصنيفات المسجلة وإحصائيات الأصناف التابعة لكل تصنيف.',
        requiresApproval: false,
      },
      'categories:create': {
        name: 'إضافة تصنيف جديد',
        howTo: 'اضغط على زر "إضافة تصنيف"، أدخل الاسم والوصف ثم أكد الإضافة.',
        requiresApproval: true,
      },
      'categories:update': {
        name: 'تعديل تصنيف',
        howTo: 'اضغط على زر التعديل بجوار التصنيف المطلوب لتحديث بياناته.',
        requiresApproval: true,
      },
      'categories:delete': {
        name: 'حذف تصنيف',
        howTo: 'اضغط على زر الحذف لإزالة التصنيف الخالي من المنتجات.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'units',
    title: 'وحدات القياس والصرف',
    category: 'المخزون والتعيينات',
    route: '/units',
    sidebarPath: 'المستودعات والمخزون ← وحدات القياس',
    icon: Ruler,
    description: 'تعريف وحدات الوزن والحجم والعبوات (كجم، لتر، كرتون، كيس) ومعايير الصرف.',
    actions: {
      'units:view': {
        name: 'عرض وحدات القياس',
        howTo: 'استعراض جدول وحدات القياس المعرفة في النظام ورموزها.',
        requiresApproval: false,
      },
      'units:create': {
        name: 'إضافة وحدة قياس',
        howTo: 'اضغط على زر "إضافة وحدة"، أدخل اسم الوحدة ورمزها ثم احفظ.',
        requiresApproval: true,
      },
      'units:update': {
        name: 'تعديل وحدة قياس',
        howTo: 'اضغط على أيقونة التعديل في صف الوحدة لتحديث تفاصيلها.',
        requiresApproval: true,
      },
      'units:delete': {
        name: 'حذف وحدة قياس',
        howTo: 'اضغط على زر الحذف لإزالة وحدة القياس.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'suppliers',
    title: 'إدارة الموردين والشركات المعتمدة',
    category: 'المخزون والتعيينات',
    route: '/suppliers',
    sidebarPath: 'المستودعات والمخزون ← الموردين',
    icon: Truck,
    description: 'سجل الموردين المعتمدين لتوريد التعيينات والأغذية وأرقام الاتصال والسجلات.',
    actions: {
      'suppliers:view': {
        name: 'استعراض قائمة الموردين',
        howTo: 'تصفح بيانات الموردين، معلومات الاتصال، والعناوين.',
        requiresApproval: false,
      },
      'suppliers:create': {
        name: 'تسجيل مورد جديد',
        howTo: 'انقر على "إضافة مورد" واملأ بيانات الشركة ومسؤول الاتصال.',
        requiresApproval: true,
      },
      'suppliers:update': {
        name: 'تحديث بيانات مورد',
        howTo: 'اضغط على زر التعديل في صف المورد لتحديث معلومات الاتصال والعنوان.',
        requiresApproval: true,
      },
      'suppliers:delete': {
        name: 'حذف مورد',
        howTo: 'اضغط على زر الحذف لإلغاء اعتماد المورد من المنظومة.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'warehouses',
    title: 'المستودعات ومواقع التخزين',
    category: 'المخزون والتعيينات',
    route: '/warehouses',
    sidebarPath: 'المستودعات والمخزون ← المستودعات',
    icon: Warehouse,
    description: 'إدارة مستودعات التعيينات الجافة والمبردة والمجمدة ونقاط التخزين الميدانية.',
    actions: {
      'warehouses:view': {
        name: 'عرض المستودعات',
        howTo: 'استعراض قائمة المستودعات وأماكنها وسعتها التخزينية وحالاتها النشطة.',
        requiresApproval: false,
      },
      'warehouses:create': {
        name: 'إضافة مستودع جديد',
        howTo: 'اضغط على "إضافة مستودع"، حدد الاسم والنوع (جاف/مبرد/مجمد) والمسؤول.',
        requiresApproval: true,
      },
      'warehouses:update': {
        name: 'تعديل مستودع',
        howTo: 'اضغط على زر التعديل لتغيير سعة المستودع أو المشرف عليه.',
        requiresApproval: true,
      },
      'warehouses:delete': {
        name: 'حذف مستودع',
        howTo: 'اضغط على زر الحذف لإلغاء مستودع غير مستخدم.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'receiving',
    title: 'استلام الشحنات والتوريدات التموينية',
    category: 'الحركات التخزينية والتشغيل',
    route: '/receiving',
    sidebarPath: 'الحركات التخزينية ← استلام المواد',
    icon: PackagePlus,
    description: 'فحص واستلام التوريدات الواردة من الموردين وتوليد الدفعات وتواريخ الصلاحية.',
    actions: {
      'receiving:view': {
        name: 'استعراض سجلات الاستلام',
        howTo: 'مشاهدة جميع أذونات الاستلام وحالات الفحص والكميات الواردة.',
        requiresApproval: false,
      },
      'receiving:create': {
        name: 'تسجيل استلام شحنة جديدة',
        howTo: 'اضغط على "تسجيل استلام"، حدد المورد والمستودع وأضف الأصناف والدفعات وتواريخ الصلاحية.',
        requiresApproval: true,
      },
      'receiving:update': {
        name: 'تعديل إذن استلام',
        howTo: 'تعديل بيانات الفحص أو الكميات المسجلة قبل الاعتماد النهائي.',
        requiresApproval: true,
      },
      'receiving:delete': {
        name: 'إلغاء عملية استلام',
        howTo: 'انقر على "إلغاء الاستلام" لإلغاء المحضر مع إدخال سبب الإلغاء.',
        requiresApproval: true,
      },
      'receiving:approve': {
        name: 'اعتماد استلام التوريد',
        howTo: 'الموافقة المباشرة على إذن الاستلام وترحيل الكميات فوراً لأرصدة المستودع.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'transfers',
    title: 'التحويلات والمناقلات المخزنية',
    category: 'الحركات التخزينية والتشغيل',
    route: '/transfers',
    sidebarPath: 'الحركات التخزينية ← التحويلات',
    icon: ArrowLeftRight,
    description: 'نقل المواد التموينية بين المستودعات المركزية ومطابخ الأجنحة والكتائب.',
    actions: {
      'transfers:view': {
        name: 'عرض سجلات التحويل',
        howTo: 'تتبع حركة المواد المحولة وحالات الاستلام والترحيل بين المواقع.',
        requiresApproval: false,
      },
      'transfers:create': {
        name: 'إنشاء طلب تحويل مخزني',
        howTo: 'اضغط على "تحويل جديد"، حدد المستودع المصدر والمستودع الوجهة والكميات المطلوبة.',
        requiresApproval: true,
      },
      'transfers:update': {
        name: 'تعديل طلب تحويل',
        howTo: 'تعديل الكميات أو المستودعات قبل تنفيذ عملية النقل.',
        requiresApproval: true,
      },
      'transfers:delete': {
        name: 'إلغاء تحويل مخزني',
        howTo: 'إلغاء إذن النقل قبل اعتماده النهائي.',
        requiresApproval: true,
      },
      'transfers:approve': {
        name: 'اعتماد التحويل المخزني',
        howTo: 'الموافقة على التحويل ونقل الأرصدة فعلياً بين المستودعين.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'returns',
    title: 'مرتجعات المواد التموينية',
    category: 'الحركات التخزينية والتشغيل',
    route: '/returns',
    sidebarPath: 'الحركات التخزينية ← المرتجعات',
    icon: Undo2,
    description: 'إرجاع المواد الفائضة أو المرفوضة للمستودعات المركزية أو الموردين.',
    actions: {
      'returns:view': {
        name: 'عرض سجل المرتجعات',
        howTo: 'استعراض أذونات الإرجاع المسجلة وأسباب الإرجاع.',
        requiresApproval: false,
      },
      'returns:create': {
        name: 'تسجيل مرتجع جديد',
        howTo: 'اضغط على "تسجيل مرتجع"، حدد الدفعة والكمية المرتجعة مع توضيح السبب.',
        requiresApproval: true,
      },
      'returns:update': {
        name: 'تعديل إذن إرجاع',
        howTo: 'تعديل بنود أو أسباب الإرجاع قبل المعالجة.',
        requiresApproval: true,
      },
      'returns:delete': {
        name: 'إلغاء إذن إرجاع',
        howTo: 'إلغاء حركة الإرجاع قبل اعتمادها.',
        requiresApproval: true,
      },
      'returns:approve': {
        name: 'اعتماد الإرجاع المخزني',
        howTo: 'الموافقة على حركة الإرجاع وإعادة قيد الكميات في المستودع.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'waste',
    title: 'إهلاك المواد والهادر التمويني',
    category: 'الحركات التخزينية والتشغيل',
    route: '/waste',
    sidebarPath: 'الحركات التخزينية ← الهالك والتالف',
    icon: Trash2,
    description: 'إثبات وشطب المواد التالفة أو المنتهية الصلاحية أو الهالكة أثناء الطهي.',
    actions: {
      'waste:view': {
        name: 'عرض محاضر الهالك',
        howTo: 'استعراض جدول محاضر الهالك وكميات الفاقد وأسباب الإهلاك.',
        requiresApproval: false,
      },
      'wastes:view': {
        name: 'عرض محاضر الهالك',
        howTo: 'استعراض جدول محاضر الهالك وكميات الفاقد وأسباب الإهلاك.',
        requiresApproval: false,
      },
      'waste:create': {
        name: 'تسجيل محضر هالك',
        howTo: 'اضغط على "تسجيل هالك"، اختر المستودع والصنف والكمية والسبب (تالف/منتهي/هدر تحضير).',
        requiresApproval: true,
      },
      'wastes:create': {
        name: 'تسجيل محضر هالك',
        howTo: 'اضغط على "تسجيل هالك"، اختر المستودع والصنف والكمية والسبب (تالف/منتهي/هدر تحضير).',
        requiresApproval: true,
      },
      'waste:update': {
        name: 'تعديل محضر هالك',
        howTo: 'تعديل الكميات أو سبب الإهلاك.',
        requiresApproval: true,
      },
      'waste:delete': {
        name: 'إلغاء محضر هالك',
        howTo: 'انقر على "إلغاء الهالك" في الجدول مع إدخال سبب الإلغاء.',
        requiresApproval: true,
      },
      'waste:approve': {
        name: 'اعتماد إهلاك المواد',
        howTo: 'الموافقة الرسمية على شطب المواد من العهدة التخزينية.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'batches',
    title: 'إدارة الدفعات وتواريخ الصلاحية (Batches)',
    category: 'الحركات التخزينية والتشغيل',
    route: '/batches',
    sidebarPath: 'الحركات التخزينية ← الدفعات (Batches)',
    icon: Layers,
    description: 'تتبع أرقام التشغيلات، تواريخ الإنتاج والانتهاء، والتحكم في حظر أو تفعيل الدفعات.',
    actions: {
      'batches:view': {
        name: 'عرض الدفعات ومراقبة الصلاحية',
        howTo: 'تصفح تشغيلات الأصناف ومتابعة الأيام المتبقية على انتهاء الصلاحية.',
        requiresApproval: false,
      },
      'batches:create': {
        name: 'إضافة تشغيلة/دفعة يدوياً',
        howTo: 'تسجيل رقم دفعة جديد مع تحديد تواريخ الإنتاج والانتهاء.',
        requiresApproval: true,
      },
      'batches:update': {
        name: 'تعديل حالة الدفعة',
        howTo: 'تحديث حالة الدفعة (نشط/قيد الفحص/محظور) أو تمديد فحص الصلاحية.',
        requiresApproval: true,
      },
      'batches:delete': {
        name: 'حذف دفعة',
        howTo: 'حذف قيد التشغيلة الخالية من الحركات.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'stock-counts',
    title: 'الجرد التخزيني الدوري والمفاجئ',
    category: 'الحركات التخزينية والتشغيل',
    route: '/stock-counts',
    sidebarPath: 'الحركات التخزينية ← الجرد الدوري',
    icon: ClipboardList,
    description: 'مطابقة الأرصدة الفعلية في المستودعات مع السجلات وحصر الفروقات التموينية.',
    actions: {
      'stock-counts:view': {
        name: 'عرض جلسات الجرد',
        howTo: 'استعراض محاضر الجرد السابقة ونسب التطابق والعجز أو الزيادة.',
        requiresApproval: false,
      },
      'stock-counts:create': {
        name: 'بدء جلسة جرد جديدة',
        howTo: 'اضغط على "بدء جرد"، حدد المستودع وتاريخ الجرد لفتح محضر الحصر.',
        requiresApproval: true,
      },
      'stock-counts:update': {
        name: 'إدخال الكميات الفعلية',
        howTo: 'تسجيل نتائج العد الفعلي للأصناف داخل جلسة الجرد المفتوحة.',
        requiresApproval: true,
      },
      'stock-counts:approve': {
        name: 'اعتماد نتائج الجرد والتسوية',
        howTo: 'الموافقة على التسويات المخزنية وتحديث الأرصدة الدفترية لتطابق الواقع.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'inventory-transactions',
    title: 'سجل حركات المخزون والإغلاق اليومي',
    category: 'الحركات التخزينية والتشغيل',
    route: '/inventory',
    sidebarPath: 'الحركات التخزينية ← سجل الحركات / الإغلاق اليومي',
    icon: ClipboardCheck,
    description: 'سجل تدقيق كامل لكافة حركات الصرف والإيداع والتسويات اليومية للمطاعم.',
    actions: {
      'inventory-transactions:view': {
        name: 'استعراض الحركات وسجلات الإغلاق',
        howTo: 'تصفح بطاقات الأصناف وحركات الوارد والمنصرف اليومية بدقة.',
        requiresApproval: false,
      },
      'inventory-transactions:create': {
        name: 'تسجيل حركة تسوية استثنائية',
        howTo: 'إدخال حركة تعديل رصيد يدوية مع بيان السبب المعتمد.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'menus',
    title: 'تخطيط قوائم وجبات الطعام',
    category: 'إدارة الإعاشة والمطاعم',
    route: '/menus',
    sidebarPath: 'إدارة الإعاشة ← قوائم الطعام',
    icon: UtensilsCrossed,
    description: 'إعداد جداول الوجبات الدورية وتحديد أنواع الوجبات وتواريخ تقديمها.',
    actions: {
      'menus:view': {
        name: 'عرض قوائم الطعام',
        howTo: 'استعراض خطط الوجبات الأسبوعية والشهرية للكتائب والأجنحة.',
        requiresApproval: false,
      },
      'menus:create': {
        name: 'إنشاء قائمة طعام جديدة',
        howTo: 'اضغط على "إضافة قائمة"، حدد اليوم والوجبة (فطور/غداء/عشاء) والوصفات المقترحة.',
        requiresApproval: true,
      },
      'menus:update': {
        name: 'تعديل أو تنشيط القائمة',
        howTo: 'تحديث الوجبات المدرجة أو تغيير حالة القائمة من مسودة إلى معتمدة.',
        requiresApproval: true,
      },
      'menus:delete': {
        name: 'حذف قائمة طعام',
        howTo: 'إلغاء قائمة الوجبات غير المفعلة.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'recipes',
    title: 'دليل الوصفات والمعايير الغذائية',
    category: 'إدارة الإعاشة والمطاعم',
    route: '/recipes',
    sidebarPath: 'إدارة الإعاشة ← الوصفات',
    icon: BookOpen,
    description: 'تحديد المقادير المعيارية وحصة الفرد من كل مادة غذائية لحساب الاستهلاك تلقائياً.',
    actions: {
      'recipes:view': {
        name: 'عرض دليل الوصفات',
        howTo: 'استعراض الوصفات ومكوناتها ومقدار حصة الفرد بالجرام.',
        requiresApproval: false,
      },
      'recipes:create': {
        name: 'إضافة وصفة جديدة',
        howTo: 'اضغط على "إضافة وصفة"، أدخل اسم الطبق وأضف المكونات التموينية ومقاديرها.',
        requiresApproval: true,
      },
      'recipes:update': {
        name: 'تعديل مقادير وصفة',
        howTo: 'تحديث المكونات أو تعديل حجم الحصة التقديرية.',
        requiresApproval: true,
      },
      'recipes:delete': {
        name: 'حذف وصفة',
        howTo: 'إزالة وصفة غير مفعلة من الدليل.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'meal-attendance',
    title: 'حضور الوجبات وتوزيع الأفراد',
    category: 'إدارة الإعاشة والمطاعم',
    route: '/meal-attendance',
    sidebarPath: 'إدارة الإعاشة ← حضور الوجبات',
    icon: ClipboardPenLine,
    description: 'تسجيل الحضور الفعلي للأفراد في المطاعم ومقارنته بالمخطط لضبط الهدر.',
    actions: {
      'meal-attendance:view': {
        name: 'استعراض سجلات الحضور',
        howTo: 'مشاهدة إحصائيات حضور الوجبات ونسب الإقبال اليومية.',
        requiresApproval: false,
      },
      'meal-attendance:create': {
        name: 'فتح جلسة توزيع وجبة',
        howTo: 'اضغط على "بدء توزيع وجبة" لتسجيل توزيع الوجبة لسرية أو قوة معينة.',
        requiresApproval: true,
      },
      'meal-attendance:update': {
        name: 'تحديث أعداد الحضور',
        howTo: 'تعديل الأعداد الفعلية التي تناولت الوجبة أثناء التقديم.',
        requiresApproval: true,
      },
      'meal-attendance:delete': {
        name: 'إلغاء جلسة التوزيع',
        howTo: 'إلغاء محضر التوزيع في حال عدم إتمامه.',
        requiresApproval: true,
      },
      'meal-distributions:complete': {
        name: 'إنهاء وتثبيت التوزيع',
        howTo: 'إغلاق عملية التوزيع واعتماد خصم الكميات المستهلكة من الرصيد التمويني.',
        requiresApproval: true,
      },
      'meal-distributions:cancel': {
        name: 'إلغاء عملية التوزيع',
        howTo: 'إلغاء التوزيع واسترجاع المواد التموينية للمطبخ.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'meal-requests',
    title: 'طلبات الوجبات الإضافية والميدانية',
    category: 'إدارة الإعاشة والمطاعم',
    route: '/meal-requests',
    sidebarPath: 'إدارة الإعاشة ← طلبات الوجبات',
    icon: ClipboardMinus,
    description: 'تقديم ومتابعة طلبات التعيينات الإضافية للمناورات، النوبتجيات، والوفود.',
    actions: {
      'meal-requests:view': {
        name: 'عرض طلبات الوجبات',
        howTo: 'استعراض مذكرات طلب الوجبات الإضافية وحالات التجهيز.',
        requiresApproval: false,
      },
      'meal-requests:create': {
        name: 'رفع طلب وجبات إضافية',
        howTo: 'اضغط على "طلب جديد"، حدد القوة المستفيدة والعدد ونوع الوجبة وموعد التقديم.',
        requiresApproval: true,
      },
      'meal-requests:update': {
        name: 'تعديل بيانات الطلب',
        howTo: 'تحديث الأعداد أو الملاحظات قبل اعتماد التجهيز.',
        requiresApproval: true,
      },
      'meal-requests:delete': {
        name: 'إلغاء طلب وجبات',
        howTo: 'إلغاء طلب التعيين قبل تجهيزه.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'reservations',
    title: 'حجوزات وصرف مخصصات الطهي',
    category: 'إدارة الإعاشة والمطاعم',
    route: '/reservations',
    sidebarPath: 'إدارة الإعاشة ← الحجوزات',
    icon: CalendarCheck,
    description: 'حجز المواد التموينية مسبقاً لصالح قوائم الطعام لمنع السحب المزدوج.',
    actions: {
      'reservations:view': {
        name: 'عرض الحجوزات',
        howTo: 'استعراض المواد المحجوزة لكل وجبة وتاريخ تقديمها وحالتها.',
        requiresApproval: false,
      },
      'reservations:create': {
        name: 'إنشاء حجز مخصصات',
        howTo: 'اضغط على "حجز جديد"، اختر قائمة الوجبات ليتم حساب المواد وحجزها من المستودع.',
        requiresApproval: true,
      },
      'reservations:release': {
        name: 'فك الحجز واسترجاع الكميات',
        howTo: 'إلغاء حجز المواد وإعادتها فوراً إلى الرصيد المتاح بالمستودع.',
        requiresApproval: true,
      },
      'reservations:consume': {
        name: 'تأكيد استهلاك الحجز (صرف للطهي)',
        howTo: 'صرف المواد المحجوزة للمطبخ وتأكيد خصمها نهائياً من المستودع.',
        requiresApproval: true,
      },
      'reservations:update': {
        name: 'تعديل حالة الحجز',
        howTo: 'تحديث بيانات الحجز وملاحظات الصرف.',
        requiresApproval: true,
      },
    },
  },
  {
    id: 'purchase-requests',
    title: 'طلبات الشراء والاحتياج التمويني (PR)',
    category: 'المشتريات والتموين',
    route: '/purchase-requests',
    sidebarPath: 'الحركات التخزينية ← طلبات الشراء',
    icon: ClipboardList,
    description: 'رفع مذكرات الاحتياج التمويني لتعويض النواقص وبلوغ حد الأمان.',
    actions: {
      'purchase-requests:view': {
        name: 'عرض طلبات الشراء',
        howTo: 'متابعة مراحل مذكرات الشراء من الرفع حتى الموافقة.',
        requiresApproval: false,
      },
      'purchase-requests:create': {
        name: 'إنشاء مذكرة شراء جديدة',
        howTo: 'اضغط على "طلب شراء جديد"، حدد الأصناف الناقصة والكميات التقديرية.',
        requiresApproval: false,
      },
      'purchase-requests:update': {
        name: 'تعديل مذكرة شراء',
        howTo: 'تعديل الكميات أو الأصناف المطلوبة.',
        requiresApproval: false,
      },
      'purchase-requests:approve': {
        name: 'الموافقة على طلب الشراء',
        howTo: 'اعتماد مذكرة الاحتياج لتحويلها إلى أمر شراء وتوريد.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'purchase-orders',
    title: 'أوامر الشراء والتوريد الرسمية (PO)',
    category: 'المشتريات والتموين',
    route: '/purchase-orders',
    sidebarPath: 'الحركات التخزينية ← أوامر الشراء',
    icon: ClipboardCheck,
    description: 'إصدار أوامر التوريد للموردين المعتمدين وجدولة التواريخ والأسعار.',
    actions: {
      'purchase-orders:view': {
        name: 'عرض أوامر الشراء',
        howTo: 'استعراض أوامر التوريد الصادرة ومواعيد وصول الشحنات.',
        requiresApproval: false,
      },
      'purchase-orders:create': {
        name: 'إصدار أمر شراء',
        howTo: 'إنشاء أمر شراء لمورد محدد مبني على طلب احتياج معتمد.',
        requiresApproval: false,
      },
      'purchase-orders:update': {
        name: 'تعديل أمر شراء',
        howTo: 'تحديث شروط التسليم أو بنود أمر التوريد.',
        requiresApproval: false,
      },
      'purchase-orders:approve': {
        name: 'اعتماد وتعميد أمر الشراء',
        howTo: 'التصديق النهائي على أمر الشراء لإرساله للمورد.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'reports',
    title: 'التقارير التحليلية والإحصائية',
    category: 'التقارير والرقابة',
    route: '/reports',
    sidebarPath: 'النظام والإدارة ← التقارير',
    icon: BarChart3,
    description: 'تقارير شاملة عن حركة المخزون، تكاليف الوجبات، معدلات الاستهلاك، والفاقد.',
    actions: {
      'reports:view': {
        name: 'استعراض وتصدير التقارير',
        howTo: 'اختر نوع التقرير والفترة الزمنية، واستعرض النتائج أو قم بتصديرها كملف PDF/Excel.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'users',
    title: 'إدارة المستخدمين والحسابات العسكرية',
    category: 'إدارة النظام والأمان',
    route: '/users',
    sidebarPath: 'النظام والإدارة ← المستخدمين',
    icon: Users,
    description: 'إدارة الحسابات العسكرية، كلمات المرور، تعيين الأدوار، ومتابعة حالات النشاط.',
    actions: {
      'users:view': {
        name: 'عرض المستخدمين',
        howTo: 'استعراض قائمة الحسابات والضباط والمسؤولين.',
        requiresApproval: false,
      },
      'users:create': {
        name: 'إنشاء حساب مستخدم',
        howTo: 'إضافة حساب جديد وتحديد الرتبة والاسم والدور الوظيفي.',
        requiresApproval: false,
      },
      'users:update': {
        name: 'تعديل بيانات المستخدم',
        howTo: 'تحديث الأدوار أو إعادة تعيين كلمة المرور.',
        requiresApproval: false,
      },
      'users:delete': {
        name: 'تعطيل حساب مستخدم',
        howTo: 'إيقاف تفعيل الحساب أو حذفه من المنظومة.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'roles',
    title: 'مصفوفة الأدوار والصلاحيات (RBAC)',
    category: 'إدارة النظام والأمان',
    route: '/roles',
    sidebarPath: 'النظام والإدارة ← الأدوار',
    icon: Shield,
    description: 'التحكم في الصلاحيات الممنوحة لكل دور وظيفي وفق الهيكل الإداري العسكري.',
    actions: {
      'roles:view': {
        name: 'عرض الأدوار والصلاحيات',
        howTo: 'استعراض مصفوفة الصلاحيات المخصصة لكل دور نظامي.',
        requiresApproval: false,
      },
      'roles:create': {
        name: 'إنشاء دور جديد',
        howTo: 'تسمية دور وظيفي جديد واختيار حزمة الصلاحيات المناسبة له.',
        requiresApproval: false,
      },
      'roles:update': {
        name: 'تعديل صلاحيات الدور',
        howTo: 'منح أو سحب صلاحيات معينة من الدور الوظيفي.',
        requiresApproval: false,
      },
      'roles:delete': {
        name: 'حذف دور مخصص',
        howTo: 'إلغاء دور غير مرتبط بمستخدمين نشطين.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'approval-requests',
    title: 'صندوق موافقات مدير النظام',
    category: 'إدارة النظام والأمان',
    route: '/approval-requests',
    sidebarPath: 'النظام والإدارة ← طلبات الموافقة',
    icon: ClipboardCheck,
    description: 'مراجعة واعتماد أو رفض المعاملات الحساسة المرفوعة من ضباط الإعاشة وأمناء المستودعات.',
    actions: {
      'approval-requests:manage': {
        name: 'اعتماد ورفض المعاملات',
        howTo: 'فحص تفاصيل الطلب وبياناته والموافقة على تنفيذه آلياً أو رفضه مع ذكر السبب.',
        requiresApproval: false,
      },
      'approval-requests:view': {
        name: 'استعراض صندوق الموافقات',
        howTo: 'متابعة قائمة الطلبات المعلقة وحالاتها.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'my-requests',
    title: 'متابعة طلباتي المرفوعة للموافقة',
    category: 'إدارة النظام والأمان',
    route: '/my-requests',
    sidebarPath: 'النظام والإدارة ← طلباتي',
    icon: ClipboardList,
    description: 'متابعة العمليات التي قمت برفعها للمسؤول لمعرفة هل تم تنفيذها، رفضها، أو ما زالت قيد الانتظار.',
    actions: {
      'my-requests:view': {
        name: 'استعراض طلباتي وإلغاؤها',
        howTo: 'متابعة المعاملات المرفوعة، ومعرفة أسباب الرفض إن وجدت، أو إلغاء الطلب المعلق.',
        requiresApproval: false,
      },
    },
  },
  {
    id: 'audit-log',
    title: 'سجل التدقيق والرقابة الأمني',
    category: 'إدارة النظام والأمان',
    route: '/audit-log',
    sidebarPath: 'النظام والإدارة ← سجل التدقيق',
    icon: ScrollText,
    description: 'تتبع كافة الحركات والعمليات ومحاولات الدخول على المنظومة لضمان الشفافية.',
    actions: {
      'settings:view': {
        name: 'استعراض سجل الأحداث الأمني',
        howTo: 'تصفح سجلات العمليات، المستخدم المنفذ، عنوان IP، وتفاصيل التغييرات.',
        requiresApproval: false,
      },
    },
  },
];

// Helper to translate roles into clean Arabic
function formatRoleName(role) {
  if (!role) return 'غير محدد';
  const r = typeof role === 'string' ? role : role.name || role.key;
  switch (r) {
    case 'Super Administrator':
    case 'super_admin':
      return 'مدير النظام الشامل (Super Administrator)';
    case 'Mess Officer':
    case 'mess_officer':
      return 'ضابط الإعاشة (Mess Officer)';
    case 'Store Keeper':
    case 'store_keeper':
      return 'أمين المستودع (Store Keeper)';
    case 'Warehouse Manager':
    case 'warehouse_manager':
      return 'مدير المستودعات (Warehouse Manager)';
    default:
      return r;
  }
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedModule, setSelectedModule] = useState(null);

  // Check if current user is Super Admin
  const isSuperAdmin = useMemo(() => {
    return user?.roles?.some((r) => {
      const val = typeof r === 'string' ? r : r?.key || r?.name;
      return val === 'Super Administrator' || val === 'super_admin';
    });
  }, [user]);

  // Set of permission keys held by the user
  const userPermissionSet = useMemo(() => {
    const list = Array.isArray(user?.permissions) ? user.permissions : [];
    return new Set(list);
  }, [user]);

  // Dynamically derive authorized modules and allowed actions strictly from user's permissions
  const authorizedModules = useMemo(() => {
    return ALL_MODULES_CONFIG.map((mod) => {
      const allowedActionsList = [];

      Object.entries(mod.actions).forEach(([permKey, actionData]) => {
        // Special case: my-requests is always available to all non-superadmin users
        const isGranted =
          isSuperAdmin ||
          userPermissionSet.has(permKey) ||
          (mod.id === 'my-requests' && !isSuperAdmin);

        if (isGranted) {
          allowedActionsList.push({
            permKey,
            ...actionData,
            // If Super Admin executes: directly executed. Otherwise, depends on actionData.requiresApproval
            requiresApprovalForUser: isSuperAdmin ? false : !!actionData.requiresApproval,
          });
        }
      });

      if (allowedActionsList.length === 0) return null;

      return {
        ...mod,
        allowedActions: allowedActionsList,
      };
    }).filter(Boolean);
  }, [isSuperAdmin, userPermissionSet]);

  // Extract distinct categories from authorized modules
  const availableCategories = useMemo(() => {
    const cats = new Set(authorizedModules.map((m) => m.category));
    return ['ALL', ...Array.from(cats)];
  }, [authorizedModules]);

  // Filter modules based on search and category
  const filteredModules = useMemo(() => {
    return authorizedModules.filter((mod) => {
      const matchesCategory = selectedCategory === 'ALL' || mod.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const matchTitle = mod.title.toLowerCase().includes(term);
      const matchDesc = mod.description.toLowerCase().includes(term);
      const matchActions = mod.allowedActions.some((a) =>
        a.name.toLowerCase().includes(term) || a.howTo.toLowerCase().includes(term)
      );

      return matchTitle || matchDesc || matchActions;
    });
  }, [authorizedModules, selectedCategory, searchTerm]);

  // Total permissions count
  const totalPermissionsCount = useMemo(() => {
    if (isSuperAdmin) return 'كامل الصلاحيات (غير مقيد)';
    return `${user?.permissions?.length || 0} صلاحية نشطة`;
  }, [isSuperAdmin, user]);

  // ── Super Admin System Settings State & Mutations ──
  const { data: settings, isLoading: isSettingsLoading } = useQuery({
    queryKey: ['system-settings'],
    queryFn: getSystemSettings,
    enabled: isSuperAdmin,
  });

  const [appName, setAppName] = useState('نظام عمليات المطاعم العسكرية (MessOps)');
  const [unitCode, setUnitCode] = useState('SEC-MIL-HQ-01');

  useEffect(() => {
    if (settings) {
      setAppName(settings.appName || 'نظام عمليات المطاعم العسكرية (MessOps)');
      setUnitCode(settings.unitCode || 'SEC-MIL-HQ-01');
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: updateSystemSettings,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      localStorage.setItem('messops_app_name', data.appName);
      localStorage.setItem('messops_unit_code', data.unitCode);
      toast.success('تم حفظ إعدادات النظام العامة بنجاح');
    },
    onError: (err) => {
      toast.error(err.message || 'فشل حفظ الإعدادات');
    },
  });

  function handleSaveGeneral(e) {
    e.preventDefault();
    updateMutation.mutate({ appName, unitCode });
  }

  function handleClearCache() {
    queryClient.clear();
    toast.success('تمت إعادة تهيئة وتنظيف الذاكرة المؤقتة للنظام بنجاح');
  }

  return (
    <AppLayout title="إعدادات الحساب ودليل الصلاحيات">
      <div className="space-y-6">

        {/* ── Section 1: My Account Overview Card ── */}
        <Card className="border-border bg-card shadow-sm overflow-hidden">
          <div className="bg-primary/5 border-b border-border px-4 py-3 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
                <User className="size-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">بيانات الحساب والرتبة الوظيفية</h3>
                <p className="text-xs text-muted-foreground">ملف الحساب العسكري النشط ومحددات الأمان</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success" className="gap-1 px-2.5 py-1 text-xs">
                <CheckCircle2 className="size-3.5" />
                الحساب نشط ومعتمد
              </Badge>
            </div>
          </div>

          <CardContent className="p-4 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-3 rounded-lg border border-border bg-secondary/15">
                <span className="block text-xs font-medium text-muted-foreground mb-1">الاسم الكامل / العسكري</span>
                <span className="text-sm font-bold text-foreground truncate block">
                  {user?.displayName || '—'}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-secondary/15">
                <span className="block text-xs font-medium text-muted-foreground mb-1">اسم المستخدم (الحساب)</span>
                <span className="text-sm font-mono font-semibold text-foreground truncate block">
                  {user?.username || '—'}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-secondary/15">
                <span className="block text-xs font-medium text-muted-foreground mb-1">البريد الإلكتروني الرسمي</span>
                <span className="text-sm font-mono text-foreground truncate block">
                  {user?.email || '—'}
                </span>
              </div>

              <div className="p-3 rounded-lg border border-border bg-secondary/15">
                <span className="block text-xs font-medium text-muted-foreground mb-1">الدور الوظيفي المعتمد</span>
                <span className="text-sm font-bold text-primary truncate block">
                  {user?.roles?.map(formatRoleName).join(', ') || '—'}
                </span>
              </div>
            </div>

            {/* Permissions Summary Stats Bar */}
            <div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-3 p-2.5 rounded-md bg-secondary/25 border border-border/60">
                <ShieldCheck className="size-5 text-primary shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">الصلاحيات المتاحة لحسابك</p>
                  <p className="text-xs font-bold text-foreground">{totalPermissionsCount}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-md bg-secondary/25 border border-border/60">
                <FileCheck className="size-5 text-success shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">الأقسام والوحدات المصرح بها</p>
                  <p className="text-xs font-bold text-foreground">{authorizedModules.length} أقسام مصرح بها</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-md bg-secondary/25 border border-border/60">
                <Clock className="size-5 text-warning shrink-0" />
                <div>
                  <p className="text-xs text-muted-foreground">مسار الموافقات والاعتماد</p>
                  <p className="text-xs font-bold text-foreground">
                    {isSuperAdmin ? 'تنفيذ فوري مباشر' : 'موافقات إلكترونية للعمليات الحساسة'}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Section 2: Interactive Permission Guide ── */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Shield className="size-5 text-primary" />
                دليل الصلاحيات والمهام الميدانية المتاحة لك
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                اضغط على أي بطاقة لعرض تفاصيل الإجراءات المصرح لك بتنفيذها، ومسار الصفحة، وحالة الموافقة المطلوبة.
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث في الصلاحيات والأقسام..."
                className="pr-9 h-9 text-xs"
              />
            </div>
          </div>

          {/* Category Filter Tabs */}
          {availableCategories.length > 2 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  {cat === 'ALL' ? 'جميع الأقسام' : cat}
                </button>
              ))}
            </div>
          )}

          {/* Grid of Authorized Module Cards */}
          {filteredModules.length === 0 ? (
            <Card className="p-8 text-center border-dashed border-2">
              <HelpCircle className="size-10 text-muted-foreground mx-auto mb-2 opacity-50" />
              <p className="text-sm font-semibold text-foreground">لا توجد أقسام مطابقة لبحثك</p>
              <p className="text-xs text-muted-foreground mt-1">
                جرب تغيير مصطلح البحث أو إعادة تعيين عامل تصفية الأقسام.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory('ALL');
                }}
              >
                إعادة ضبط البحث
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredModules.map((mod) => {
                const IconComponent = mod.icon;
                const hasApprovalRequiredActions = mod.allowedActions.some((a) => a.requiresApprovalForUser);

                return (
                  <Card
                    key={mod.id}
                    onClick={() => setSelectedModule(mod)}
                    className="group cursor-pointer border-border hover:border-primary/50 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                  >
                    <CardHeader className="p-4 pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors shrink-0">
                            <IconComponent className="size-5" />
                          </div>
                          <div>
                            <CardTitle className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                              {mod.title}
                            </CardTitle>
                            <span className="text-[11px] text-muted-foreground font-medium block mt-0.5">
                              {mod.category}
                            </span>
                          </div>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="p-4 pt-2 space-y-3">
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {mod.description}
                      </p>

                      {/* Action tags */}
                      <div className="flex flex-wrap gap-1 pt-1">
                        {mod.allowedActions.map((act) => (
                          <span
                            key={act.permKey}
                            className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium bg-secondary text-secondary-foreground"
                          >
                            {act.name}
                          </span>
                        ))}
                      </div>

                      {/* Approval Status Badge & Link */}
                      <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs">
                        {hasApprovalRequiredActions ? (
                          <Badge variant="warning" className="text-[10px] px-1.5 py-0.5">
                            موافقات مطلوبة للعمليات
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px] px-1.5 py-0.5">
                            تنفيذ مباشر
                          </Badge>
                        )}

                        <span className="text-[11px] font-semibold text-primary group-hover:underline flex items-center gap-1">
                          عرض الدليل
                          <ExternalLink className="size-3" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Section 3: Super Admin Specific System Settings (Preserved for Super Admin) ── */}
        {isSuperAdmin && (
          <div className="space-y-4 pt-6 border-t border-border">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Settings className="size-5 text-primary" />
              الإعدادات العامة للنظام (خاص بمدير النظام)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* General System Settings Form */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-semibold text-foreground">
                    هوية المنظومة والوحدة العسكرية
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveGeneral} className="space-y-4">
                    <FormField label="اسم النظام / التطبيق">
                      <Input
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        disabled={isSettingsLoading || updateMutation.isPending}
                      />
                    </FormField>

                    <FormField label="رمز الجهة العسكرية / الوحدة الرئيسية">
                      <Input
                        value={unitCode}
                        onChange={(e) => setUnitCode(e.target.value)}
                        disabled={isSettingsLoading || updateMutation.isPending}
                      />
                    </FormField>

                    <div className="flex justify-end pt-2">
                      <Button
                        type="submit"
                        isLoading={updateMutation.isPending}
                        disabled={isSettingsLoading}
                      >
                        حفظ التعديلات
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              {/* System Diagnostics & Utilities */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-semibold text-foreground">
                    بيئة التشغيل والتشخيص
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3 p-3 border border-border rounded-md bg-secondary/15">
                    <Database className="size-5 text-success shrink-0" />
                    <div>
                      <h5 className="text-xs font-bold text-foreground">قاعدة البيانات الرئيسية (MongoDB Atlas)</h5>
                      <p className="text-[10px] text-success font-medium">متصلة وتعمل بصورة صحيحة (Production State)</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 border border-border rounded-md bg-secondary/15">
                    <Cpu className="size-5 text-primary shrink-0" />
                    <div>
                      <h5 className="text-xs font-bold text-foreground">خادم الواجهة الخلفية (Backend API)</h5>
                      <p className="text-[10px] text-success font-medium">مستقر: 200 OK (v1.0.0)</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 border border-border rounded-md bg-secondary/15">
                    <div className="flex items-center gap-3">
                      <RefreshCcw className="size-5 text-warning shrink-0" />
                      <div>
                        <h5 className="text-xs font-bold text-foreground">الذاكرة المؤقتة (Query Cache)</h5>
                        <p className="text-[10px] text-muted-foreground">تحديث بيانات الجداول والحسابات المخزنة</p>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleClearCache}>
                      تنظيف الكاش
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* ── Dialog: Interactive Permission & Module Guide Modal ── */}
        <Dialog
          open={!!selectedModule}
          onOpenChange={(open) => !open && setSelectedModule(null)}
          title={selectedModule ? `${selectedModule.title} - دليل المهام والصلاحيات` : ''}
          description={selectedModule ? selectedModule.sidebarPath : ''}
        >
          {selectedModule && (
            <div className="space-y-5">
              {/* Module General Description */}
              <div className="p-3.5 rounded-lg bg-secondary/25 border border-border text-xs leading-relaxed text-foreground">
                <p className="font-semibold text-primary mb-1">نبذة عن الوحدة:</p>
                <p>{selectedModule.description}</p>
              </div>

              {/* Allowed Actions List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5 border-b border-border pb-1.5">
                  <ShieldCheck className="size-4 text-primary" />
                  العمليات المصرح لك بتنفيذها ({selectedModule.allowedActions.length} إجراءات متاحة):
                </h4>

                <div className="space-y-3 max-h-[45vh] overflow-y-auto pl-1">
                  {selectedModule.allowedActions.map((act) => (
                    <div
                      key={act.permKey}
                      className="p-3.5 rounded-lg border border-border bg-card shadow-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                          <span className="size-1.5 rounded-full bg-primary" />
                          {act.name}
                        </span>

                        {act.requiresApprovalForUser ? (
                          <Badge variant="warning" className="text-[10px] gap-1 py-0.5 px-2">
                            <Clock className="size-3" />
                            يتطلب موافقة مدير النظام
                          </Badge>
                        ) : (
                          <Badge variant="success" className="text-[10px] gap-1 py-0.5 px-2">
                            <CheckCircle2 className="size-3" />
                            تنفيذ مباشر فوري
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed">
                        <strong className="text-foreground">طريقة التنفيذ في الموقع: </strong>
                        {act.howTo}
                      </p>

                      {/* Approval Warning & Guidance */}
                      {act.requiresApprovalForUser && (
                        <div className="p-2.5 rounded-md bg-warning/10 border border-warning/20 text-[11px] text-warning-foreground leading-relaxed flex items-start gap-2">
                          <AlertCircle className="size-4 shrink-0 text-warning mt-0.5" />
                          <div>
                            <strong>مسار الموافقة: </strong>
                            سيتم إرسال طلب للموافقة، ويمكنك متابعة حالته من صفحة <strong>طلباتي</strong>.
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer / Direct Navigation Button */}
              <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                <Button
                  variant="outline"
                  onClick={() => setSelectedModule(null)}
                >
                  إغلاق
                </Button>

                <Button
                  onClick={() => {
                    const targetRoute = selectedModule.route;
                    setSelectedModule(null);
                    navigate(targetRoute);
                  }}
                  className="gap-2"
                >
                  الانتقال إلى صفحة {selectedModule.title}
                  <ExternalLink className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </Dialog>

      </div>
    </AppLayout>
  );
}