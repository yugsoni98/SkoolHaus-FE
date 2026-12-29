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
import NoticeInbox from "./NoticeInbox";
import TimetableManagement from "./TimetableManagement";
import { myTimetable } from "../lib/api/timetable";
import ExamManagement from "./ExamManagement";
import { listPlans, results as examResults } from "../lib/api/exams";
import { daily, isoDay } from "../lib/api/attendance";
import { activeYear } from "../lib/api/academic";
import { monthlyTrend, report, lakhs } from "../lib/api/fees";
import LoadingScreen from "./LoadingScreen";
import FamilyPortal, { type FamilyTab } from "./FamilyPortal";
import TeacherDay from "./TeacherDay";
import { User } from "../App";
import { 
  Users, 
  UserCheck, 
  DollarSign, 
  TrendingUp,
  Calendar,
  GraduationCap,
  AlertTriangle,
  BookOpen,
  MoreHorizontal,
  School,
  Clock,
  CheckSquare,
  Award,
  Bell,
  Target
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";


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

// All metrics from all dashboards combined
type ChangeType = "increase" | "decrease" | "neutral";

const allMetrics: {
  title: string;
  value: string;
  change: string;
  changeType: ChangeType;
  icon: any;
  color: string;
  gradient: string;
  role: string;
}[] = [
  // Admin metrics
  {
    title: "Total Students",
    value: "1,247",
    change: "+12% from last month",
    changeType: "increase",
    icon: Users,
    color: "text-blue-600",
    gradient: "from-blue-500 to-blue-600",
    role: "admin"
  },
  {
    title: "Total Staff",
    value: "89",
    change: "+3 new this month",
    changeType: "increase" as const,
    icon: UserCheck,
    color: "text-green-600",
    gradient: "from-green-500 to-green-600",
    role: "admin"
  },
  {
    title: "Fee Collection",
    value: "₹12.4L",
    change: "+8.5% this month",
    changeType: "increase" as const,
    icon: DollarSign,
    color: "text-emerald-600",
    gradient: "from-emerald-500 to-emerald-600",
    role: "admin"
  },
  {
    title: "Attendance Rate",
    value: "94.5%",
    change: "+2.1% improvement",
    changeType: "increase" as const,
    icon: TrendingUp,
    color: "text-orange-600",
    gradient: "from-orange-500 to-orange-600",
    role: "admin"
  },
  {
    title: "Active Classes",
    value: "52",
    change: "All sessions running",
    changeType: "neutral" as const,
    icon: School,
    color: "text-purple-600",
    gradient: "from-purple-500 to-purple-600",
    role: "admin"
  },
  {
    title: "Pending Tasks",
    value: "18",
    change: "5 high priority",
    changeType: "neutral" as const,
    icon: AlertTriangle,
    color: "text-red-600",
    gradient: "from-red-500 to-red-600",
    role: "admin"
  },
  // Teacher metrics
  {
    title: "My Classes",
    value: "8",
    change: "Today's schedule",
    changeType: "neutral" as const,
    icon: Users,
    color: "text-blue-600",
    gradient: "from-blue-500 to-blue-600",
    role: "teacher"
  },
  {
    title: "Students",
    value: "234",
    change: "Total assigned",
    changeType: "neutral" as const,
    icon: GraduationCap,
    color: "text-green-600",
    gradient: "from-green-500 to-green-600",
    role: "teacher"
  },
  {
    title: "Pending Tasks",
    value: "12",
    change: "5 assignments, 7 tests",
    changeType: "neutral" as const,
    icon: CheckSquare,
    color: "text-orange-600",
    gradient: "from-orange-500 to-orange-600",
    role: "teacher"
  },
  {
    title: "Attendance Rate",
    value: "92.8%",
    change: "This week average",
    changeType: "increase" as const,
    icon: Clock,
    color: "text-purple-600",
    gradient: "from-purple-500 to-purple-600",
    role: "teacher"
  },
  // Student metrics
  {
    title: "Today's Classes",
    value: "6",
    change: "2 completed, 4 upcoming",
    changeType: "neutral" as const,
    icon: Calendar,
    color: "text-blue-600",
    gradient: "from-blue-500 to-blue-600",
    role: "student"
  },
  {
    title: "Attendance",
    value: "92%",
    change: "This month",
    changeType: "increase" as const,
    icon: Clock,
    color: "text-green-600",
    gradient: "from-green-500 to-green-600",
    role: "student"
  },
  {
    title: "Assignments Due",
    value: "4",
    change: "Next 7 days",
    changeType: "neutral" as const,
    icon: CheckSquare,
    color: "text-orange-600",
    gradient: "from-orange-500 to-orange-600",
    role: "student"
  },
  {
    title: "Current GPA",
    value: "3.8",
    change: "+0.2 from last semester",
    changeType: "increase" as const,
    icon: Award,
    color: "text-purple-600",
    gradient: "from-purple-500 to-purple-600",
    role: "student"
  }
];

// Combined chart data
const feeCollectionData = [
  { month: 'Jul', collection: 8.2, target: 10.0 },
  { month: 'Aug', collection: 9.5, target: 10.0 },
  { month: 'Sep', collection: 11.2, target: 10.0 },
  { month: 'Oct', collection: 10.8, target: 10.0 },
  { month: 'Nov', collection: 12.1, target: 10.0 },
  { month: 'Dec', collection: 12.4, target: 10.0 },
];

const attendanceOverviewData = [
  { name: 'Present', value: 1178, color: '#10b981' },
  { name: 'Absent', value: 69, color: '#ef4444' },
];

const weeklyAttendanceData = [
  { day: 'Mon', percentage: 94 },
  { day: 'Tue', percentage: 91 },
  { day: 'Wed', percentage: 96 },
  { day: 'Thu', percentage: 89 },
  { day: 'Fri', percentage: 93 },
];

const subjectPerformance = [
  { subject: 'Math', grade: 85 },
  { subject: 'Physics', grade: 92 },
  { subject: 'Chemistry', grade: 88 },
  { subject: 'English', grade: 91 },
  { subject: 'History', grade: 86 },
  { subject: 'Computer Sci', grade: 94 },
];

const teacherAbsenteeData = [
  { department: 'Mathematics', absent: 2 },
  { department: 'Science', absent: 1 },
  { department: 'English', absent: 3 },
  { department: 'History', absent: 0 },
  { department: 'Physical Ed', absent: 1 },
];

// Combined events, announcements, and tasks
const upcomingEvents = [
  { id: 1, title: "Parent-Teacher Meeting", date: "Dec 20, 2024", type: "meeting", priority: "high" },
  { id: 2, title: "Mathematics Olympiad", date: "Dec 22, 2024", type: "competition", priority: "medium" },
  { id: 3, title: "Winter Break Begins", date: "Dec 25, 2024", type: "holiday", priority: "low" },
  { id: 4, title: "Science Fair", date: "Jan 15, 2025", type: "event", priority: "high" },
];

const todaysTimetable = [
  { id: 1, time: "09:00 - 09:45", subject: "Mathematics", class: "10-A", room: "Room 201", status: "completed", teacher: "Prof. Michael Chen" },
  { id: 2, time: "10:00 - 10:45", subject: "Mathematics", class: "10-B", room: "Room 201", status: "completed", teacher: "Prof. Michael Chen" },
  { id: 3, time: "11:15 - 12:00", subject: "Algebra", class: "11-A", room: "Room 201", status: "current", teacher: "Prof. Michael Chen" },
  { id: 4, time: "12:15 - 13:00", subject: "Statistics", class: "12-A", room: "Room 201", status: "upcoming", teacher: "Prof. Michael Chen" },
  { id: 5, time: "14:00 - 14:45", subject: "Mathematics", class: "9-C", room: "Room 201", status: "upcoming", teacher: "Prof. Michael Chen" },
  { id: 6, time: "15:00 - 15:45", subject: "Remedial Class", class: "Mixed", room: "Room 201", status: "upcoming", teacher: "Prof. Michael Chen" },
];

const announcements = [
  { id: 1, title: "Staff Meeting Tomorrow", content: "Please attend the monthly staff meeting at 3 PM in the conference room.", time: "2 hours ago", priority: "high" },
  { id: 2, title: "New Assessment Guidelines", content: "Updated assessment criteria have been uploaded to the portal.", time: "5 hours ago", priority: "medium" },
  { id: 3, title: "Sports Day Preparation", content: "All teachers requested to coordinate with respective class teams.", time: "1 day ago", priority: "low" },
  { id: 4, title: "Science Fair Registration", content: "Register for the annual science fair by December 25th. Submit your project proposals online.", time: "3 hours ago", priority: "high" },
  { id: 5, title: "Library Books Return", content: "Please return all borrowed books before winter break begins.", time: "1 day ago", priority: "medium" },
];

const pendingEvaluations = [
  { id: 1, title: "Chapter 5 Quiz", class: "10-A", subject: "Mathematics", dueDate: "Dec 20", submitted: 28, total: 32 },
  { id: 2, title: "Algebra Assignment", class: "11-A", subject: "Mathematics", dueDate: "Dec 22", submitted: 22, total: 29 },
  { id: 3, title: "Statistics Project", class: "12-A", subject: "Mathematics", dueDate: "Dec 25", submitted: 15, total: 25 },
  { id: 4, title: "Geometry Test", class: "9-C", subject: "Mathematics", dueDate: "Dec 18", submitted: 24, total: 27 },
];

const upcomingTasks = [
  { id: 1, title: "Physics Lab Report", subject: "Physics", dueDate: "Dec 20", type: "assignment", priority: "high" },
  { id: 2, title: "Mathematics Final Exam", subject: "Mathematics", dueDate: "Dec 22", type: "exam", priority: "high" },
  { id: 3, title: "History Essay", subject: "History", dueDate: "Dec 24", type: "assignment", priority: "medium" },
  { id: 4, title: "Chemistry Quiz", subject: "Chemistry", dueDate: "Dec 26", type: "quiz", priority: "medium" },
  { id: 5, title: "English Presentation", subject: "English", dueDate: "Dec 28", type: "presentation", priority: "low" },
];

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
  // Real fee figures when the fees module is on and this person can read fee reports
  const [feeTrend, setFeeTrend] = useState(feeCollectionData);
  const [feeMetric, setFeeMetric] = useState<{ value: string; change: string } | null>(null);
  const canSeeFees = sidebarPermissions.includes("reports");
  // Parents and students see their own school instead of the staff dashboard
  const isStaff = (currentUser.session?.me.kind ?? "staff") === "staff";
  const viewer: "parent" | "student" = currentUser.session?.me.kind === "student" ? "student" : "parent";

  useEffect(() => {
    if (!canSeeFees) return;
    let cancelled = false;
    (async () => {
      try {
        const now = new Date();
        const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const [trend, month] = await Promise.all([
          monthlyTrend(6),
          report("collection", { start: iso(new Date(now.getFullYear(), now.getMonth(), 1)), end: iso(now) }),
        ]);
        if (cancelled) return;
        const net = month.header.findIndex((h) => h.toLowerCase() === "net");
        const total = month.rows.find((r) => /^total/i.test(r[0] || ""));
        const paise = total && net >= 0 ? Math.round(parseFloat(total[net] || "0") * 100) : 0;
        const last = trend[trend.length - 2]?.collection || 0;
        const thisMonth = paise / 100 / 100000;
        const change = last > 0 ? `${thisMonth >= last ? "+" : ""}${(((thisMonth - last) / last) * 100).toFixed(1)}% on last month` : "Collected this month";
        setFeeTrend(trend);
        setFeeMetric({ value: lakhs(paise), change });
      } catch {
        // Keep the sample figures if fees can't be read
      }
    })();
    return () => { cancelled = true; };
  }, [canSeeFees]);

  // Real attendance when the attendance module is on
  const [attendanceToday, setAttendanceToday] = useState(attendanceOverviewData);
  const [attendanceWeek, setAttendanceWeek] = useState(weeklyAttendanceData);
  const [attendanceMetric, setAttendanceMetric] = useState<{ value: string; change: string } | null>(null);
  const canSeeAttendance = sidebarPermissions.includes("attendance");

  useEffect(() => {
    if (!canSeeAttendance) return;
    let cancelled = false;
    (async () => {
      try {
        const year = await activeYear();
        if (!year) return;
        const now = new Date();
        const r = await daily(year.id, isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13)), isoDay(now));
        if (cancelled) return;
        const byDate = new Map(r.items.map((d) => [d.date, d]));
        const week: { day: string; percentage: number }[] = [];
        for (let back = 13; back >= 0 && week.length < 14; back--) {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
          const row = byDate.get(isoDay(d));
          if (row && row.percent !== null) week.push({ day: d.toLocaleString("en-IN", { weekday: "short" }), percentage: row.percent });
        }
        setAttendanceWeek(week.slice(-5));
        const today = byDate.get(isoDay(now));
        if (today) {
          setAttendanceToday([
            { name: "Present", value: today.present + today.late + today.on_duty + today.half_day, color: "#10b981" },
            { name: "Absent", value: today.absent, color: "#ef4444" },
            ...(today.leave ? [{ name: "On leave", value: today.leave, color: "#8b5cf6" }] : []),
          ]);
        } else {
          setAttendanceToday([{ name: "Not taken yet", value: 1, color: "#e5e7eb" }]);
        }
        const last = week[week.length - 1];
        setAttendanceMetric({
          value: today?.percent != null ? `${today.percent}%` : last ? `${last.percentage}%` : "-",
          change: today ? `${today.sections_taken} of ${r.sections} sections taken today` : `No register taken today, ${r.sections} sections`,
        });
      } catch {
        // Keep the sample figures if attendance can't be read
      }
    })();
    return () => { cancelled = true; };
  }, [canSeeAttendance]);

  // Today's periods for a teacher, from the published timetable
  const [todaySlots, setTodaySlots] = useState(todaysTimetable);
  const canSeeTimetable = sidebarPermissions.includes("timetable");

  useEffect(() => {
    if (!canSeeTimetable) return;
    let cancelled = false;
    myTimetable()
      .then((r) => {
        if (cancelled || !r.teaching) return;
        const t = r.teaching;
        const day = (new Date(r.date).getDay() + 6) % 7;
        const now = new Date();
        const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const rows = [...t.slots, ...(t.covering || [])]
          .filter((s) => s.day === day)
          .sort((a, b) => a.period - b.period)
          .map((s, i) => {
            const p = t.periods.find((x) => x.n === s.period);
            const status = !p ? "upcoming" : hm >= p.end ? "completed" : hm >= p.start ? "current" : "upcoming";
            return {
              id: i + 1,
              time: p ? `${p.start} - ${p.end}` : `Period ${s.period}`,
              subject: s.subject,
              class: s.section,
              room: `Period ${s.period}`,
              status,
              teacher: currentUser?.name || "",
            };
          });
        setTodaySlots(rows);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSeeTimetable]);

  // Average result by subject, from the latest exam plan with results
  const [subjectScores, setSubjectScores] = useState(subjectPerformance);
  const canSeeExams = sidebarPermissions.includes("exams");

  useEffect(() => {
    if (!canSeeExams) return;
    let cancelled = false;
    (async () => {
      try {
        const year = await activeYear();
        if (!year) return;
        const plans = await listPlans(year.id);
        for (const p of plans) {
          const rows = await examResults(p.id);
          const sum = new Map<string, { total: number; n: number }>();
          for (const r of rows) for (const s of r.subjects) {
            if (s.percent === null) continue;
            const v = sum.get(s.subject) || { total: 0, n: 0 };
            v.total += Number(s.percent);
            v.n += 1;
            sum.set(s.subject, v);
          }
          if (sum.size) {
            if (!cancelled) setSubjectScores(Array.from(sum.entries()).map(([subject, v]) => ({ subject, grade: Math.round(v.total / v.n) })));
            return;
          }
        }
      } catch {
        // Keep the sample chart if results can't be read
      }
    })();
    return () => { cancelled = true; };
  }, [canSeeExams]);

  const metrics = allMetrics.map((m) =>
    m.title === "Fee Collection" && feeMetric ? { ...m, value: feeMetric.value, change: feeMetric.change }
      : m.title === "Attendance Rate" && m.role === "admin" && attendanceMetric ? { ...m, value: attendanceMetric.value, change: attendanceMetric.change }
      : m
  );
  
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

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  const getCurrentDate = () => {
    return new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getTimeStatus = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800 border-green-200';
      case 'current': return 'bg-blue-100 text-blue-800 border-blue-200 animate-pulse';
      case 'upcoming': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getTaskTypeIcon = (type: string) => {
    switch (type) {
      case 'exam': return '📝';
      case 'assignment': return '📄';
      case 'quiz': return '❓';
      case 'presentation': return '🎤';
      default: return '📋';
    }
  };

  if (isLoading) {
    return <LoadingScreen />;
  }

  const renderDashboardContent = () => (
    <div className="relative min-h-screen">
      {/* Background Animation */}
      <FloatingHexagons />
      
      {/* Dashboard Content */}
      <div className="relative z-10 p-6 lg:p-8 space-y-8">
        {/* Welcome Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-semibold text-gray-900 mb-2">
            {getTimeGreeting()}, {currentUser.name}!
          </h1>
          <p className="text-gray-600">{getCurrentDate()} • Unified Dashboard (All Roles)</p>
        </motion.div>

        {/* All Metrics Cards - Show Everything */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-6"
        >
          {metrics.map((metric, index) => (
            <motion.div
              key={`${metric.title}-${metric.role}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 * index }}
              whileHover={{ y: -8, transition: { type: "spring", stiffness: 300 } }}
            >
              <Card className="relative overflow-hidden border-0 shadow-sm hover:shadow-xl transition-all duration-300 bg-white/80 backdrop-blur-sm rounded-3xl">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-2xl bg-gradient-to-br ${metric.gradient} shadow-lg`}>
                      <metric.icon className="w-6 h-6 text-white" />
                    </div>
                    <Badge variant="outline" className="text-xs capitalize">
                      {metric.role}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-2xl font-semibold text-gray-900 mb-1">
                      {metric.value}
                    </p>
                    <p className="text-sm font-medium text-gray-600 mb-2">
                      {metric.title}
                    </p>
                    <p className={`text-xs ${
                      metric.changeType === 'increase' ? 'text-green-600' :
                      metric.changeType === 'decrease' ? 'text-red-600' :
                      'text-gray-500'
                    }`}>
                      {metric.change}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* Fee Collection Graph */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="xl:col-span-2"
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Fee Collection Trend</span>
                  <Button variant="ghost" size="sm">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={feeTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: 'none', 
                        borderRadius: '12px', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)' 
                      }} 
                    />
                    <Legend />
                    <Bar 
                      dataKey="collection" 
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                      name="Collection (₹L)"
                    />
                    <Bar 
                      dataKey="target" 
                      fill="#e5e7eb"
                      radius={[4, 4, 0, 0]}
                      name={feeMetric ? "Due (₹L)" : "Target (₹L)"}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Attendance Overview */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle>Today's Attendance</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={attendanceToday}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {attendanceToday.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Today's Timetable and Announcements */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Today's Timetable */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="lg:col-span-2"
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Today's Timetable</span>
                  <Button variant="ghost" size="sm">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {todaySlots.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-6">No periods for you today</p>
                )}
                {todaySlots.map((slot, index) => (
                  <motion.div
                    key={slot.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 * index }}
                    className={`p-4 rounded-xl border ${getTimeStatus(slot.status)} transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <span className="font-medium text-gray-900">{slot.subject}</span>
                          <Badge variant="outline" className="text-xs">
                            {slot.class}
                          </Badge>
                          {slot.status === 'current' && (
                            <Badge className="bg-blue-100 text-blue-800 text-xs">Now</Badge>
                          )}
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div>👨‍🏫 {slot.teacher}</div>
                          <div className="flex items-center space-x-4">
                            <span>🕒 {slot.time}</span>
                            <span>📍 {slot.room}</span>
                          </div>
                        </div>
                      </div>
                      {slot.status === 'current' && (
                        <div className="text-blue-600 font-medium text-sm">In Progress</div>
                      )}
                      {slot.status === 'completed' && (
                        <div className="text-green-600 font-medium text-sm">Completed</div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </CardContent>
            </Card>
          </motion.div>

          {/* Announcements */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 1.0 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5 text-skoolhaus-blue" />
                  <span>Announcements</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {announcements.slice(0, 4).map((announcement, index) => (
                  <motion.div
                    key={announcement.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 * index }}
                    className="p-3 rounded-xl hover:bg-gray-50/80 transition-colors cursor-pointer border border-gray-100"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium text-gray-900 text-sm">{announcement.title}</h4>
                      <Badge className={`text-xs ${getPriorityColor(announcement.priority)}`}>
                        {announcement.priority}
                      </Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-2">{announcement.content}</p>
                    <p className="text-xs text-gray-400">{announcement.time}</p>
                  </motion.div>
                ))}
                <Button variant="ghost" className="w-full mt-4 text-skoolhaus-blue hover:text-skoolhaus-navy">
                  View All Announcements
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Additional Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {/* Weekly Attendance Chart */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.2 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle>Weekly Attendance Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={attendanceWeek}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="day" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} domain={[80, 100]} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: 'none', 
                        borderRadius: '12px', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)' 
                      }} 
                    />
                    <Line 
                      type="monotone" 
                      dataKey="percentage" 
                      stroke="#3b82f6" 
                      strokeWidth={3}
                      dot={{ fill: "#3b82f6", strokeWidth: 2, r: 6 }}
                      activeDot={{ r: 8 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Teacher Absentee Report */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.4 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle>Teacher Absentee Report</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={teacherAbsenteeData} layout="horizontal">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis type="number" stroke="#64748b" fontSize={12} />
                    <YAxis dataKey="department" type="category" stroke="#64748b" fontSize={12} width={80} />
                    <Tooltip />
                    <Bar dataKey="absent" fill="#ef4444" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>

          {/* Subject Performance */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.6 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <GraduationCap className="w-5 h-5 text-skoolhaus-purple" />
                  <span>Subject Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={subjectScores}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="subject" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'white', 
                        border: 'none', 
                        borderRadius: '12px', 
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)' 
                      }} 
                    />
                    <Bar 
                      dataKey="grade" 
                      fill="url(#performanceGradient)"
                      radius={[4, 4, 0, 0]}
                    />
                    <defs>
                      <linearGradient id="performanceGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={1}/>
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.6}/>
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Tasks and Events */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upcoming Events */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 1.8 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle>Upcoming Events</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {upcomingEvents.map((event, index) => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 * index }}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50/80 transition-colors cursor-pointer"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 text-sm">{event.title}</p>
                      <p className="text-xs text-gray-600">{event.date}</p>
                    </div>
                    <Badge className={`text-xs ${getPriorityColor(event.priority)}`}>
                      {event.priority}
                    </Badge>
                  </motion.div>
                ))}
                <Button variant="ghost" className="w-full mt-4 text-skoolhaus-blue hover:text-skoolhaus-navy">
                  View All Events
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Upcoming Tasks */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 2.0 }}
          >
            <Card className="border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="w-5 h-5 text-skoolhaus-orange" />
                  <span>Upcoming Tasks</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 max-h-80 overflow-y-auto">
                {upcomingTasks.map((task, index) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 * index }}
                    className="p-3 rounded-xl hover:bg-gray-50/80 transition-colors cursor-pointer border border-gray-100"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm">{getTaskTypeIcon(task.type)}</span>
                        <h4 className="font-medium text-gray-900 text-sm">{task.title}</h4>
                      </div>
                      <Badge className={`text-xs ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-gray-600">
                      <span>{task.subject}</span>
                      <span>Due: {task.dueDate}</span>
                    </div>
                  </motion.div>
                ))}
                <Button variant="ghost" className="w-full mt-4 text-skoolhaus-blue hover:text-skoolhaus-navy">
                  View All Tasks
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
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
          ) : activeModule === "inbox" ? (
            <NoticeInbox />
          ) : activeModule === "timetable" ? (
            <TimetableManagement sub_modules={getModulePermissions("timetable")} />
          ) : activeModule === "exams" ? (
            <ExamManagement sub_modules={getModulePermissions("exams")} />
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