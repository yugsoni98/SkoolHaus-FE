import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  LayoutDashboard, 
  Users, 
  UserCheck, 
  GraduationCap, 
  School, 
  Calendar, 
  ClipboardList, 
  Clock, 
  BookOpen, 
  Bus, 
  DollarSign, 
  BarChart3, 
  Settings,
  ChevronLeft,
  Building2,
  Shield,
  CalendarDays,
  BookOpenCheck,
  Contact,
  ClipboardCheck,
  MessageSquare,
  Bell,
  Grid3x3,
  Sun,
  Home,
  Wallet,
  Award
} from "lucide-react";
import { Button } from "./ui/button";

interface ModernSidebarProps {
  activeModule: string;
  onModuleChange: (module: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
  userRole?: number;
  permissions?: string[]; // Array of permission strings
  instituteName?: string;
  instituteLogo?: string; // base64 or data URL
}

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export default function ModernSidebar({ 
  activeModule, 
  onModuleChange, 
  isCollapsed, 
  onToggleCollapse, 
  isMobile,
  permissions = [],
  instituteName,
  instituteLogo,
}: ModernSidebarProps) {
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const nameToShow = (instituteName || localStorage.getItem('institute_name') || 'Springfield Academy').toString();
  const rawLogo = (instituteLogo || localStorage.getItem('institute_logo') || '').toString();
  const toImageSrc = (val: string) => {
    const s = (val || '').trim();
    if (!s) return '';
    return s.startsWith('data:image') ? s : `data:image/png;base64,${s}`;
  };
  const logoSrc = toImageSrc(rawLogo);
  const toSlug = (label: string) =>
    label
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  // Static navigation items for all modules
  const allNavigationItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "my_day", label: "My Day", icon: Sun },
    { id: "my_fees", label: "Fees", icon: Wallet },
    { id: "my_attendance", label: "Attendance", icon: Calendar },
    { id: "my_timetable", label: "Timetable", icon: Clock },
    { id: "my_results", label: "Results", icon: Award },
    { id: "my_children", label: "My Children", icon: Home },
    { id: "Institute Management", label: "Institute", icon: Building2 },
    { id: "Role Management", label: "Role Management", icon: Shield },
    { id: "Academic Year", label: "Academic Year", icon: CalendarDays },
    { id: "students", label: "Students", icon: Users },
    { id: "guardians", label: "Parents", icon: Contact },
    { id: "admissions", label: "Admissions", icon: ClipboardCheck },
    { id: "teachers", label: "HR", icon: UserCheck },
    { id: "School Course", label: "Classes", icon: BookOpenCheck },
    { id: "Section", label: "Sections", icon: Grid3x3 },
    { id: "Subject", label: "Subjects", icon: BookOpen },
    { id: "exams", label: "Exams & Results", icon: GraduationCap },
    { id: "assignments", label: "Assignments", icon: ClipboardList },
    { id: "transport", label: "Transport", icon: Bus },
    { id: "finance", label: "FEE", icon: DollarSign },
    { id: "payroll", label: "Payroll", icon: BarChart3 },
    { id: "reports", label: "Reports", icon: BarChart3 },
    { id: "timetable", label: "Timetable", icon: Clock },
    { id: "attendance", label: "Attendance", icon: Calendar },
    { id: "messages", label: "Messages", icon: MessageSquare },
    { id: "inbox", label: "Notices", icon: Bell },
    { id: "library", label: "Library", icon: BookOpen },
    { id: "settings", label: "Settings", icon: Settings }
  ];

  // Filter navigation items based on permissions
  const navigationItems = allNavigationItems.filter(item =>
    permissions.includes(item.id)
  );
  const handleItemClick = (itemId: string) => {
    onModuleChange(itemId);
    // Update browser URL to reflect current module and add to history
    if (typeof window !== 'undefined' && window.history) {
      const isDashboard = itemId === 'dashboard';
      const slug = toSlug(itemId);
      const newPath = isDashboard ? '/dashboard' : `/${slug}`;
      window.history.pushState({}, '', newPath);
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isMobile && !isCollapsed && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-30 lg:hidden"
          onClick={onToggleCollapse}
        />
      )}

      {/* Sidebar */}
      <motion.aside
        className={`fixed left-0 top-16 bottom-0 bg-white/95 backdrop-blur-md border-r border-gray-200/80 z-40 transition-all duration-300 ease-in-out ${
          isCollapsed 
            ? isMobile ? 'w-0 -translate-x-full' : 'w-16' 
            : 'w-64'
        } ${isMobile ? 'shadow-xl' : ''}`}
        initial={false}
        animate={{
          width: isCollapsed ? (isMobile ? 0 : 64) : 256,
          x: isCollapsed && isMobile ? -256 : 0
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Institute Branding */}
          <div className="border-b border-gray-200/80 p-4">
            {!isCollapsed ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-3"
              >
                {logoSrc && !logoError ? (
                  <img
                    src={logoSrc}
                    alt="Institute Logo"
                    className="w-10 h-10 rounded-full object-cover border border-gray-200"
                    onError={() => setLogoError(true)}
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center animate-logo-gentle-glow">
                    <School className="w-6 h-6 text-white" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-gray-900 truncate">{nameToShow}</h2>
                  <p className="text-xs text-gray-500 truncate">Excellence in Education</p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-center"
              >
                {logoSrc && !logoError ? (
                  <img
                    src={logoSrc}
                    alt="Institute Logo"
                    className="w-8 h-8 rounded-full object-cover border border-gray-200"
                    onError={() => setLogoError(true)}
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center animate-logo-gentle-glow">
                    <School className="w-5 h-5 text-white" />
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Navigation Items */}
          <nav className="flex-1 overflow-y-auto py-6 px-3">
            <div className="space-y-1">
              {navigationItems.map((item) => (
                <motion.div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => setHoveredItem(item.id)}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  <motion.button
                    onClick={() => handleItemClick(item.id)}
                    className={`w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-200 group relative overflow-hidden ${
                      activeModule === item.id
                        ? 'bg-gradient-to-r from-classhive-blue to-classhive-green text-white shadow-lg'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/80'
                    } ${isCollapsed ? 'justify-center' : ''}`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  >
                    {/* Hover background effect */}
                    {activeModule !== item.id && (
                      <motion.div
                        className="absolute inset-0 bg-gradient-to-r from-classhive-blue/10 to-classhive-green/10 rounded-xl"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ 
                          opacity: hoveredItem === item.id ? 1 : 0,
                          scale: hoveredItem === item.id ? 1 : 0.8
                        }}
                        transition={{ duration: 0.2 }}
                      />
                    )}

                    <div className="relative z-10 flex items-center w-full">
                      <item.icon className={`w-5 h-5 flex-shrink-0 ${
                        activeModule === item.id ? 'text-white' : ''
                      }`} />
                      
                      <AnimatePresence>
                        {!isCollapsed && (
                          <motion.div
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: "auto" }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.2 }}
                            className="flex items-center justify-between flex-1 ml-3"
                          >
                            <span className="font-medium text-sm whitespace-nowrap">
                              {item.label}
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Active indicator */}
                    {activeModule === item.id && (
                      <motion.div
                        className="absolute right-0 top-1/2 w-1 h-6 bg-white rounded-l-full"
                        layoutId="activeIndicator"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      />
                    )}
                  </motion.button>

                  {/* Tooltip for collapsed state */}
                  {isCollapsed && hoveredItem === item.id && !isMobile && (
                    <motion.div
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="absolute left-16 top-1/2 -translate-y-1/2 bg-gray-900 text-white text-sm px-3 py-2 rounded-lg whitespace-nowrap z-50 shadow-lg"
                    >
                      {item.label}
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 border-4 border-transparent border-r-gray-900" />
                    </motion.div>
                  )}
                </motion.div>
              ))}
            </div>
          </nav>

          {/* Collapse Toggle - Desktop Only */}
          {!isMobile && (
            <div className="border-t border-gray-200/80 p-3">
              <Button
                variant="ghost"
                onClick={onToggleCollapse}
                className={`w-full ${isCollapsed ? 'justify-center px-0' : 'justify-start'} hover:bg-gray-100/80 transition-colors`}
              >
                <motion.div
                  animate={{ rotate: isCollapsed ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </motion.div>
                {!isCollapsed && (
                  <span className="ml-2 text-sm text-gray-600">Collapse</span>
                )}
              </Button>
            </div>
          )}
        </div>
      </motion.aside>
    </>
  );
}