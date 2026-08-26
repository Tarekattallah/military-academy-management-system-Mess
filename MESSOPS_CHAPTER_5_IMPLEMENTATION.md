# Chapter 5 — Implementation

## 5.1 Development Environment

The development environment for MessOps is configured to support a modern decoupled architecture using separate backend (Node.js/Express) and frontend (React/Vite) codebases.

- **Node.js Environment:** The system relies on Node.js as the primary runtime. The development server runs locally and utilizes `nodemon` (v3.1.0) to provide automatic reloading during development.
- **Frontend Environment:** The client application uses Vite (v8.1.1) as the development server and build tool, offering rapid Hot Module Replacement (HMR).
- **Environment Variables:** Configuration is managed through environment variables loaded via the `dotenv` package on the server.
- **Code Quality Tools:** The frontend utilizes `oxlint` for linting and Vite plugins (`@vitejs/plugin-react`). The backend utilizes `eslint` (v8.57.0) for code quality checks.
- **Testing:** The backend is configured with Jest (v29.7.0) and Supertest (v7.2.2) for integration and unit testing.

## 5.2 Technologies & Frameworks

The following table lists the core technologies verified in the current implementation via `package.json` configuration and source imports.

### Technology Table

| Technology / Framework | Version | Purpose | Layer |
| :--- | :--- | :--- | :--- |
| **Node.js** | Current | Runtime environment | Backend |
| **Express** | 4.19.2 | Web framework for building REST APIs | Backend |
| **MongoDB / Mongoose** | 8.4.1 | NoSQL database and Object Data Modeling (ODM) | Database |
| **JSON Web Token (JWT)** | 9.0.2 | Authentication token generation and validation | Security |
| **bcrypt** | 5.1.1 | Password hashing and security | Security |
| **ws** | 8.21.1 | WebSocket implementation for real-time features | Backend |
| **Joi** | 17.13.1 | Request payload validation schema | Backend |
| **React** | 19.1.0 | Component-based UI library | Frontend |
| **Vite** | 8.1.1 | Frontend build tool and development server | Frontend |
| **Tailwind CSS** | 4.3.3 | Utility-first CSS framework for styling | Frontend |
| **React Router DOM** | 7.6.2 | Client-side routing | Frontend |
| **TanStack React Query** | 5.81.5 | Data fetching, caching, and state management | Frontend |
| **Zustand** | 5.0.6 | Global UI state management | Frontend |
| **React Hook Form / Zod** | 7.59.0 / 3.25.67 | Form state management and schema validation | Frontend |
| **Radix UI** | Various | Unstyled, accessible UI primitives (Dialogs, Menus) | Frontend |
| **Axios** | 1.7.9 | Promise-based HTTP client for API requests | Frontend |

## 5.3 Frontend Implementation

The frontend is implemented as a Single Page Application (SPA) located in the `client/src/` directory.

- **Application Entry Point:** The application initializes through `main.jsx` which mounts the React DOM and wraps the application in context providers (e.g., QueryClientProvider, AuthProvider).
- **Routing:** Implemented using React Router (`react-router-dom`). Routes are organized hierarchically, allowing protected routes to check for authentication before rendering layouts or pages.
- **State Management:** 
  - Server state (API data) is managed via TanStack Query (`@tanstack/react-query`), which handles caching, background fetching, and loading/error states.
  - Global client state (e.g., UI interactions, notifications) is managed by Zustand (`useNotificationStore.js`, `uiStore.js`).
- **API Client:** Axios is configured globally in `client/src/lib/api.js` to point to `/api/v1` and attach interceptors for response handling (such as extracting the `isApprovalRequest` flag).
- **Forms and Validation:** Complex forms are implemented using React Hook Form paired with Zod resolvers for real-time schema validation.
- **UI Components:** The UI relies heavily on a custom component library combining Tailwind CSS classes and Radix UI primitives for accessible dropdowns, dialogs, and selects.
- **Authentication Context:** `AuthContext.jsx` provides a global React Context exposing `user`, `login`, `logout`, `hasPermission`, and `hasRole` functions to all components.

## 5.4 Backend Implementation

The backend is implemented as a RESTful API located in the `server/src/` directory.

- **Application Entry Point:** `server/src/server.js` connects to MongoDB and starts the Express server, while `app.js` configures the global Express middleware.
- **Middleware:** Global middleware includes `helmet` (security headers), `cors` (Cross-Origin Resource Sharing configured for the client), `morgan` (logging), and `cookie-parser` (extracting HTTP-only tokens).
- **Request Lifecycle:** The implementation follows a standard decoupled architecture:
  `Client Request` → `Express Route` → `Middleware (Auth/Validation/Approval)` → `Controller` → `Service` → `Mongoose Model` → `MongoDB` → `Response`.
- **Global Error Handling:** Implemented centrally via `errorHandler.js`, catching asynchronous errors and formatting consistent JSON responses.
- **Validation:** Request payloads are validated before reaching controllers using `validate.js` middleware paired with Joi schemas.
- **WebSocket:** Implemented using the `ws` library and initialized in `server.js` to broadcast real-time updates and notifications.

## 5.5 Database Implementation

The database layer is implemented using Mongoose ODM connected to MongoDB.

### Database Implementation Summary

| Model / Collection | Main Purpose | Important Implementation |
| :--- | :--- | :--- |
| **User / Role / Permission** | Security and RBAC | Roles embed permissions, Users reference Roles. `status` field for active/inactive. |
| **Product / Category / Unit** | Master Data | Hierarchical structure. `Product` references `Category` and `Unit`. |
| **CurrentStock / Batch** | Inventory Management | Tracks on-hand quantities. `Batch` implements expiry dates for FEFO tracking. |
| **InventoryTransaction** | Audit Ledger | Immutable ledger tracking every stock movement (IN, OUT, ADJUST, RESERVE). |
| **ApprovalRequest** | Workflow Engine | Stores intercepted payloads (`payload.body`, `payload.params`) pending admin review. |
| **MealRequest / MealDistribution** | Mess Operations | Links daily meal counts to recipe execution and actual distributed rations. |
| **DailyClosing** | System Integrity | Records the end-of-day snapshot of inventory and freezes system operations for the day. |

## 5.6 AI/ML Implementation

MessOps does not currently implement Artificial Intelligence or Machine Learning functionality. 

*No AI, ML, LLM, or predictive libraries (such as TensorFlow, PyTorch, OpenAI) are present in the current codebase.*

## 5.7 Authentication & Authorization

### Authentication
- **Implementation:** Implemented via a custom JWT (JSON Web Token) strategy.
- **Login Flow:** The `auth.controller` authenticates credentials, verifies hashed passwords using `bcrypt`, and generates a JWT.
- **Token Storage:** The JWT is issued as an `HttpOnly` cookie for security against XSS attacks, preventing client-side JavaScript access.
- **Verification:** The `authenticate.js` middleware extracts the JWT from `req.cookies`, verifies the signature, and injects `req.user` into the request lifecycle.

### Authorization
- **Implementation:** Implemented via Role-Based Access Control (RBAC).
- **Middleware:** The `authorize.js` middleware checks if `req.user.permissions` includes the specific permission code required by the route.
- **Global Approval Workflow:** The `requireGlobalApproval.js` middleware acts as an interceptor. If the user is not a "Super Administrator", mutating requests (e.g., CREATE, UPDATE) are halted, wrapped into an `ApprovalRequest` document, and a `202 Accepted` status is returned to the client instead of executing the action.

## 5.8 API Integration

The frontend communicates with the backend via RESTful endpoints, facilitated by Axios and React Query. 

### API Integration Summary

| Module | Endpoint Group | Main Methods | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `/api/v1/auth` | GET, POST | Login, Logout, fetching current user session. |
| **Inventory** | `/api/v1/current-stock` | GET | Fetching real-time inventory levels and batches. |
| **Transactions** | `/api/v1/transactions` | GET | Retrieving the immutable inventory ledger. |
| **Approvals** | `/api/v1/approval-requests` | GET, POST | Retrieving pending workflows, approving/rejecting requests. |
| **Operations** | `/api/v1/meal-requests` | GET, POST, PUT | Managing daily meal counts and execution. |
| **System** | `/api/v1/daily-closing` | GET, POST | Executing end-of-day system freeze and inventory snapshots. |

## 5.9 Important Features

The following key features have been verified as actively implemented in the current codebase:

### 1. Global Approval Workflow
**Purpose:** Ensure strict managerial oversight over sensitive operations.
**Implementation Summary:** Implemented via `requireGlobalApproval.js` middleware. It intercepts non-admin requests, saves the payload to the `approvalRequest` collection, and halts execution until an administrator reviews and approves it. 
**Operational Result:** Prevents unauthorized structural changes to inventory and data.

### 2. Batch and FEFO Tracking
**Purpose:** Manage perishable military rations.
**Implementation Summary:** The `batch.model.js` tracks individual receiving shipments with specific expiration dates. Stock consumption algorithms target batches based on First-Expired-First-Out logic.
**Operational Result:** Minimizes food waste by ensuring the oldest valid stock is utilized first.

### 3. Immutable Inventory Ledger
**Purpose:** Provide strict financial and operational auditing.
**Implementation Summary:** The `inventoryTransaction.model.js` records every movement (addition, deduction, reservation) with a reference to the triggering user, module, and batch.
**Operational Result:** Enables complete traceability and historical auditing of warehouse stock.

### 4. Daily Closing and Freeze Operations
**Purpose:** Ensure data consistency at the end of every operational day.
**Implementation Summary:** Implemented via `dailyClosing.routes.js` and corresponding services. It calculates current stock levels, generates an immutable snapshot, and freezes further transactions for that date.
**Operational Result:** Prevents backdated modifications and secures historical reports.

### 5. WebSocket Real-Time Notifications
**Purpose:** Alert users immediately of pending workflow actions.
**Implementation Summary:** The backend `ws` server broadcasts events (e.g., `approval_requested`, `approval_approved`) to connected clients. The frontend Zustand store updates UI badges and triggers toast notifications.
**Operational Result:** Provides a highly responsive user experience for administrative reviews.

## 5.10 Code Structure / Project Structure

The repository follows a clean separation of concerns, divided into two distinct applications.

### Project Structure

```text
MessOps/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── routes/
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   ├── routes/
│   │   └── services/
```

| Directory / Layer | Responsibility |
| :--- | :--- |
| `client/src/pages/` | Top-level React components representing UI views. |
| `client/src/components/` | Reusable UI building blocks (buttons, dialogs). |
| `client/src/lib/` | Frontend utilities, API configuration, and formatters. |
| `server/src/routes/` | Express route definitions mapping URLs to controllers. |
| `server/src/middlewares/` | Reusable logic for Auth, Validation, and Approvals. |
| `server/src/controllers/` | Request/Response handling logic. |
| `server/src/services/` | Core business logic and database interactions. |
| `server/src/models/` | Mongoose schema definitions mapping to MongoDB. |

## 5.11 Deployment / Cloud Infrastructure

**Currently Implemented:** 
The current implementation exists solely in a local development environment. It runs via Node.js local processes (`nodemon` and `vite`). 

**Unverified / Not Implemented:**
There is no verified production deployment configuration in the repository. No Dockerfiles, Kubernetes manifests, CI/CD pipelines (e.g., GitHub Actions), or AWS/Cloud deployment architectures exist in the active codebase.

## 5.12 Selected Implementation Screenshots

The following screenshots demonstrate the core functionalities implemented in the system.

### Screenshot Recommendations

1. **Figure 5.1. MessOps Authentication Screen**
   *Purpose:* Demonstrates the secure login entry point.
   *Why it is important:* Validates the frontend implementation of the authentication layer.

2. **Figure 5.2. MessOps Main Dashboard**
   *Purpose:* Displays high-level system metrics and navigation.
   *Why it is important:* Highlights the unified UI architecture and dynamic metric rendering.

3. **Figure 5.3. Inventory Management Screen**
   *Purpose:* Shows current stock levels and active batches.
   *Why it is important:* Proves the implementation of the core warehouse data representation.

4. **Figure 5.4. Approval Inbox**
   *Purpose:* Displays pending requests awaiting administrative review.
   *Why it is important:* Visually demonstrates the Global Approval Workflow system.

5. **Figure 5.5. Daily Closing Interface**
   *Purpose:* Shows the end-of-day system reconciliation process.
   *Why it is important:* Validates the implementation of the daily operational freeze mechanism.

*(Note: Actual screenshot images are to be embedded in the final compiled document.)*

## Implementation Evidence

The following table provides verified paths to the implementation of major architectural features.

### Evidence Table

| Feature | Source Path | Evidence |
| :--- | :--- | :--- |
| **Authentication** | `server/src/middlewares/authenticate.js` | JWT verification and HTTP cookie extraction. |
| **Authorization** | `server/src/middlewares/authorize.js` | RBAC permission validation logic. |
| **Approval Workflow** | `server/src/middlewares/requireGlobalApproval.js` | Request interception and payload storage. |
| **WebSocket** | `server/src/server.js` | WebSocket server initialization. |
| **Database Schemas** | `server/src/models/` | Contains 27 individual Mongoose model definitions. |
| **Frontend API Client** | `client/src/lib/api.js` | Global Axios configuration and response interceptors. |
| **Frontend State** | `client/src/contexts/AuthContext.jsx` | React Context managing user sessions and permissions. |

## Unverified / Not Implemented

- Artificial Intelligence (AI) and Machine Learning (ML) features.
- Cloud Deployment Infrastructure (AWS, Vercel, Netlify).
- Containerization (Docker, docker-compose).
- Automated CI/CD Pipelines (GitHub Actions).
