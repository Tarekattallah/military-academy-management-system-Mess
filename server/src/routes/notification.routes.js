const express = require('express');
const authenticate = require('../middlewares/authenticate');
const Batch = require('../models/batch.model');
const MealRequest = require('../models/mealRequest.model');
const CurrentStock = require('../models/currentStock.model');
const ApprovalRequest = require('../models/approvalRequest.model');
const Receiving = require('../models/receiving.model');
const Transfer = require('../models/transfer.model');
const Return = require('../models/return.model');
const Waste = require('../models/waste.model');
const PurchaseRequest = require('../models/purchaseRequest.model');
const PurchaseOrder = require('../models/purchaseOrder.model');
const DailyClosing = require('../models/dailyClosing.model');
const MealDistribution = require('../models/mealDistribution.model');

const router = express.Router();

router.use(authenticate);

const MODULE_ARABIC_NAMES = {
  products: 'المنتجات',
  categories: 'التصنيفات',
  units: 'الوحدات',
  suppliers: 'الموردين',
  warehouses: 'المستودعات',
  receiving: 'الاستلام والتوريد',
  transfers: 'تحويلات المستودعات',
  returns: 'المرتجعات',
  waste: 'الهالك والتالف',
  wastes: 'الهالك والتالف',
  batches: 'الدفعات',
  'stock-counts': 'جرد المخزون',
  'inventory-transactions': 'المخزون',
  menus: 'قوائم الطعام',
  recipes: 'الوصفات الغذائية',
  'meal-attendance': 'تحضير وتوزيع الوجبات',
  'meal-requests': 'طلبات الوجبات',
  reservations: 'حجوزات المخزون',
  'purchase-requests': 'طلبات الشراء',
  'purchase-orders': 'أوامر الشراء',
  'daily-closing': 'الإغلاق اليومي',
};

/**
 * GET /api/v1/notifications
 * Returns user-targeted, role-aware computed notifications.
 */
router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const recentThreshold = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const userId = req.user.id;
    const roles = req.user.roles || [];
    const isSuperAdmin = roles.some((r) => r === 'Super Administrator' || r === 'super_admin');
    const userPermissions = new Set(req.user.permissions || []);
    const hasPermission = (code) => isSuperAdmin || userPermissions.has(code);

    const notifications = [];

    // =========================================================================
    // 1. GLOBAL APPROVAL NOTIFICATIONS
    // =========================================================================

    // A. For Super Administrator: Pending Approval Requests waiting in Inbox
    if (isSuperAdmin || hasPermission('approval-requests:manage')) {
      const pendingApprovals = await ApprovalRequest.find({ status: 'PENDING' })
        .populate('requestedBy', 'displayName username')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();

      for (const ar of pendingApprovals) {
        const moduleName = MODULE_ARABIC_NAMES[ar.module] || ar.module || 'عملية';
        const requesterName = ar.requestedBy?.displayName || ar.requestedBy?.username || 'مستخدم';
        notifications.push({
          id: `ar-pending-${ar._id}`,
          type: 'info',
          category: 'approvals',
          title: 'طلب موافقة جديد',
          message: `يوجد طلب جديد (${moduleName}) من ${requesterName} برقم ${ar.publicId} يحتاج إلى موافقتك.`,
          createdAt: ar.createdAt,
          link: '/approval-requests',
        });
      }
    }

    // B. For Requesters: Notifications regarding their own submitted Approval Requests
    const myApprovals = await ApprovalRequest.find({
      requestedBy: userId,
      updatedAt: { $gte: recentThreshold },
    })
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    for (const ar of myApprovals) {
      const moduleName = MODULE_ARABIC_NAMES[ar.module] || ar.module || 'عملية';

      if (ar.status === 'PENDING') {
        notifications.push({
          id: `ar-my-pending-${ar._id}`,
          type: 'info',
          category: 'approvals',
          title: 'تم إرسال طلب للموافقة',
          message: `تم إرسال طلبك #${ar.publicId} (${moduleName}) للموافقة على المسؤول ويمكنك متابعة حالته من صفحة طلباتي.`,
          createdAt: ar.createdAt,
          link: '/my-requests',
        });
      } else if (ar.status === 'EXECUTED') {
        notifications.push({
          id: `ar-my-executed-${ar._id}`,
          type: 'success',
          category: 'approvals',
          title: 'تمت الموافقة على الطلب',
          message: `تمت الموافقة على طلبك #${ar.publicId} (${moduleName}) وتنفيذ العملية بنجاح.`,
          createdAt: ar.reviewedAt || ar.updatedAt || ar.createdAt,
          link: '/my-requests',
        });
      } else if (ar.status === 'REJECTED') {
        notifications.push({
          id: `ar-my-rejected-${ar._id}`,
          type: 'error',
          category: 'approvals',
          title: 'تم رفض الطلب',
          message: `تم رفض طلبك #${ar.publicId} للموافقة.${ar.rejectionReason ? ` سبب الرفض: ${ar.rejectionReason}` : ''}`,
          createdAt: ar.reviewedAt || ar.updatedAt || ar.createdAt,
          link: '/my-requests',
        });
      } else if (ar.status === 'CANCELLED') {
        notifications.push({
          id: `ar-my-cancelled-${ar._id}`,
          type: 'info',
          category: 'approvals',
          title: 'تم إلغاء الطلب',
          message: `تم إلغاء طلب الموافقة #${ar.publicId}.`,
          createdAt: ar.updatedAt || ar.createdAt,
          link: '/my-requests',
        });
      } else if (ar.status === 'FAILED') {
        notifications.push({
          id: `ar-my-failed-${ar._id}`,
          type: 'error',
          category: 'approvals',
          title: 'فشل تنفيذ الطلب',
          message: `تمت الموافقة على طلبك #${ar.publicId}، ولكن فشل تنفيذ العملية.`,
          createdAt: ar.updatedAt || ar.createdAt,
          link: '/my-requests',
        });
      }
    }

    // =========================================================================
    // 2. INVENTORY & WAREHOUSE NOTIFICATIONS
    // =========================================================================

    if (hasPermission('batches:view') || hasPermission('inventory-transactions:view')) {
      // Expired Batches
      const expiredBatches = await Batch.find({
        status: 'active',
        expiryDate: { $lt: now },
      })
        .populate('product', 'name sku')
        .populate('warehouse', 'name')
        .limit(10)
        .lean();

      for (const b of expiredBatches) {
        notifications.push({
          id: `expired-${b._id}`,
          type: 'error',
          category: 'inventory',
          title: 'دفعة منتهية الصلاحية',
          message: `${b.product?.name || 'صنف'} (${b.batchNumber}) في ${b.warehouse?.name || 'المستودع'} — انتهت صلاحيتها`,
          createdAt: b.expiryDate,
          link: '/batches',
        });
      }

      // Near-expiry batches (within 7 days)
      const nearExpiryBatches = await Batch.find({
        status: 'active',
        expiryDate: { $gte: now, $lte: in7Days },
      })
        .populate('product', 'name sku')
        .populate('warehouse', 'name')
        .limit(10)
        .lean();

      for (const b of nearExpiryBatches) {
        const daysLeft = Math.ceil((new Date(b.expiryDate) - now) / (1000 * 60 * 60 * 24));
        notifications.push({
          id: `near-expiry-${b._id}`,
          type: 'warning',
          category: 'inventory',
          title: 'دفعة قريبة الانتهاء',
          message: `${b.product?.name || 'صنف'} (${b.batchNumber}) — تنتهي خلال ${daysLeft} يوم`,
          createdAt: b.expiryDate,
          link: '/batches',
        });
      }
    }

    // Low Stock Items
    if (hasPermission('inventory-transactions:view')) {
      const lowStockItems = await CurrentStock.find()
        .populate({
          path: 'product',
          match: { isActive: true },
          select: 'name sku minStockLevel',
        })
        .populate('warehouse', 'name')
        .limit(20)
        .lean();

      for (const cs of lowStockItems) {
        if (!cs.product) continue;
        if (cs.product.minStockLevel > 0 && cs.availableQuantity < cs.product.minStockLevel) {
          notifications.push({
            id: `low-stock-${cs.product._id}-${cs.warehouse?._id || 'w'}`,
            type: 'warning',
            category: 'stock',
            title: 'مخزون منخفض',
            message: `${cs.product.name} في ${cs.warehouse?.name || 'المستودع'} — المتاح: ${cs.availableQuantity} (الحد الأدنى: ${cs.product.minStockLevel})`,
            createdAt: cs.lastTransactionDate || cs.updatedAt || now,
            link: '/inventory',
          });
        }
      }
    }

    // Recent Completed Receivings
    if (hasPermission('receiving:view')) {
      const recentReceivings = await Receiving.find({
        status: 'completed',
        createdAt: { $gte: recentThreshold },
      })
        .populate('supplier', 'name')
        .populate('warehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const rec of recentReceivings) {
        notifications.push({
          id: `rec-completed-${rec._id}`,
          type: 'success',
          category: 'inventory',
          title: 'تم استلام وتوريد شحنة',
          message: `تم استلام الشحنة #${rec.receivingNumber} بنجاح من المورد ${rec.supplier?.name || ''}`,
          createdAt: rec.createdAt,
          link: `/receiving/${rec._id}`,
        });
      }
    }

    // Recent Completed Transfers
    if (hasPermission('transfers:view')) {
      const recentTransfers = await Transfer.find({
        status: 'completed',
        createdAt: { $gte: recentThreshold },
      })
        .populate('sourceWarehouse', 'name')
        .populate('destinationWarehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const tr of recentTransfers) {
        notifications.push({
          id: `tr-completed-${tr._id}`,
          type: 'info',
          category: 'inventory',
          title: 'تم تنفيذ تحويل مخزني',
          message: `تم اكتمال التحويل #${tr.transferNumber} من ${tr.sourceWarehouse?.name || ''} إلى ${tr.destinationWarehouse?.name || ''}`,
          createdAt: tr.createdAt,
          link: '/transfers',
        });
      }
    }

    // Recent Completed Waste
    if (hasPermission('waste:view') || hasPermission('wastes:view')) {
      const recentWaste = await Waste.find({
        status: 'completed',
        createdAt: { $gte: recentThreshold },
      })
        .populate('warehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const w of recentWaste) {
        notifications.push({
          id: `waste-completed-${w._id}`,
          type: 'warning',
          category: 'inventory',
          title: 'تم تسجيل هالك',
          message: `تم اعتماد وتسجيل الهالك #${w.wasteNumber} في ${w.warehouse?.name || 'المستودع'}`,
          createdAt: w.createdAt,
          link: '/waste',
        });
      }
    }

    // Recent Completed Returns
    if (hasPermission('returns:view')) {
      const recentReturns = await Return.find({
        status: 'completed',
        createdAt: { $gte: recentThreshold },
      })
        .populate('warehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const ret of recentReturns) {
        notifications.push({
          id: `ret-completed-${ret._id}`,
          type: 'warning',
          category: 'inventory',
          title: 'تم تسجيل مرتجع',
          message: `تم تسجيل المرتجع #${ret.returnNumber} في ${ret.warehouse?.name || 'المستودع'}`,
          createdAt: ret.createdAt,
          link: '/returns',
        });
      }
    }

    // =========================================================================
    // 3. MEALS & KITCHEN NOTIFICATIONS
    // =========================================================================

    // A. Pending Meal Requests awaiting approval
    if (hasPermission('meal-requests:approve')) {
      const pendingMealRequests = await MealRequest.find({ status: 'submitted' })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      for (const r of pendingMealRequests) {
        notifications.push({
          id: `pending-meal-req-${r._id}`,
          type: 'info',
          category: 'meals',
          title: 'طلب وجبة بانتظار الموافقة',
          message: `طلب رقم ${r.requestNumber} من ${r.requestingUnit || 'الكتيبة'}`,
          createdAt: r.requestDate || r.createdAt,
          link: '/meal-requests',
        });
      }
    }

    // B. Meal Requests updates for requester
    const myMealRequests = await MealRequest.find({
      requestedBy: userId,
      status: { $in: ['approved', 'rejected'] },
      updatedAt: { $gte: recentThreshold },
    })
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean();

    for (const r of myMealRequests) {
      const isApproved = r.status === 'approved';
      notifications.push({
        id: `my-meal-req-${r.status}-${r._id}`,
        type: isApproved ? 'success' : 'error',
        category: 'meals',
        title: isApproved ? 'تمت الموافقة على طلب الوجبة' : 'تم رفض طلب الوجبة',
        message: `طلب الوجبة رقم ${r.requestNumber} تم ${isApproved ? 'اعتماده بنجاح' : 'رفضه'}`,
        createdAt: r.updatedAt || r.createdAt,
        link: '/meal-requests',
      });
    }

    // C. Meal Distributions completed
    if (hasPermission('meal-attendance:view')) {
      const recentDistributions = await MealDistribution.find({
        status: 'completed',
        createdAt: { $gte: recentThreshold },
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const dist of recentDistributions) {
        notifications.push({
          id: `dist-completed-${dist._id}`,
          type: 'success',
          category: 'meals',
          title: 'تم توزيع الوجبات بنجاح',
          message: `تم إنهاء توزيع الوجبة #${dist.distributionNumber} للجهة: ${dist.requestingUnit || 'الكتيبة'}`,
          createdAt: dist.createdAt,
          link: '/meal-attendance',
        });
      }
    }

    // =========================================================================
    // 4. PURCHASING NOTIFICATIONS
    // =========================================================================

    // A. Purchase Requests awaiting approval
    if (hasPermission('purchase-requests:approve')) {
      const pendingPRs = await PurchaseRequest.find({ status: 'submitted' })
        .populate('warehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();

      for (const pr of pendingPRs) {
        notifications.push({
          id: `pending-pr-${pr._id}`,
          type: 'info',
          category: 'purchases',
          title: 'طلب شراء بانتظار الاعتماد',
          message: `طلب الشراء #${pr.requestNumber} في انتظار الموافقة (${pr.warehouse?.name || ''})`,
          createdAt: pr.createdAt,
          link: `/purchase-requests/${pr._id}`,
        });
      }
    }

    // B. Purchase Requests updates for creator
    const myPRs = await PurchaseRequest.find({
      createdBy: userId,
      status: { $in: ['approved', 'rejected'] },
      updatedAt: { $gte: recentThreshold },
    })
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean();

    for (const pr of myPRs) {
      const isApproved = pr.status === 'approved';
      notifications.push({
        id: `my-pr-${pr.status}-${pr._id}`,
        type: isApproved ? 'success' : 'error',
        category: 'purchases',
        title: isApproved ? 'تم اعتماد طلب الشراء' : 'تم رفض طلب الشراء',
        message: `طلب الشراء #${pr.requestNumber} تم ${isApproved ? 'اعتماده' : 'رفضه'}`,
        createdAt: pr.updatedAt || pr.createdAt,
        link: `/purchase-requests/${pr._id}`,
      });
    }

    // C. Draft Purchase Orders awaiting review
    if (hasPermission('purchase-orders:approve')) {
      const draftPOs = await PurchaseOrder.find({ status: 'draft' })
        .populate('supplier', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const po of draftPOs) {
        notifications.push({
          id: `draft-po-${po._id}`,
          type: 'info',
          category: 'purchases',
          title: 'أمر شراء مسودة جديد',
          message: `أمر الشراء #${po.orderNumber} للمورد ${po.supplier?.name || ''}`,
          createdAt: po.createdAt,
          link: `/purchase-orders/${po._id}`,
        });
      }
    }

    // =========================================================================
    // 5. OPERATIONS / DAILY CLOSING NOTIFICATIONS
    // =========================================================================

    if (hasPermission('stock-counts:approve') || hasPermission('inventory-transactions:view')) {
      const pendingClosings = await DailyClosing.find({ status: 'PENDING_APPROVAL' })
        .populate('warehouse', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      for (const dc of pendingClosings) {
        notifications.push({
          id: `dc-pending-${dc._id}`,
          type: 'warning',
          category: 'operations',
          title: 'يومية إغلاق بانتظار الاعتماد',
          message: `يومية ${new Date(dc.logicalDate).toLocaleDateString('ar-EG')} للمستودع ${dc.warehouse?.name || ''} بانتظار الاعتماد النهائي`,
          createdAt: dc.updatedAt || dc.createdAt,
          link: '/daily-closing',
        });
      }
    }

    // =========================================================================
    // SORT & RETURN
    // =========================================================================

    // Sort by newest first
    notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      data: notifications,
      count: notifications.length,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
