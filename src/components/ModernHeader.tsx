import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Bell, 
  User, 
  Settings, 
  LogOut, 
  Menu,
  Check,
  X,
  ChevronDown,
  Calendar
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Avatar, AvatarFallback } from "./ui/avatar";
import logoImage from 'figma:asset/8846fe07339637756c6807ce3f8a4a3c9f7dbf3e.png';
import { User as UserType } from "../App";

interface ModernHeaderProps {
  currentUser: UserType;
  onLogout: () => void;
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
  isMobile: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'success' | 'warning';
}

const mockNotifications: Notification[] = [
  {
    id: "1",
    title: "New Student Enrollment",
    message: "Sarah Wilson has been enrolled in Grade 10-A",
    time: "5 min ago",
    read: false,
    type: "success"
  },
  {
    id: "2", 
    title: "Exam Schedule Updated",
    message: "Mathematics exam moved to December 20th",
    time: "1 hour ago",
    read: false,
    type: "info"
  },
  {
    id: "3",
    title: "Low Attendance Alert",
    message: "Class 8-B attendance below 85% today",
    time: "2 hours ago",
    read: true,
    type: "warning"
  }
];

const academicYears = [
  { id: "2024-25", label: "2024-25", current: true },
  { id: "2023-24", label: "2023-24", current: false },
  { id: "2022-23", label: "2022-23", current: false }
];

export default function ModernHeader({ 
  currentUser, 
  onLogout, 
  onToggleSidebar, 
  sidebarCollapsed, 
  isMobile 
}: ModernHeaderProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showAcademicYear, setShowAcademicYear] = useState(false);
  const [notifications, setNotifications] = useState(mockNotifications);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState("2024-25");

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = (id: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success': return '✅';
      case 'warning': return '⚠️';
      default: return 'ℹ️';
    }
  };

  const getUserInitials = (name: string) => {
    if (!name || typeof name !== 'string') return '';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'text-red-600';
      case 'teacher': return 'text-green-600';
      case 'student': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return 'Administrator';
      case 'teacher': return 'Teacher';
      case 'student': return 'Student';
      default: return 'User';
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-md border-b border-gray-200/80 z-50 h-16">
        <div className="flex items-center justify-between h-full px-4 lg:px-6">
          {/* Left - Logo and Mobile Menu */}
          <div className="flex items-center space-x-4">
            {/* Mobile Menu Button */}
            {isMobile && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleSidebar}
                className="p-2 hover:bg-gray-100 lg:hidden"
              >
                <Menu className="w-5 h-5 text-gray-600" />
              </Button>
            )}

            {/* Logo */}
            <motion.div
              className="flex items-center space-x-3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
            >
              <motion.img 
                src={logoImage} 
                alt="ClassHive Logo" 
                className="h-8 w-auto animate-logo-bubble-pop"
                style={{ background: 'transparent' }}
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 400 }}
              />
              {!isMobile && (
                <span className="text-xl font-semibold text-gray-900">ClassHive</span>
              )}
            </motion.div>
          </div>

          {/* Right - Academic Year, Settings/Logout Combined, Notifications and Profile */}
          <div className="flex items-center space-x-2">
            {/* Academic Year Dropdown */}
            {!isMobile && (
              <div className="relative">
                <Button
                  variant="ghost"
                  onClick={() => setShowAcademicYear(!showAcademicYear)}
                  className="flex items-center space-x-2 px-3 py-2 hover:bg-gray-100 transition-colors rounded-lg"
                >
                  <Calendar className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">
                    AY {selectedAcademicYear}
                  </span>
                  <ChevronDown className="w-4 h-4 text-gray-500" />
                </Button>

                {/* Academic Year Dropdown */}
                <AnimatePresence>
                  {showAcademicYear && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute top-full right-0 mt-2 w-48 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden z-50"
                    >
                      <div className="p-2">
                        {academicYears.map((year) => (
                          <Button
                            key={year.id}
                            variant="ghost"
                            onClick={() => {
                              setSelectedAcademicYear(year.id);
                              setShowAcademicYear(false);
                            }}
                            className={`w-full justify-between text-left p-3 hover:bg-gray-100 transition-colors rounded-lg ${
                              selectedAcademicYear === year.id ? 'bg-classhive-light-blue text-classhive-blue' : ''
                            }`}
                          >
                            <span>Academic Year {year.label}</span>
                            {selectedAcademicYear === year.id && (
                              <Check className="w-4 h-4" />
                            )}
                          </Button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Combined Settings/Logout Button */}
            <div className="relative">
              <Button
                variant="ghost"
                onClick={() => setShowProfile(!showProfile)}
                className="flex items-center space-x-2 px-3 py-2 hover:bg-gray-100 transition-colors rounded-lg"
              >
                <Settings className="w-4 h-4 text-gray-600" />
                {!isMobile && (
                  <LogOut className="w-4 h-4 text-gray-600" />
                )}
              </Button>

              {/* Settings/Logout Dropdown */}
              <AnimatePresence>
                {showProfile && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-full right-0 mt-2 w-56 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden z-50"
                  >
                    {/* Profile Info */}
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center space-x-3">
                        <Avatar className="w-10 h-10 border-2 border-gray-200">
                          <AvatarFallback className="bg-gradient-to-br from-classhive-blue to-classhive-green text-white font-medium">
                            {getUserInitials(currentUser.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{currentUser.name}</p>
                          <p className={`text-xs font-medium ${getRoleColor(currentUser.role)}`}>
                            {getRoleLabel(currentUser.role)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Menu Items */}
                    <div className="p-2">
                      <Button
                        variant="ghost"
                        className="w-full justify-start text-left p-3 hover:bg-gray-100 transition-colors"
                      >
                        <User className="w-4 h-4 mr-3 text-gray-500" />
                        Profile Settings
                      </Button>
                      <Button
                        variant="ghost"
                        className="w-full justify-start text-left p-3 hover:bg-gray-100 transition-colors"
                      >
                        <Settings className="w-4 h-4 mr-3 text-gray-500" />
                        Account Settings
                      </Button>
                      <div className="border-t border-gray-100 my-2" />
                      <Button
                        variant="ghost"
                        onClick={onLogout}
                        className="w-full justify-start text-left p-3 hover:bg-red-50 text-red-600 hover:text-red-700 transition-colors"
                      >
                        <LogOut className="w-4 h-4 mr-3" />
                        Sign out
                      </Button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Notifications */}
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 hover:bg-gray-100 transition-colors"
              >
                <Bell className="w-5 h-5 text-gray-600" />
                {unreadCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-5 h-5 p-0 flex items-center justify-center text-xs bg-red-500 hover:bg-red-500">
                    {unreadCount}
                  </Badge>
                )}
              </Button>

              {/* Notifications Dropdown */}
              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-full right-0 mt-2 w-80 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden z-50"
                  >
                    {/* Header */}
                    <div className="p-4 border-b border-gray-100">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-gray-900">Notifications</h3>
                        {unreadCount > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={markAllAsRead}
                            className="text-xs text-classhive-blue hover:text-classhive-navy"
                          >
                            Mark all read
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Notifications List */}
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.map((notification) => (
                        <motion.div
                          key={notification.id}
                          className={`p-4 border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer transition-colors ${
                            !notification.read ? 'bg-classhive-light-blue/30' : ''
                          }`}
                          onClick={() => markAsRead(notification.id)}
                          whileHover={{ x: 4 }}
                          transition={{ type: "spring", stiffness: 300 }}
                        >
                          <div className="flex items-start space-x-3">
                            <div className="text-lg">
                              {getNotificationIcon(notification.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-gray-900 text-sm">
                                {notification.title}
                              </p>
                              <p className="text-gray-600 text-xs mt-1">
                                {notification.message}
                              </p>
                              <p className="text-gray-400 text-xs mt-1">
                                {notification.time}
                              </p>
                            </div>
                            {!notification.read && (
                              <div className="w-2 h-2 bg-classhive-blue rounded-full flex-shrink-0 mt-2" />
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Avatar (Quick Profile View) */}
            <div className="flex items-center space-x-2">
              <Avatar className="w-8 h-8 border-2 border-gray-200">
                <AvatarFallback className="bg-gradient-to-br from-classhive-blue to-classhive-green text-white text-sm font-medium">
                  {getUserInitials(currentUser?.name || currentUser?.username || '')}
                </AvatarFallback>
              </Avatar>
              {!isMobile && (
                <span className="text-sm font-medium text-gray-700 max-w-24 truncate">
                  {(currentUser?.name || currentUser?.username || '').split(' ')[0]}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Click outside to close dropdowns */}
      {(showNotifications || showProfile || showAcademicYear) && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => {
            setShowNotifications(false);
            setShowProfile(false);
            setShowAcademicYear(false);
          }}
        />
      )}
    </>
  );
}