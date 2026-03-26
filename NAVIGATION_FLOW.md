# RapidAid Navigation Flow

## User Journey Map

### Entry Point
**Root Path (`/`)** → Automatically routes based on auth state
- **Not authenticated** → Redirects to `/auth/login`
- **Authenticated** → Redirects to appropriate dashboard:
  - `role: 'user'` → `/user/dashboard`
  - `role: 'admin'` → `/admin/dashboard`

### Public Landing Page
**Path: `/landing`**
- Accessible without authentication
- Shows hero, how it works, features, and call-to-actions
- Login button redirects to `/auth/login`
- Emergency button available for quick access to `/emergency`

---

## Authentication Flow

### Step 1: Login Page
**Path: `/auth/login`**

User sees role selection form with two options:

#### Option A: Login as Volunteer/User
1. Select "Volunteer" or "Standard User" role
2. Enter email and password
3. Submit form
4. System stores user in localStorage with `role: 'user'`
5. Redirects to → `/user/dashboard`

#### Option B: Login as Admin
1. Select "Admin" role
2. Enter email and password
3. Submit form (no verification yet)
4. Redirects to → `/auth/admin-verification`

### Step 2: Admin Verification (2FA)
**Path: `/auth/admin-verification`**

Only admins see this page after login. Two-step verification process:

#### Step 1: ID Verification
User can choose either:
- **Option A**: Upload government ID document (PDF/JPG/PNG)
- **Option B**: Enter ID number manually

#### Step 2: License Verification
User can choose either:
- **Option A**: Upload driver's license (for delivery drivers)
- **Option B**: Upload any government-issued ID

After successful verification:
- System marks user as verified in localStorage
- Redirects to → `/admin/dashboard`

---

## Dashboard Access

### User/Volunteer Dashboard
**Path: `/user/dashboard`**

Protected route - requires:
- User to be authenticated
- User role must be `'user'`

Features:
- Welcome message with user name
- Stats cards (responses, monthly, verification status, team)
- Recent activity timeline
- **Logout button** → Clears auth and redirects to `/auth/login`

### Admin Dashboard
**Path: `/admin/dashboard`**

Protected route - requires:
- User to be authenticated
- User role must be `'admin'`

Features:
- Welcome message for admin
- Admin stats cards (incidents, volunteers, pending, response time)
- Recent incidents timeline
- **Volunteers button** → Navigates to `/admin/volunteer-management`
- **Logout button** → Clears auth and redirects to `/auth/login`

### Volunteer Management
**Path: `/admin/volunteer-management`**

Protected route - requires:
- User to be authenticated
- User role must be `'admin'`

Features:
- Filterable list of all volunteers
- Search functionality
- View volunteer details
- Approve/Reject pending volunteers
- Volunteer status indicators (verified, pending, delivery driver, etc.)
- Back to admin dashboard link

---

## Logout Flow

When user clicks **Logout** button on any dashboard:

1. `logout()` function clears localStorage auth data
2. Router navigates to `/auth/login`
3. User returns to login page and can select new role to re-authenticate

---

## Emergency Access

**Path: `/emergency`**

- **Always accessible** without authentication
- No login required
- Direct emergency SOS flow
- Used for time-critical situations

---

## Authentication State Management

All auth state managed through `useAuth()` hook:

```typescript
const { user, isLoading, logout, requireAuth, requireAdmin } = useAuth()
```

### Properties:
- **`user`** → Current authenticated user object (null if not authenticated)
  - `id`: User identifier
  - `name`: User display name
  - `email`: User email
  - `role`: `'user'` or `'admin'`
  - `verified`: Boolean (admins only)

- **`isLoading`** → Page is checking auth state

- **`logout()`** → Clears localStorage and user state

- **`requireAuth()`** → Returns false if user not authenticated (used for redirects)

- **`requireAdmin()`** → Returns false if user is not admin role (used for admin-only pages)

---

## Protected Routes

Routes with automatic auth checks:

| Route | Required Auth | Required Role | Auto-Redirect |
|-------|:-------------:|:-------------:|:-------------:|
| `/` | Yes | Any | → Dashboard |
| `/auth/login` | No | Any | - |
| `/auth/admin-verification` | Yes | Admin | → Login |
| `/user/dashboard` | Yes | User | → Login |
| `/admin/dashboard` | Yes | Admin | → Login |
| `/admin/volunteer-management` | Yes | Admin | → Login |
| `/emergency` | No | Any | - |
| `/landing` | No | Any | - |

---

## Summary

The complete flow ensures:
1. **Unauthenticated users** → Always start at login page
2. **Authenticated users** → Automatically taken to their role-specific dashboard
3. **Admins** → Must complete 2-step verification before accessing admin features
4. **Easy logout** → Clears all auth and returns to login
5. **Always-available emergency** → Can be accessed without authentication for critical situations
