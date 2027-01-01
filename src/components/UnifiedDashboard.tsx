import { useState, useEffect } from "react";
import { motion } from "motion/react";
import ModernHeader from "./ModernHeader";
import ModernSidebar from "./ModernSidebar";
import InstituteCards from "./InstituteCards";
import RoleManagement from "./RoleManagement";
import AcademicYearManagement from "./AcademicYearManagement";
import ClassManagement from "./ClassManagement";
import SectionManagement from "./SectionManagement";
import SubjectManagement from "./SubjectManagement";
import StudentManagement from "./StudentManagement";
import StaffManagement from "./StaffManagement";
import GuardianManagement from "./GuardianManagement";
import AdmissionsManagement from "./AdmissionsManagement";
import FeeManagement from "./FeeManagement";
import FeeReports from "./FeeReports";
import AttendanceManagement from "./AttendanceManagement";
import MessagesManagement from "./MessagesManagement";
import ComplianceCenter from "./ComplianceCenter";
import AuditLog from "./AuditLog";
import NoticeInbox from "./NoticeInbox";
import TimetableManagement from "./TimetableManagement";
import ExamManagement from "./ExamManagement";
import SettingsManagement from "./SettingsManagement";
import StaffDashboard from "./StaffDashboard";
import LoadingScreen from "./LoadingScreen";
import FamilyPortal, { type FamilyTab } from "./FamilyPortal";
import TeacherDay from "./TeacherDay";
import { User } from "../App";

interface Permission {
  module_id: string;
  module_name: string;
  sub_modules: any[];
}

interface UnifiedDashboardProps {
  currentUser: User;
  onLogout: () => void;
  permissions: Permission[];
  dashboardActiveModule?: string;
}

// Floating hexagons background component
const FloatingHexagons = () => {
  const hexagons = Array.from({ length: 8 }, (_, i) => ({
    id: i,
    size: Math.random() * 30 + 20,
    x: Math.random() * 100,
    y: Math.random() * 100,
    duration: Math.random() * 20 + 15,
    delay: Math.random() * 5
  }));

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {hexagons.map((hex) => (
        <motion.div
          key={hex.id}
          className="absolute opacity-5"
          style={{
            left: `${hex.x}%`,
            top: `${hex.y}%`,
            width: hex.size,
            height: hex.size
          }}
          animate={{
            y: [-20, 20, -20],
            rotate: [0, 360],
            scale: [1, 1.1, 1]
          }}
          transition={{
            duration: hex.duration,
            repeat: Infinity,
            delay: hex.delay,
            ease: "easeInOut"
          }}
        >
          <svg viewBox="0 0 24 24" className="w-full h-full fill-skoolhaus-blue">
            <polygon points="12,2 22,8.5 22,15.5 12,22 2,15.5 2,8.5" />
          </svg>
        </motion.div>
      ))}
    </div>
  );
};

export default function UnifiedDashboard({ currentUser, onLogout, permissions, dashboardActiveModule }: UnifiedDashboardProps) {
  // Transform permissions to array of module_name strings for sidebar
  const sidebarPermissions = Array.isArray(permissions)
    ? permissions.map((p: any) => p.module_name)
    : [];
  const [isLoading, setIsLoading] = useState(true);
  // Use prop dashboardActiveModule if provided, else default to "dashboard"
  const [activeModule, setActiveModule] = useState<string>(typeof window !== "undefined" && dashboardActiveModule ? dashboardActiveModule : "dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  // Parents and students see their own school instead of the staff dashboard
  const isStaff = (currentUser.session?.me.kind ?? "staff") === "staff";
  const viewer: "parent" | "student" = currentUser.session?.me.kind === "student" ? "student" : "parent";

  // Sync active module when prop changes (e.g., URL updates)
  useEffect(() => {
    if (dashboardActiveModule && dashboardActiveModule !== activeModule) {
      setActiveModule(dashboardActiveModule);
    }
  }, [dashboardActiveModule]);
  
  // Handle browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      const slug = path.startsWith('/dashboard')
        ? decodeURIComponent(path.replace(/^\/dashboard\/?/, '')) || 'dashboard'
        : path.replace(/^\//, '') || 'dashboard';
      const slugMap: Record<string, string> = {
        'dashboard': 'dashboard',
        'institute-management': 'Institute Management',
        'role-management': 'Role Management',
        'academic-year': 'Academic Year',
        'students': 'students',
        'guardians': 'guardians',
        'admissions': 'admissions',
        'messages': 'messages',
        'compliance': 'compliance',
        'audit': 'audit',
        'inbox': 'inbox',
        'teachers': 'teachers',
        'classes': 'School Course',
        'school-course': 'School Course',
        'sections': 'sections',
        'subjects': 'subjects',
        'exams-results': 'exams',
        'assignments': 'assignments',
        'transport': 'transport',
        'fee': 'finance',
        'payroll': 'payroll',
        'reports': 'reports',
        'timetable': 'timetable',
        'attendance': 'attendance',
        'library': 'library',
        'settings': 'settings',
      };
      setActiveModule(slugMap[slug] || 'dashboard');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activeModule]);

  // Check if mobile and set initial sidebar state
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 1024;
      setIsMobile(mobile);
      setSidebarCollapsed(mobile);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Simulate loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  const handleModuleChange = (module: string) => {
    setActiveModule(module);
    // Auto-collapse sidebar on mobile after selection
    if (isMobile) {
      setSidebarCollapsed(true);
    }
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  const renderDashboardContent = () => (
    <div className="relative min-h-screen">
      {/* Background Animation */}
      <FloatingHexagons />
      <StaffDashboard currentUser={currentUser} sidebar={sidebarPermissions} onNavigate={handleModuleChange} />
    </div>
  );

  // Helper to get submodule permissions for a given module
  const getModulePermissions = (moduleKey: string) => {
  if (!permissions || !Array.isArray(permissions)) return [];
  const module = permissions.find((m: any) => m.module_name === moduleKey);
  return module?.sub_modules || [];
};

  return (
    <div className="min-h-screen bg-gray-50/30">
      {/* Modern Header */}
      <ModernHeader 
        currentUser={currentUser}
        onLogout={onLogout}
        onToggleSidebar={toggleSidebar}
        sidebarCollapsed={sidebarCollapsed}
        isMobile={isMobile}
        canSetCurrentAcademicYear={(() => {
          try {
            const mods = getModulePermissions("Academic Year");
            return Array.isArray(mods) && mods.some((m: any) => m?.id === 17 || m?.name === 'Set Current Academic Year');
          } catch { return true; }
        })()}
      />

      {/* Layout Container */}
      <div className="flex">
        {/* Modern Sidebar */}
        <ModernSidebar
          activeModule={activeModule}
          onModuleChange={handleModuleChange}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
          isMobile={isMobile}
          userRole={(currentUser.role)}
          permissions={sidebarPermissions}
        />

        {/* Main Content */}
        <main 
          className={`flex-1 transition-all duration-300 ease-in-out ${
            sidebarCollapsed 
              ? 'ml-0 lg:ml-16' 
              : 'ml-0 lg:ml-64'
          } mt-16`}
        >
          {activeModule === "dashboard" && !isStaff ? (
            <FamilyPortal initialTab="overview" viewer={viewer} onOpenNotices={() => handleModuleChange("inbox")} />
          ) : activeModule === "dashboard" ? (
            renderDashboardContent()
          ) : activeModule === "my_day" ? (
            <TeacherDay onNavigate={handleModuleChange} canTakeRegister={sidebarPermissions.includes("attendance")} canEnterMarks={sidebarPermissions.includes("exams")} />
          ) : activeModule === "my_children" ? (
            <FamilyPortal initialTab="overview" viewer="parent" onOpenNotices={() => handleModuleChange("inbox")} />
          ) : activeModule.startsWith("my_") && !isStaff ? (
            <FamilyPortal initialTab={activeModule.slice(3) as FamilyTab} viewer={viewer} onOpenNotices={() => handleModuleChange("inbox")} />
          ) : activeModule === "Institute Management" ? (
            <InstituteCards sub_modules={getModulePermissions("Institute Management")} />
          ) : activeModule === "Role Management" ? (
            <RoleManagement sub_modules={getModulePermissions("Role Management")} />
          ) : activeModule === "Academic Year" ? (
            <AcademicYearManagement sub_modules={getModulePermissions("Academic Year")} />
          ) : activeModule === "School Course" ? (
            <ClassManagement sub_modules={getModulePermissions("School Course")} />
          ) : activeModule === "Section" ? (
            <SectionManagement sub_modules={getModulePermissions("Section")} />
          ) : activeModule === "Subject" ? (
            <SubjectManagement sub_modules={getModulePermissions("Subject")} />
          ) : activeModule === "students" ? (
            <StudentManagement />
          ) : activeModule === "teachers" ? (
            <StaffManagement sub_modules={getModulePermissions("teachers")} />
          ) : activeModule === "guardians" ? (
            <GuardianManagement sub_modules={getModulePermissions("guardians")} />
          ) : activeModule === "admissions" ? (
            <AdmissionsManagement sub_modules={getModulePermissions("admissions")} />
          ) : activeModule === "finance" ? (
            <FeeManagement sub_modules={getModulePermissions("finance")} />
          ) : activeModule === "reports" ? (
            <FeeReports />
          ) : activeModule === "attendance" ? (
            <AttendanceManagement sub_modules={getModulePermissions("attendance")} />
          ) : activeModule === "messages" ? (
            <MessagesManagement sub_modules={getModulePermissions("messages")} />
          ) : activeModule === "compliance" ? (
            <ComplianceCenter />
          ) : activeModule === "audit" ? (
            <AuditLog />
          ) : activeModule === "inbox" ? (
            <NoticeInbox />
          ) : activeModule === "timetable" ? (
            <TimetableManagement sub_modules={getModulePermissions("timetable")} />
          ) : activeModule === "exams" ? (
            <ExamManagement sub_modules={getModulePermissions("exams")} />
          ) : activeModule === "settings" ? (
            <SettingsManagement session={currentUser.session} />
          ) : (
            // Placeholder for other modules
            <div className="p-6 lg:p-8">
              <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-12 text-center">
                <div className="max-w-md mx-auto">
                  <div className="w-16 h-16 bg-gradient-to-br from-skoolhaus-blue to-skoolhaus-green rounded-2xl flex items-center justify-center mx-auto mb-6">
                    <span className="text-2xl text-white">🚧</span>
                  </div>
                  <h2 className="text-2xl font-semibold text-gray-900 mb-3">
                    {activeModule.charAt(0).toUpperCase() + activeModule.slice(1)} Module
                  </h2>
                  <p className="text-gray-600 mb-6">
                    This module is currently under development and will be available soon.
                  </p>
                  <div className="inline-flex items-center px-4 py-2 bg-skoolhaus-light-blue rounded-full text-sm text-skoolhaus-blue font-medium">
                    Coming Soon
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}