import { useState, useEffect } from "react";
import LoginForm from "./components/LoginForm";
import PasswordReset from "./components/PasswordReset";
import AcademicYearSetupWizard from "./components/AcademicYearSetupWizard";
import UnifiedDashboard from "./components/UnifiedDashboard";
import { Toaster, toast } from "sonner";
import AnimatedBackground from "./components/AnimatedBackground";
import { permission } from "process";

export interface User {
  username: string;
  role: number;
  name: string;
  id: string;
  isFirstTimeLogin?: boolean;
  hasAcademicYear?: boolean;
  acadmic_year_flag?: number;
  permissions?: any[];
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [showAcademicYearSetup, setShowAcademicYearSetup] = useState(false);

  // On mount, check localStorage for loginResponse and token
  useEffect(() => {
    const loginResponse = localStorage.getItem("loginResponse");
    const authToken = localStorage.getItem("authToken");
    if (loginResponse && authToken) {
      try {
        const resp = JSON.parse(loginResponse);
        if (resp && resp.user) {
          // Persist institute branding for sidebar/header
          if (typeof resp.institute_name !== 'undefined') {
            localStorage.setItem('institute_name', String(resp.institute_name ?? ''));
          }
          if (typeof resp.institute_logo !== 'undefined') {
            localStorage.setItem('institute_logo', String(resp.institute_logo ?? ''));
          }
          setCurrentUser({
            ...resp.user,
            acadmic_year_flag: resp.acadmic_year_flag,
            permissions: resp.permissions || resp.user.permissions || []
          });
          setIsAuthenticated(true);
          // Show password reset if login_flag is 0
          if (resp.user.login_flag === 0) {
            setShowPasswordReset(true);
          }
          // Show academic year setup if acadmic_year_flag is 0 and role is 2
          if (resp.acadmic_year_flag === 0 && resp.user.role === 2) {
            setShowAcademicYearSetup(true);
          }
        }
      } catch (e) {
        // Invalid JSON, clear localStorage
        localStorage.removeItem("loginResponse");
        localStorage.removeItem("authToken");
      }
    }
  }, []);

  // Debug logging for state
  console.log("App State:", {
    isAuthenticated,
    currentUser,
    showPasswordReset,
    showAcademicYearSetup
  });

  // Handle login result from API
  const handleLogin = (loginResult: any) => {
    console.log("handleLogin called with:", loginResult);
    if (!loginResult || !loginResult.user) return false;
    // Save institute branding for use in sidebar/header
    if (typeof loginResult.institute_name !== 'undefined') {
      localStorage.setItem('institute_name', String(loginResult.institute_name ?? ''));
    }
    if (typeof loginResult.institute_logo !== 'undefined') {
      localStorage.setItem('institute_logo', String(loginResult.institute_logo ?? ''));
    }
    setCurrentUser({
      ...loginResult.user,
      acadmic_year_flag: loginResult.acadmic_year_flag,
      permissions: loginResult.permissions || loginResult.user.permissions || []
    });
    setIsAuthenticated(true);
    // Persist login response and token
    localStorage.setItem("loginResponse", JSON.stringify(loginResult));
    if (loginResult.token) {
      localStorage.setItem("authToken", loginResult.token);
      // Notify listeners that the auth token is now available
      try {
        window.dispatchEvent(new Event('auth:token-set'));
      } catch {}
    }
    // Only show password reset if login_flag is 0
    if (loginResult.user.login_flag === 0) {
      setShowPasswordReset(true);
      return true;
    }
    // Only show academic year setup if acadmic_year_flag is 0 and role is 2
    if (loginResult.acadmic_year_flag === 0 && loginResult.user.role === 2) {
      setShowAcademicYearSetup(true);
      return true;
    }
    // If both flags are 1 (or either is 1), go directly to dashboard
    setShowPasswordReset(false);
    setShowAcademicYearSetup(false);
    return true;
  };

  const handleLogout = () => {
    console.log("handleLogout called");
    const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";
    const token = localStorage.getItem("authToken") || "";
    const doCleanup = () => {
      setCurrentUser(null);
      setIsAuthenticated(false);
      setShowPasswordReset(false);
      setShowAcademicYearSetup(false);
      localStorage.removeItem("loginResponse");
      localStorage.removeItem("authToken");
      localStorage.removeItem('institute_name');
      localStorage.removeItem('institute_logo');
    };
    // fire-and-forget logout API if we have config and token
    if (BASE_URL && token) {
      fetch(`${BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token }),
      })
      .then(async (res) => {
        let data: any = undefined;
        try { data = await res.json(); } catch {}
        if (!res.ok) throw new Error(data?.detail || data?.message || 'Logout failed');
        toast.success('Logged out successfully');
      })
      .catch((e) => {
        toast.error(e?.message || 'Logout failed');
      })
      .finally(() => doCleanup());
    } else {
      doCleanup();
    }
  };

  const handlePasswordReset = () => {
    console.log("handlePasswordReset called");
    setShowPasswordReset(false);
    // After password reset, check acadmic_year_flag and role
    if (currentUser && currentUser.acadmic_year_flag === 0 && currentUser.role === 2) {
      setShowAcademicYearSetup(true);
      return;
    }
    // If acadmic_year_flag is 1, go directly to dashboard
    setShowAcademicYearSetup(false);
    if (currentUser) {
      const updatedUser = { ...currentUser, isFirstTimeLogin: false };
      setCurrentUser(updatedUser);
    }
  };

  const handleAcademicYearCreated = () => {
    console.log("handleAcademicYearCreated called");
    setShowAcademicYearSetup(false);
    // After academic year setup, go directly to dashboard
    if (currentUser) {
      const updatedUser = { ...currentUser, hasAcademicYear: true };
      setCurrentUser(updatedUser);
    }
  };

  // Show password reset screen for first-time login
  if (isAuthenticated && currentUser && showPasswordReset) {
    console.log("Showing password reset screen");
    if (window.location.pathname !== "/password-reset") {
      window.history.replaceState({}, "", "/password-reset");
    }
    return (
      <>
        <PasswordReset 
          currentUser={currentUser}
          onPasswordReset={handlePasswordReset}
        />
        <Toaster position="top-right" />
      </>
    );
  }

  // Show academic year setup wizard for admin with no academic year
  if (isAuthenticated && currentUser && showAcademicYearSetup) {
    if (window.location.pathname !== "/academic-year-setup-wizard") {
      window.history.replaceState({}, "", "/academic-year-setup-wizard");
    }
    return (
      <>
        <AcademicYearSetupWizard 
          currentUser={currentUser}
          onAcademicYearCreated={handleAcademicYearCreated}
        />
        <Toaster position="top-right" />
      </>
    );
  }

  // Show unified dashboard for all authenticated users
  if (isAuthenticated && currentUser) {
    // Parse active module from URL
    const path = window.location.pathname;
    const slugToModule = (slug: string) => {
      const map: Record<string, string> = {
        'dashboard': 'dashboard',
        'institute-management': 'Institute Management',
        'role-management': 'Role Management',
  'academic-year': 'Academic Year',
        'students': 'students',
        'teachers': 'teachers',
  'classes': 'School Course',
  'school-course': 'School Course',
        'sections': 'sections',
        'subjects': 'subjects',
        'exams': 'exams',
        'assignments': 'assignments',
        'transport': 'transport',
        'finance': 'finance',
        'payroll': 'payroll',
        'reports': 'reports',
        'timetable': 'timetable',
        'attendance': 'attendance',
        'library': 'library',
        'settings': 'settings',
      };
      return map[slug] || 'dashboard';
    };
    const moduleToSlug = (moduleId: string) => moduleId
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    let activeModule = 'dashboard';
    // Support old /dashboard and new clean /:slug paths
    const dashMatch = path.match(/^\/dashboard(?:\/(.+))?$/);
    if (dashMatch) {
      activeModule = dashMatch[1] ? decodeURIComponent(dashMatch[1]) : 'dashboard';
      // If using old style /dashboard/:module and not on dashboard, normalize to clean slug URL
      if (dashMatch[1]) {
        const normalized = moduleToSlug(activeModule);
        if (normalized && normalized !== 'dashboard') {
          window.history.replaceState({}, '', `/${normalized}`);
        }
      }
    } else {
      const slugMatch = path.match(/^\/(.+)$/);
      if (slugMatch) {
        activeModule = slugToModule(slugMatch[1]);
      }
    }
    return (
      <>
        <UnifiedDashboard 
          currentUser={currentUser} 
          onLogout={handleLogout}
          permissions={currentUser.permissions || []}
          dashboardActiveModule={activeModule}
        />
        <Toaster position="top-right" />
      </>
    );
  }

  // Show login form with animated background
  if (window.location.pathname !== "/") {
    window.history.replaceState({}, "", "/");
  }
  return (
    <>
      <div className="relative min-h-screen overflow-hidden">
        <AnimatedBackground />
        <LoginForm onLogin={handleLogin} />
      </div>
      <Toaster position="top-right" />
    </>
  );
}