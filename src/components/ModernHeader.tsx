import { useState, useEffect, useCallback, useRef } from "react";
import { errorMessage, getAccessToken } from "../lib/api/client";
import { activateYear, listYears } from "../lib/api/academic";
import { myNotices, markNoticeRead, inLanguage, timeAgo } from "../lib/api/comms";
import { motion, AnimatePresence } from "motion/react";
import { 
  Bell, 
  User, 
  Settings, 
  LogOut, 
  Menu,
  Check,
  ChevronDown,
  Calendar
} from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { toast } from "sonner";
import { SchoolBadge, useSchoolBrand } from "./brand/SchoolBrand";
import { User as UserType } from "../App";
import AccountSecurity from "./AccountSecurity";

interface ModernHeaderProps {
  currentUser: UserType;
  onLogout: () => void;
  onToggleSidebar: () => void;
  sidebarCollapsed: boolean;
  isMobile: boolean;
  canSetCurrentAcademicYear?: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'success' | 'warning';
}



type AcademicYear = { id: string; label: string; status?: string };

export default function ModernHeader({ 
  currentUser, 
  onLogout, 
  onToggleSidebar, 
  sidebarCollapsed: _sidebarCollapsed,
  isMobile,
  canSetCurrentAcademicYear = true,
}: ModernHeaderProps) {
  const brand = useSchoolBrand();
  useEffect(() => {
    document.title = brand.name ? `${brand.name} · SkoolHaus` : "SkoolHaus";
  }, [brand.name]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [mfaOn, setMfaOn] = useState(!!currentUser.session?.me.mfa_enabled);
  const [showAcademicYear, setShowAcademicYear] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [loadingYears, setLoadingYears] = useState(false);
  const [selectedYearId, setSelectedYearId] = useState<string | null>(null);
  const fetchedOnceRef = useRef(false);
  const getAuthToken = () => getAccessToken() || "";

  const unreadCount = notifications.filter(n => !n.read).length;

  // The person's own notices from the school, refreshed every few minutes
  const loadNotifications = useCallback(async () => {
    try {
      const r = await myNotices();
      setNotifications(
        r.items.slice(0, 15).map((n) => ({
          id: n.id,
          title: inLanguage(n.title),
          message: inLanguage(n.body).slice(0, 140),
          time: timeAgo(n.published_at),
          read: !!n.read_at,
          type: n.needs_ack && !n.acked_at ? "warning" : "info",
        }))
      );
    } catch {
      // The bell stays empty if notices can't be read
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const t = setInterval(() => void loadNotifications(), 180_000);
    const again = () => void loadNotifications();
    window.addEventListener("skoolhaus:notices-changed", again);
    return () => {
      clearInterval(t);
      window.removeEventListener("skoolhaus:notices-changed", again);
    };
  }, [loadNotifications]);

  const markAsRead = (id: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, read: true } : n)
    );
    void markNoticeRead(id).catch(() => undefined);
  };

  const markAllAsRead = () => {
    notifications.filter((n) => !n.read).forEach((n) => void markNoticeRead(n.id).catch(() => undefined));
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

  const getRoleColor = (role: string | number) => {
    switch (role) {
      case 'admin': return 'text-red-600';
      case 'teacher': return 'text-green-600';
      case 'student': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const getRoleLabel = (role: string | number) => {
    switch (role) {
      case 'admin': return 'Administrator';
      case 'teacher': return 'Teacher';
      case 'student': return 'Student';
      default: return 'User';
    }
  };

  const fetchYears = useCallback(async () => {
    if (fetchedOnceRef.current) return;
    const token = getAuthToken();
    if (!token) return;
    try {
      fetchedOnceRef.current = true;
      setLoadingYears(true);
      const list = await listYears();
      const mapped: AcademicYear[] = list.map((y) => ({ id: String(y.id), label: String(y.name), status: y.status }));
      setAcademicYears(mapped);
      const current = list.find((y) => y.status === 'active');
      if (current) {
        setSelectedYearId(String(current.id));
      } else if (mapped.length > 0) {
        setSelectedYearId(mapped[0].id);
      }
    } catch (e) {
      // silent fail
    } finally {
      setLoadingYears(false);
    }
  }, []);

  // initial fetch if token already present
  useEffect(() => { void fetchYears(); }, [fetchYears]);
  // listen for token being set post-login
  useEffect(() => {
    const onTokenSet = () => { if (!fetchedOnceRef.current) void fetchYears(); };
    window.addEventListener('auth:token-set', onTokenSet);
    return () => window.removeEventListener('auth:token-set', onTokenSet);
  }, [fetchYears]);

  const updateCurrentAcademicYear = useCallback(async (newId: string, prevId: string | null) => {
    const token = getAuthToken();
    if (!token) return;
    if (academicYears.find((y) => y.id === newId)?.status === 'active') return;
    try {
      // Only a year in planning can become current; the active year closes when it does.
      await activateYear(newId);
      if (toast) toast.success('Academic year updated');
      try {
        window.dispatchEvent(new CustomEvent('academic-year:changed', { detail: { id: newId } }));
      } catch {}
      fetchedOnceRef.current = false;
      void fetchYears();
    } catch (e: any) {
      if (prevId !== null) setSelectedYearId(prevId);
      if (toast) toast.error(errorMessage(e, 'Failed to update academic year'));
    }
  }, [fetchYears, academicYears]);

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
              <motion.div whileHover={{ scale: 1.05 }} transition={{ type: "spring", stiffness: 400 }} className="animate-logo-bubble-pop">
                <SchoolBadge name={brand.name || "School"} logo={brand.logo} size={36} rounded="xl" />
              </motion.div>
              {!isMobile && (
                <span className="text-xl font-semibold text-gray-900 truncate max-w-[22rem]" title={brand.name}>{brand.name || (brand.ready ? "SkoolHaus" : "")}</span>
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
      onClick={() => !canSetCurrentAcademicYear ? null : setShowAcademicYear(!showAcademicYear)}
      disabled={!canSetCurrentAcademicYear}
                  className="flex items-center space-x-2 px-3 py-2 hover:bg-gray-100 transition-colors rounded-lg"
                >
                  <Calendar className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">
        {academicYears.find(y => y.id === selectedYearId)?.label || 'Select'}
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
          const prev = selectedYearId;
          setSelectedYearId(year.id);
                              setShowAcademicYear(false);
          void updateCurrentAcademicYear(year.id, prev);
                            }}
                            className={`w-full justify-between text-left p-3 hover:bg-gray-100 transition-colors rounded-lg ${
                              selectedYearId === year.id ? 'bg-skoolhaus-light-blue text-skoolhaus-blue' : ''
                            }`}
                          >
                            <span>{year.label}</span>
                            {selectedYearId === year.id && (
                              <Check className="w-4 h-4" />
                            )}
                          </Button>
                        ))}
                        {loadingYears && academicYears.length === 0 && (
                          <div className="px-3 py-2 text-xs text-gray-500">Loading…</div>
                        )}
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
                          <AvatarFallback className="bg-gradient-to-br from-skoolhaus-blue to-skoolhaus-green text-white font-medium">
                            {getUserInitials(currentUser.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900 text-sm">{currentUser.name}</p>
                          <p className={`text-xs font-medium ${getRoleColor(currentUser.role as any)}`}>
                            {getRoleLabel(currentUser.role as any)}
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
                        onClick={() => {
                          setShowProfile(false);
                          setShowAccount(true);
                        }}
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
                            className="text-xs text-skoolhaus-blue hover:text-skoolhaus-navy"
                          >
                            Mark all read
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Notifications List */}
                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 && (
                        <p className="p-6 text-center text-sm text-gray-500">No notices yet</p>
                      )}
                      {notifications.map((notification) => (
                        <motion.div
                          key={notification.id}
                          className={`p-4 border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer transition-colors ${
                            !notification.read ? 'bg-skoolhaus-light-blue/30' : ''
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
                              <div className="w-2 h-2 bg-skoolhaus-blue rounded-full flex-shrink-0 mt-2" />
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
                <AvatarFallback className="bg-gradient-to-br from-skoolhaus-blue to-skoolhaus-green text-white text-sm font-medium">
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

      <AccountSecurity
        open={showAccount}
        onOpenChange={setShowAccount}
        mfaEnabled={mfaOn}
        onMfaChange={(on) => {
          setMfaOn(on);
          if (currentUser.session) currentUser.session.me.mfa_enabled = on;
        }}
      />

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