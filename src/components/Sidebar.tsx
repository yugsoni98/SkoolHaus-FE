import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  LayoutDashboard, 
  Users, 
  UserCheck, 
  CreditCard, 
  School, 
  Calendar, 
  GraduationCap, 
  Clock, 
  BookOpen, 
  Bus, 
  DollarSign, 
  FileText, 
  Settings,
  ChevronRight,
  Menu,
  X
} from "lucide-react";
import { Button } from "./ui/button";

interface SidebarProps {
  activeModule: string;
  onModuleChange: (module: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
}

interface NavigationItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  subItems?: string[];
}

const navigationItems: NavigationItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { 
    id: "students", 
    label: "Students", 
    icon: Users,
    subItems: ["All Students", "Admissions", "Student Records", "Transfers"]
  },
  { 
    id: "hr", 
    label: "HR", 
    icon: UserCheck,
    subItems: ["Staff Directory", "Employee Records", "Recruitment", "Performance"]
  },
  { 
    id: "fee", 
    label: "FEE", 
    icon: CreditCard,
    subItems: ["Fee Structure", "Fee Collection", "Payment History", "Discounts"]
  },
  { 
    id: "classes", 
    label: "Classes & Sections", 
    icon: School,
    subItems: ["Class Management", "Section Allocation", "Subject Assignment"]
  },
  { 
    id: "attendance", 
    label: "Attendance", 
    icon: Calendar,
    subItems: ["Daily Attendance", "Attendance Reports", "Leave Management"]
  },
  { 
    id: "exams", 
    label: "Exams & Results", 
    icon: GraduationCap,
    subItems: ["Exam Schedule", "Result Entry", "Report Cards", "Grade Analysis"]
  },
  { 
    id: "timetable", 
    label: "Timetable", 
    icon: Clock,
    subItems: ["Class Timetable", "Teacher Schedule", "Room Allocation"]
  },
  { 
    id: "library", 
    label: "Library", 
    icon: BookOpen,
    subItems: ["Book Management", "Issue/Return", "Library Reports"]
  },
  { 
    id: "transport", 
    label: "Transport", 
    icon: Bus,
    subItems: ["Route Management", "Vehicle Tracking", "Transport Fees"]
  },
  { 
    id: "payroll", 
    label: "Payroll", 
    icon: DollarSign,
    subItems: ["Salary Processing", "Payslips", "Tax Management", "Allowances"]
  },
  { 
    id: "reports", 
    label: "Reports", 
    icon: FileText,
    subItems: ["Academic Reports", "Financial Reports", "Custom Reports"]
  },
  { 
    id: "settings", 
    label: "Settings", 
    icon: Settings,
    subItems: ["System Config", "User Management", "Backup & Restore"]
  }
];

export default function Sidebar({ 
  activeModule, 
  onModuleChange, 
  isCollapsed, 
  onToggleCollapse, 
  isMobile 
}: SidebarProps) {
  const [expandedItems, setExpandedItems] = useState<string[]>([activeModule]);

  const toggleExpanded = (itemId: string) => {
    setExpandedItems(prev => 
      prev.includes(itemId) 
        ? prev.filter(id => id !== itemId)
        : [...prev, itemId]
    );
  };

  const handleItemClick = (itemId: string) => {
    onModuleChange(itemId);
    
    // On mobile, collapse sidebar after selection
    if (isMobile && !isCollapsed) {
      onToggleCollapse();
    }
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isMobile && !isCollapsed && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={onToggleCollapse}
        />
      )}

      {/* Sidebar */}
      <motion.aside
        className={`fixed left-0 top-16 bottom-0 bg-white border-r border-border z-40 transition-all duration-300 ${
          isCollapsed 
            ? isMobile ? 'w-0 -translate-x-full' : 'w-16' 
            : 'w-64'
        } ${isMobile ? 'shadow-lg' : ''}`}
        initial={false}
        animate={{
          width: isCollapsed ? (isMobile ? 0 : 64) : 256,
          x: isCollapsed && isMobile ? -256 : 0
        }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
      >
        {/* Mobile Close Button */}
        {isMobile && !isCollapsed && (
          <div className="absolute top-4 right-4 md:hidden">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={onToggleCollapse}
              className="p-1"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex flex-col h-full overflow-hidden">
          <div className="flex-1 overflow-y-auto py-4">
            <div className="space-y-1 px-3">
              {navigationItems.map((item) => (
                <div key={item.id}>
                  {/* Main Item */}
                  <motion.div
                    className={`flex items-center justify-between rounded-lg transition-all duration-200 cursor-pointer group ${
                      activeModule === item.id
                        ? 'bg-skoolhaus-light-blue text-skoolhaus-blue'
                        : 'text-skoolhaus-dark-gray hover:bg-skoolhaus-gray hover:text-skoolhaus-navy'
                    }`}
                    onClick={() => {
                      handleItemClick(item.id);
                      if (item.subItems && !isCollapsed) {
                        toggleExpanded(item.id);
                      }
                    }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className={`flex items-center space-x-3 p-3 flex-1 ${isCollapsed ? 'justify-center' : ''}`}>
                      <item.icon className={`w-5 h-5 flex-shrink-0 ${
                        activeModule === item.id ? 'text-skoolhaus-blue' : ''
                      }`} />
                      
                      <AnimatePresence>
                        {!isCollapsed && (
                          <motion.span
                            initial={{ opacity: 0, width: 0 }}
                            animate={{ opacity: 1, width: "auto" }}
                            exit={{ opacity: 0, width: 0 }}
                            transition={{ duration: 0.2 }}
                            className="text-sm font-medium whitespace-nowrap"
                          >
                            {item.label}
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Expand/Collapse Arrow */}
                    {!isCollapsed && item.subItems && (
                      <motion.div
                        className="pr-3"
                        animate={{ rotate: expandedItems.includes(item.id) ? 90 : 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </motion.div>
                    )}
                  </motion.div>

                  {/* Sub Items */}
                  <AnimatePresence>
                    {!isCollapsed && item.subItems && expandedItems.includes(item.id) && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="ml-8 mt-1 space-y-1"
                      >
                        {item.subItems.map((subItem) => (
                          <motion.div
                            key={subItem}
                            className="text-xs text-skoolhaus-dark-gray hover:text-skoolhaus-navy py-2 px-3 rounded cursor-pointer hover:bg-skoolhaus-gray transition-colors duration-200"
                            whileHover={{ x: 4 }}
                            transition={{ type: "spring", stiffness: 300 }}
                          >
                            {subItem}
                          </motion.div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>

          {/* Toggle Button */}
          {!isMobile && (
            <div className="border-t border-border p-3">
              <Button
                variant="ghost"
                onClick={onToggleCollapse}
                className={`w-full ${isCollapsed ? 'px-0' : 'justify-start'}`}
              >
                <Menu className="w-5 h-5" />
                {!isCollapsed && <span className="ml-2 text-sm">Collapse</span>}
              </Button>
            </div>
          )}
        </nav>
      </motion.aside>
    </>
  );
}