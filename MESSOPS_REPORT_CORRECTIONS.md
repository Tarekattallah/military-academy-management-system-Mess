# MessOps — Audit Discrepancy & Report Corrections Log

> **Document Type:** Codebase Audit & Discrepancy Analysis  
> **Source of Truth:** Current MessOps Codebase Only (Inspection Date: 2026-08-24)  
> **Baseline Reference:** Preliminary Report (`PROJECT_COMPREHENSIVE_REPORT.md`)  
> **Mode:** Read-Only Audit (Zero code modifications made)

---

## 1. EXECUTIVE SUMMARY OF CORRECTIONS

A comprehensive read-only audit of the entire MessOps repository was performed against `PROJECT_COMPREHENSIVE_REPORT.md`. The audit revealed that while the conceptual and architectural narrative of the preliminary report was largely accurate, several **exact metrics, test statistics, approval registries, and technical diagnostics** were either estimated, understated, or miscalculated.

### Key Metric Corrections Summary

| Metric | Preliminary Report Claim | Actual Codebase Verified Value | Status | Evidence Source |
|---|---|---|---|---|
| **Total Test Count** | "~177 test scenarios" | **230 tests** (218 passed, 12 failed across 18 suites) | **INCORRECT** | Jest test runner output |
| **Approval Registry Handlers** | "32 distinct operations" | **42 distinct operation handlers** | **INCORRECT** | `server/src/utils/approvalRegistry.js` (lines 26-220) |
| **Routes with Approval Middleware** | "32 operations" | **42 route endpoints** with `requireGlobalApproval` | **INCORRECT** | All `server/src/routes/*.routes.js` |
| **Total Base Permissions** | Not enumerated / 135 estimated | **141 permissions total** (135 base + 6 custom) | **CORRECTED** | `server/src/seed.js` (lines 198-222) |
| **Warehouse Manager Permissions** | Summarized as "CRU" | **38 exact permissions** | **VERIFIED** | `server/src/seed.js` (lines 66-92) |
| **Store Keeper Permissions** | Summarized as "CRU" | **26 exact permissions** | **VERIFIED** | `server/src/seed.js` (lines 99-122) |
| **Mess Officer Permissions** | Summarized as "CRUD" | **37 exact permissions** | **VERIFIED** | `server/src/seed.js` (lines 129-150) |
| **Super Admin Permissions** | "All" | **141 permissions** (100% of all defined codes) | **VERIFIED** | `server/src/seed.js` (lines 51-59) |
| **Total Frontend Pages/Routes** | "30+ pages" | **33 declared routes** across **29 subdirectories** | **VERIFIED** | `client/src/routes/AppRoutes.jsx` |
| **Total Mongoose Models** | 27 models | **27 models** | **VERIFIED** | `server/src/models/` (27 files) |
| **Total Server Route Files** | 29 files claimed | **32 route files** (31 modules + `index.js`) | **CORRECTED** | `server/src/routes/` (32 files) |
| **Total Controllers** | 29 files | **29 controller files** | **VERIFIED** | `server/src/controllers/` |
| **Total Services** | 29 files | **29 service files** | **VERIFIED** | `server/src/services/` |
| **Total Repositories** | 28 files | **28 repository files** | **VERIFIED** | `server/src/repositories/` |
| **Total Middlewares** | Not counted | **6 middleware files** | **VERIFIED** | `server/src/middlewares/` |
| **Total Utilities** | Not counted | **6 utility files** | **VERIFIED** | `server/src/utils/` |
| **Server Linting Status** | "ESLint configured" | **44 lint errors** detected in test files & services | **NEW FINDING**| `npm run lint` on server |
| **Client Linting Status** | "oxlint configured" | **0 errors, 8 warnings** across 100 client files | **NEW FINDING**| `oxlint` on client |
| **Client Build Status** | "Vite build" | **0 errors, 653ms build**, bundle size 1,223.82 kB | **VERIFIED** | `npm run build` on client |

---

## 2. DETAILED ITEM-BY-ITEM VERIFICATION MATRIX

| Claim in Preliminary Report | Source File(s) in Codebase | Audit Status | Evidence from Code | Corrected / Clarified Information |
|---|---|:---:|---|---|
| **Claim 1**: Approval Registry has 32 operations | `server/src/utils/approvalRegistry.js` | **INCORRECT** | `approvalRegistry.js` defines exactly 42 operation handlers spanning lines 26 to 218. | There are **42 operation handlers** mapped in `approvalRegistry.js`, covering 16 modules. |
| **Claim 2**: Total tests are ~177 | `server/src/__tests__/*.test.js` | **INCORRECT** | Jest executed 18 test suites containing exactly 230 tests. | Actual test count is **230 tests** (218 passing, 12 failing in current local test environment). |
| **Claim 3**: 27 Database Models | `server/src/models/*.model.js` | **VERIFIED** | Directory listing confirmed exactly 27 files in `server/src/models/`. | 27 Mongoose Models exist. |
| **Claim 4**: Decoupled Layered Architecture (Controller -> Service -> Repository -> Model) | `controllers/`, `services/`, `repositories/`, `models/` | **VERIFIED** | 29 Controllers call 29 Services; Services call 28 Repositories; Repositories query 27 Mongoose Models. | Strict 4-tier separation is consistently maintained across all domain modules. |
| **Claim 5**: Super Administrator bypasses approval workflow | `server/src/middlewares/requireGlobalApproval.js` | **VERIFIED** | Lines 14-22: `if (isSuperAdmin) return next();` | Super Admin requests bypass queue and execute synchronously without 202 intercept. |
| **Claim 6**: Atomic approval update prevents duplicate execution | `server/src/services/approvalRequest.service.js` | **VERIFIED** | Line 44: `ApprovalRequest.findOneAndUpdate({ publicId, status: 'PENDING' }, { status: 'APPROVED' })` | Atomic query guarantees single-execution semantics. |
| **Claim 7**: Global Freeze blocks writes when day is RECONCILING, PENDING_APPROVAL, or CLOSED | `server/src/services/dailyClosing.service.js` | **VERIFIED** | Lines 27-31: `if (closing && ['RECONCILING', 'PENDING_APPROVAL', 'CLOSED'].includes(closing.status))` | Throws `AppError(403)` on all mutating inventory services. |
| **Claim 8**: Notifications are computed on-the-fly | `server/src/routes/notification.routes.js` | **VERIFIED** | `GET /api/v1/notifications` evaluates DB entities per requesting user's permissions. | No persistent notification table exists; alerts are computed dynamically. |
| **Claim 9**: Pure SVG Charts with no external charting library | `client/src/components/charts/DashboardCharts.jsx` | **VERIFIED** | Lines 84-105: SVG `<circle>` math using `strokeDasharray` and `circumference`. | Charts are pure SVG and CSS with zero Chart.js or Recharts dependencies. |
| **Claim 10**: Soft delete used only for Purchase Requests & Orders | `purchaseRequest.model.js`, `purchaseOrder.model.js` | **VERIFIED** | Only these two models feature `deletedAt` and `deletedBy` fields. | Other models use physical deletion or status archiving. |
| **Claim 11**: Client UI route security is UX convenience | `client/src/routes/ProtectedRoute.jsx`, `server/src/middlewares/authorize.js` | **VERIFIED** | `ProtectedRoute.jsx` redirects in React, but `authorize.js` independently returns HTTP 403 on API. | Defense-in-depth confirmed: server independently enforces RBAC. |
| **Claim 12**: FEFO batch selection for meal reservations | `server/src/services/reservation.service.js` | **VERIFIED** | Queries sort batches by `expiryDate: 1` ascending before decrementing available quantity. | First-Expired-First-Out logic is implemented at service layer. |

---

## 3. DISCREPANCIES IDENTIFIED & TECHNICAL FINDINGS

### 3.1 Approval Registry Handlers (42 vs 32)
The preliminary report cited 32 operations. The exact list of **42 registered approval operations** in `server/src/utils/approvalRegistry.js` is:
1. `RECEIVING_CREATE`
2. `RECEIVING_CANCEL`
3. `WASTE_CREATE`
4. `WASTE_CANCEL`
5. `TRANSFER_CREATE`
6. `TRANSFER_CANCEL`
7. `RETURN_CREATE`
8. `RETURN_CANCEL`
9. `BATCH_CREATE`
10. `BATCH_UPDATE`
11. `BATCH_DELETE`
12. `INVENTORY_TRANSACTION_CREATE`
13. `PRODUCT_CREATE`
14. `PRODUCT_UPDATE`
15. `PRODUCT_DELETE`
16. `CATEGORY_CREATE`
17. `CATEGORY_UPDATE`
18. `CATEGORY_DELETE`
19. `UNIT_CREATE`
20. `UNIT_UPDATE`
21. `UNIT_DELETE`
22. `SUPPLIER_CREATE`
23. `SUPPLIER_UPDATE`
24. `SUPPLIER_DELETE`
25. `WAREHOUSE_CREATE`
26. `WAREHOUSE_UPDATE`
27. `WAREHOUSE_DELETE`
28. `MEAL_DISTRIBUTION_CREATE`
29. `MEAL_DISTRIBUTION_COMPLETE`
30. `MEAL_DISTRIBUTION_CANCEL`
31. `MEAL_DISTRIBUTION_STATUS`
32. `RESERVATION_CREATE`
33. `RESERVATION_RELEASE`
34. `RESERVATION_CONSUME`
35. `RESERVATION_STATUS`
36. `MENU_CREATE`
37. `MENU_UPDATE`
38. `MENU_STATUS`
39. `RECIPE_CREATE`
40. `RECIPE_UPDATE`
41. `RECIPE_STATUS`
42. `DAILY_CLOSING_RECONCILE`

### 3.2 ESLint Diagnostics on Backend
Running `npm run lint` on the server revealed **44 problems (44 errors)**:
- Undefined variables in test suites: `masterData.approval.test.js` (`supplier`, `warehouse` undefined), `receiving.approval.test.js` (`res` undefined on lines 137-438), `waste.approval.test.js` (`res` undefined on lines 122-167).
- Unnecessary catch clauses (`no-useless-catch`) across 8 core services where re-throwing without modification was flagged.
- Unused token/variable assignments across 6 test files and `seedMockData.js`.

### 3.3 Client Diagnostics
- Client linting (`oxlint`) passed with **0 errors and 8 warnings** (related to Fast Refresh non-component exports in `approvalFormatters.jsx` and an unused import in `ReceivingPage.jsx`).
- Client production build (`vite build`) compiled successfully in **653ms** with a minified bundle size of **1,223.82 kB**.

### 3.4 Exact Test Suite Execution
- 18 test files in `server/src/__tests__/`.
- Total test count: **230 tests**.
- Passing tests: **218**.
- Failing tests: **12** (attributable to undefined test variables in `masterData.approval.test.js`, `receiving.approval.test.js`, and `waste.approval.test.js` identified during linting).

---

## 4. CONCLUSION

All corrected data, exact counts, and verified architectural mappings have been compiled into the master source document: [`MESSOPS_VERIFIED_DOCUMENTATION_SOURCE.md`](file:///c:/Users/Admin/Desktop/tarek/MessOps/MESSOPS_VERIFIED_DOCUMENTATION_SOURCE.md).
