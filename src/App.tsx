import { useState, useEffect } from "react";
import LoginForm from "./components/LoginForm";
import PasswordReset from "./components/PasswordReset";
import AcademicYearSetupWizard from "./components/AcademicYearSetupWizard";
import UnifiedDashboard from "./components/UnifiedDashboard";
import OpsConsole from "./components/OpsConsole";
import { Toaster, toast } from "sonner";
import AnimatedBackground from "./components/AnimatedBackground";
import LoadingScreen from "./components/LoadingScreen";
import { errorMessage, onSignedOut, refreshSession } from "./lib/api/client";
import { isSetupRequired, signOut } from "./lib/api/auth";
import { LegacyUser, loadSession, schoolName, toLegacyUser } from "./lib/api/session";

export interface User {
  username: string;
  role: number;
  name: string;
  id: string;
  isFirstTimeLogin?: boolean;
  hasAcademicYear?: boolean;
  acadmic_year_flag?: number;
  permissions?: any[];
  session?: LegacyUser["session"];
}

// The SkoolHaus team's console has its own sign-in at /ops; schools never see it.
export default function App() {
  if (typeof window !== "undefined" && /^\/ops(\/|$)/.test(window.location.pathname)) return <OpsConsole />;
  return <SchoolApp />;
}

function SchoolApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [showAcademicYearSetup, setShowAcademicYearSetup] = useState(false);

  const [booting, setBooting] = useState(true);
  // Signed in, but the role needs an authenticator app before anything else
  const [needsSetup, setNeedsSetup] = useState(false);

  const clearUserState = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
    setShowPasswordReset(false);
    setShowAcademicYearSetup(false);
    setNeedsSetup(false);
    localStorage.removeItem("loginResponse");
    localStorage.removeItem("authToken");
    localStorage.removeItem('institute_name');
    localStorage.removeItem('institute_logo');
  };

  // On mount, sign back in from the refresh cookie the backend set at sign-in.
  useEffect(() => {
    let cancelled = false;
    const stop = onSignedOut(() => clearUserState());
    (async () => {
      try {
        if (await refreshSession()) {
          const user = toLegacyUser(await loadSession());
          if (!cancelled) handleLogin(user);
        }
      } catch (err) {
        // Not signed in: show the login form, or the authenticator setup if that is all that's left.
        if (!cancelled && isSetupRequired(err)) setNeedsSetup(true);
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  // Handle a signed-in user from the login form or the refresh above
  const handleLogin = (user: LegacyUser) => {
    if (!user) return false;
    setNeedsSetup(false);
    // School name for the sidebar and header, as before
    localStorage.setItem('institute_name', schoolName(user.session.school));
    localStorage.setItem('institute_logo', '');
    setCurrentUser({ ...user, permissions: user.permissions });
    setIsAuthenticated(true);
    try {
      window.dispatchEvent(new Event('auth:token-set'));
    } catch { }
    // Set up the academic year first when the school has none and this person can make one
    if (user.acadmic_year_flag === 0) {
      setShowAcademicYearSetup(true);
      return true;
    }
    setShowPasswordReset(false);
    setShowAcademicYearSetup(false);
    return true;
  };

  const handleLogout = () => {
    signOut()
      .then(() => toast.success('Logged out successfully'))
      .catch((e) => toast.error(errorMessage(e, 'Logout failed')))
      .finally(() => clearUserState());
  };

  const handlePasswordReset = () => {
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
        'guardians': 'guardians',
        'admissions': 'admissions',
        'messages': 'messages',
        'compliance': 'compliance',
        'audit': 'audit',
        'inbox': 'inbox',
        'my-day': 'my_day',
        'my-children': 'my_children',
        'my-fees': 'my_fees',
        'my-attendance': 'my_attendance',
        'my-timetable': 'my_timetable',
        'my-results': 'my_results',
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

  // Checking the refresh cookie on first load
  if (booting) {
    return <LoadingScreen />;
  }

  // Show login form with animated background
  if (window.location.pathname !== "/") {
    window.history.replaceState({}, "", "/");
  }
  return (
    <>
      <div className="relative min-h-screen overflow-hidden">
        <AnimatedBackground />
        <LoginForm onLogin={handleLogin} startWithSetup={needsSetup} />
      </div>
      <Toaster position="top-right" />
    </>
  );
}