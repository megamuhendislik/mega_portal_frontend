import { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { useAuth } from './context/AuthContext';
import { canOpenProjectBoard } from './utils/projectBoardAccess';
import { lazyRetry } from './utils/lazyRetry';
import { loginPathFor } from './utils/safeNext';
import Login from './pages/Login';
import MainLayout from './layouts/MainLayout';

const Dashboard = lazyRetry(() => import('./pages/Dashboard'));
const Profile = lazyRetry(() => import('./pages/Profile'));
const TeamLeaveDirectory = lazyRetry(() => import('./pages/TeamLeaveDirectory'));
const Employees = lazyRetry(() => import('./pages/Employees'));
const EmployeeDetail = lazyRetry(() => import('./pages/EmployeeDetail'));
const OrganizationChart = lazyRetry(() => import('./pages/OrganizationChart'));
const Requests = lazyRetry(() => import('./pages/Requests'));
const Attendance = lazyRetry(() => import('./pages/Attendance'));
const CalendarPage = lazyRetry(() => import('./pages/CalendarPage'));
const WorkSchedules = lazyRetry(() => import('./pages/WorkSchedules'));
const PublicHolidays = lazyRetry(() => import('./pages/PublicHolidays'));
const AttendanceTracking = lazyRetry(() => import('./pages/AttendanceTracking'));
const TeamAnalytics = lazyRetry(() => import('./pages/attendance-tracking/analytics/TeamAnalytics'));
const Reports = lazyRetry(() => import('./pages/Reports'));
const AccountingPanel = lazyRetry(() => import('./pages/AccountingPanel'));
const SystemHealth = lazyRetry(() => import('./pages/admin/SystemHealth'));
const AttendanceDebugger = lazyRetry(() => import('./pages/admin/AttendanceDebugger'));
const ServiceControl = lazyRetry(() => import('./pages/ServiceControl'));
const MealOrders = lazyRetry(() => import('./pages/admin/MealOrders'));
const SubstituteManagement = lazyRetry(() => import('./pages/SubstituteManagement'));
const CompanyDirectory = lazyRetry(() => import('./pages/CompanyDirectory'));
const DataManagement = lazyRetry(() => import('./pages/admin/DataManagement'));
const ProgramProjects = lazyRetry(() => import('./pages/admin/program-projects/ProgramProjects'));
const ProgramManagement = lazyRetry(() => import('./pages/admin/ProgramManagement'));
const Feedback = lazyRetry(() => import('./pages/Feedback'));
const HealthReports = lazyRetry(() => import('./pages/admin/HealthReports'));
const SpecialLeaves = lazyRetry(() => import('./pages/admin/SpecialLeaves'));
const SystemMessages = lazyRetry(() => import('./pages/admin/SystemMessages'));
const Procurement = lazyRetry(() => import('./pages/Procurement'));

const HelpLibrary = lazyRetry(() => import('./pages/HelpLibrary'));

const PageLoader = () => (
  <div className="flex items-center justify-center h-full">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
  </div>
);

const ProtectedRoute = ({ children, requiredPermission, projectBoard = false }) => {
  const { user, loading, hasPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Yükleniyor...</div>;
  }

  if (!user) {
    return <Navigate to={loginPathFor(location.pathname + location.search)} replace />;
  }

  if (requiredPermission) {
    const permissions = Array.isArray(requiredPermission) ? requiredPermission : [requiredPermission];
    const hasAccess = projectBoard
      ? canOpenProjectBoard(user, hasPermission) : permissions.some(perm => hasPermission(perm));

    if (!hasAccess) {
      return (
        <div className="flex flex-col items-center justify-center h-full p-8 text-center text-slate-500">
          <h2 className="text-xl font-bold text-red-500 mb-2">Erişim Reddedildi</h2>
          <p>Bu sayfayı görüntülemek için gerekli yetkiye sahip değilsiniz.</p>
          <code className="bg-slate-100 px-2 py-1 rounded mt-2 text-xs">{permissions.join(' veya ')}</code>
        </div>
      );
    }
  }

  return children;
};

// Ana ekip yöneticileri mevcut analize, ikincil ekip ve bölüm yöneticileri
// yalnızca izin görünümüne erişir. Her iki sayfa da oturum koruması altındadır.
function AnalyticsRoute() {
  const { user, hasPermission } = useAuth();
  const full = user?.is_manager || hasPermission('SYSTEM_FULL_ACCESS');
  if (!full && !user?.has_team) return <Navigate to="/" replace />;
  return (
    <Suspense fallback={<PageLoader />}>
      {full ? <TeamAnalytics /> : <TeamLeaveDirectory analysis />}
    </Suspense>
  );
}

function EmployeeRoute({ children }) {
  const { user, hasPermission } = useAuth();
  const leaveOnly = !hasPermission('PAGE_EMPLOYEES') && (user?.is_manager || user?.has_team);
  return (
    <Suspense fallback={<PageLoader />}>
      {leaveOnly ? <TeamLeaveDirectory /> : <ProtectedRoute requiredPermission="PAGE_EMPLOYEES">{children}</ProtectedRoute>}
    </Suspense>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }>
            <Route index element={<ProtectedRoute><Suspense fallback={<PageLoader />}><Dashboard /></Suspense></ProtectedRoute>} />
            <Route path="profile" element={<Suspense fallback={<PageLoader />}><Profile /></Suspense>} />

            {/* Personel yönetimi veya salt okunur ekip izinleri */}
            <Route path="employees" element={<EmployeeRoute><Employees /></EmployeeRoute>} />
            <Route path="employees/:id" element={<EmployeeRoute><EmployeeDetail /></EmployeeRoute>} />

            {/* Organization Chart - Requires PAGE_ORG_CHART */}
            <Route path="organization-chart" element={<ProtectedRoute requiredPermission="PAGE_ORG_CHART"><Suspense fallback={<PageLoader />}><OrganizationChart /></Suspense></ProtectedRoute>} />

            {/* Attendance - No permission required (everyone can access) */}
            <Route path="attendance" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><Attendance /></Suspense></ProtectedRoute>} />
            <Route path="attendance-tracking" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><AttendanceTracking /></Suspense></ProtectedRoute>} />

            {/* Ekip analizi */}
            <Route path="analytics" element={<AnalyticsRoute />} />

            {/* Calendar - No permission required (everyone can access) */}
            <Route path="calendar" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><CalendarPage /></Suspense></ProtectedRoute>} />

            {/* Company Directory - No permission required (everyone can access) */}
            <Route path="company-directory" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><CompanyDirectory /></Suspense></ProtectedRoute>} />

            {/* Work Schedules - Requires PAGE_WORK_SCHEDULES */}
            <Route path="work-schedules" element={<ProtectedRoute requiredPermission="PAGE_WORK_SCHEDULES"><Suspense fallback={<PageLoader />}><WorkSchedules /></Suspense></ProtectedRoute>} />
            <Route path="public-holidays" element={<ProtectedRoute requiredPermission="PAGE_WORK_SCHEDULES"><Suspense fallback={<PageLoader />}><PublicHolidays /></Suspense></ProtectedRoute>} />

            {/* Requests - No permission required (everyone can access) */}
            <Route path="requests" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><Requests /></Suspense></ProtectedRoute>} />

            {/* Substitute Management - Free for everyone now */}
            <Route path="substitute-management" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><SubstituteManagement /></Suspense></ProtectedRoute>} />

            {/* Feedback & Complaints - No permission required (everyone can access) */}
            <Route path="feedback" element={<ProtectedRoute><Suspense fallback={<PageLoader />}><Feedback /></Suspense></ProtectedRoute>} />

            {/* Reports - Requires PAGE_REPORTS */}
            <Route path="reports" element={<ProtectedRoute requiredPermission="PAGE_REPORTS"><Suspense fallback={<PageLoader />}><Reports /></Suspense></ProtectedRoute>} />

            {/* Accounting Panel - Requires PAGE_ACCOUNTING */}
            <Route path="accounting" element={<ProtectedRoute requiredPermission="PAGE_ACCOUNTING"><Suspense fallback={<PageLoader />}><AccountingPanel /></Suspense></ProtectedRoute>} />



            {/* Admin Pages */}
            <Route path="admin/system-health" element={<ProtectedRoute requiredPermission="PAGE_SYSTEM_HEALTH"><Suspense fallback={<PageLoader />}><SystemHealth /></Suspense></ProtectedRoute>} />
            <Route path="admin/service-control" element={<ProtectedRoute requiredPermission="PAGE_SYSTEM_HEALTH"><Suspense fallback={<PageLoader />}><ServiceControl /></Suspense></ProtectedRoute>} />

            {/* Meal Orders - Requires PAGE_MEAL_ORDERS */}
            <Route path="meal-orders" element={<ProtectedRoute requiredPermission="PAGE_MEAL_ORDERS"><Suspense fallback={<PageLoader />}><MealOrders /></Suspense></ProtectedRoute>} />

            {/* Health Reports - Requires PAGE_HEALTH_REPORTS */}
            <Route path="health-reports" element={<ProtectedRoute requiredPermission="PAGE_HEALTH_REPORTS"><Suspense fallback={<PageLoader />}><HealthReports /></Suspense></ProtectedRoute>} />

            {/* Special Leaves - Requires PAGE_SPECIAL_LEAVES */}
            <Route path="special-leaves" element={<ProtectedRoute requiredPermission="PAGE_SPECIAL_LEAVES"><Suspense fallback={<PageLoader />}><SpecialLeaves /></Suspense></ProtectedRoute>} />

            {/* System Messages - Requires PAGE_SYSTEM_MESSAGES */}
            <Route path="admin/system-messages" element={<ProtectedRoute requiredPermission="PAGE_SYSTEM_MESSAGES"><Suspense fallback={<PageLoader />}><SystemMessages /></Suspense></ProtectedRoute>} />

            <Route path="system-data-management" element={<ProtectedRoute requiredPermission="PAGE_DATA_MANAGEMENT"><Suspense fallback={<PageLoader />}><DataManagement /></Suspense></ProtectedRoute>} />

            <Route path="debug/attendance" element={<ProtectedRoute requiredPermission="PAGE_DEBUG"><Suspense fallback={<PageLoader />}><AttendanceDebugger /></Suspense></ProtectedRoute>} />

            <Route path="admin/program-projects" element={
              <ProtectedRoute requiredPermission="SYSTEM_FULL_ACCESS" projectBoard>
                <Suspense fallback={<PageLoader />}><ProgramProjects /></Suspense>
              </ProtectedRoute>
            } />

            {/* External Program Management */}
            <Route path="program-management" element={<ProtectedRoute requiredPermission="PAGE_PROGRAM_MANAGEMENT"><Suspense fallback={<PageLoader />}><ProgramManagement /></Suspense></ProtectedRoute>} />

            {/* Help Library - No permission required */}
            <Route path="help" element={
              <ProtectedRoute>
                <Suspense fallback={<PageLoader />}>
                  <HelpLibrary />
                </Suspense>
              </ProtectedRoute>
            } />

            {/* Procurement - Tedarik Talepleri */}
            <Route path="procurement" element={<ProtectedRoute requiredPermission="PAGE_PROCUREMENT"><Suspense fallback={<PageLoader />}><Procurement /></Suspense></ProtectedRoute>} />

            {/* 404 - Sayfa Bulunamadı */}
            <Route path="*" element={
              <div className="flex flex-col items-center justify-center h-full p-8 text-center text-slate-500">
                <h2 className="text-4xl font-bold text-slate-300 mb-4">404</h2>
                <p className="text-lg font-medium text-slate-600 mb-2">Sayfa Bulunamadı</p>
                <p className="text-sm">Aradığınız sayfa mevcut değil veya kaldırılmış olabilir.</p>
              </div>
            } />
          </Route>
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
