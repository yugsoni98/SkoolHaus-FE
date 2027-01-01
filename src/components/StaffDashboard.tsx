import { useCallback, useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Users,
  UserCheck,
  IndianRupee,
  TrendingUp,
  Calendar,
  GraduationCap,
  School,
  CheckSquare,
  Bell,
  Inbox,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { dashboardSummary, type DashboardSummary, type PendingKey } from "../lib/api/dashboard";
import { monthlyTrend, lakhs } from "../lib/api/fees";
import { daily, isoDay } from "../lib/api/attendance";
import { myTimetable, periodsFor } from "../lib/api/timetable";
import { listPlans, results as examResults } from "../lib/api/exams";
import { myNotices, inLanguage, timeAgo, type Notice } from "../lib/api/comms";
import { schoolName } from "../lib/api/session";
import { User } from "../App";

interface Props {
  currentUser: User;
  /** The sidebar's module keys this person has. */
  sidebar: string[];
  onNavigate: (module: string) => void;
}

/** A part of the dashboard: still loading, failed, or loaded (possibly empty). */
type Part<T> = { state: "loading" } | { state: "error" } | { state: "ok"; data: T };
const loading = { state: "loading" } as const;

const PENDING: Record<PendingKey, { label: (n: number) => string; module: string }> = {
  leave: { label: (n) => `${n} leave request${n === 1 ? "" : "s"} to decide`, module: "attendance" },
  applications: { label: (n) => `${n} admission application${n === 1 ? "" : "s"} to review`, module: "admissions" },
  mark_sheets: { label: (n) => `${n} mark sheet${n === 1 ? "" : "s"} to approve`, module: "exams" },
  concessions: { label: (n) => `${n} fee concession${n === 1 ? "" : "s"} to approve`, module: "finance" },
  fee_structures: { label: (n) => `${n} fee structure${n === 1 ? "" : "s"} waiting for approval`, module: "finance" },
  data_requests: { label: (n) => `${n} family data request${n === 1 ? "" : "s"} to answer`, module: "compliance" },
};

const cardClass = "border-0 shadow-sm bg-white/80 backdrop-blur-sm rounded-3xl";

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-gray-500 text-center py-10">{children}</p>;
}

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="text-center py-10 space-y-3">
      <p className="text-sm text-red-600">Couldn't load this.</p>
      <Button variant="outline" size="sm" className="rounded-xl" onClick={onRetry}>
        <RefreshCw className="w-4 h-4 mr-2" />
        Try again
      </Button>
    </div>
  );
}

function Loading() {
  return <div className="h-40 rounded-2xl bg-gray-100/70 animate-pulse" />;
}

function useLoad<T>(load: (() => Promise<T>) | null, deps: unknown[]): [Part<T> | null, () => void] {
  const [part, setPart] = useState<Part<T> | null>(load ? loading : null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!load) {
      setPart(null);
      return;
    }
    let cancelled = false;
    setPart(loading);
    load()
      .then((data) => !cancelled && setPart({ state: "ok", data }))
      .catch(() => !cancelled && setPart({ state: "error" }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return [part, useCallback(() => setTick((t) => t + 1), [])];
}

function dateRange(from: string, to: string): string {
  const f = new Date(from);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  if (from === to) return f.toLocaleDateString("en-IN", { weekday: "short", ...opts });
  return `${f.toLocaleDateString("en-IN", opts)} to ${new Date(to).toLocaleDateString("en-IN", opts)}`;
}

export default function StaffDashboard({ currentUser, sidebar, onNavigate }: Props) {
  const school = currentUser.session?.school ?? null;
  const [summary, retrySummary] = useLoad<DashboardSummary>(school ? dashboardSummary : null, [school?.id]);
  const s = summary?.state === "ok" ? summary.data : null;
  const on = (m: string) => !!s?.modules.includes(m);

  const [trend, retryTrend] = useLoad(s?.fees ? () => monthlyTrend(6) : null, [s?.school_id, !!s?.fees]);

  const canAttendance = on("attendance") && sidebar.includes("attendance") && !!s?.year;
  const [attendance, retryAttendance] = useLoad(
    canAttendance && s?.year
      ? async () => {
          const now = new Date();
          const r = await daily(s.year!.id, isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13)), isoDay(now));
          const byDate = new Map(r.items.map((d) => [d.date, d]));
          const week: { day: string; percentage: number }[] = [];
          for (let back = 13; back >= 0; back--) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
            const row = byDate.get(isoDay(d));
            if (row && row.percent !== null) week.push({ day: d.toLocaleString("en-IN", { weekday: "short" }), percentage: row.percent });
          }
          const today = byDate.get(isoDay(now)) || null;
          return { week: week.slice(-5), today, sections: r.sections };
        }
      : null,
    [s?.year?.id, canAttendance],
  );

  const [periods] = useLoad(
    on("timetable") && sidebar.includes("timetable")
      ? async () => {
          const r = await myTimetable();
          if (!r.teaching) return null;
          const t = r.teaching;
          const day = (new Date(r.date).getDay() + 6) % 7;
          const now = new Date();
          const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
          return [...t.slots, ...(t.covering || [])]
            .filter((x) => x.day === day)
            .sort((a, b) => a.period - b.period)
            .map((x, i) => {
              const p = periodsFor(t, day).find((y) => y.n === x.period);
              const status = !p ? "upcoming" : hm >= p.end ? "completed" : hm >= p.start ? "current" : "upcoming";
              return { id: i + 1, time: p ? `${p.start} - ${p.end}` : `Period ${x.period}`, subject: x.subject, section: x.section, period: x.period, status };
            });
        }
      : null,
    [s?.school_id, on("timetable")],
  );

  const [scores, retryScores] = useLoad(
    on("exams") && sidebar.includes("exams") && s?.year
      ? async () => {
          for (const p of await listPlans(s.year!.id)) {
            const rows = await examResults(p.id);
            const sum = new Map<string, { total: number; n: number }>();
            for (const r of rows)
              for (const x of r.subjects) {
                if (x.percent === null) continue;
                const v = sum.get(x.subject) || { total: 0, n: 0 };
                v.total += Number(x.percent);
                v.n += 1;
                sum.set(x.subject, v);
              }
            if (sum.size) return { plan: p.name, rows: Array.from(sum, ([subject, v]) => ({ subject, grade: Math.round(v.total / v.n) })) };
          }
          return null;
        }
      : null,
    [s?.year?.id, on("exams")],
  );

  const [notices, retryNotices] = useLoad<Notice[]>(
    on("comms") ? async () => (await myNotices()).items.filter((n) => n.status === "published").slice(0, 4) : null,
    [s?.school_id, on("comms")],
  );

  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  })();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  // Stat cards: only real figures, each only when the school and the person have it
  const stats: { title: string; value: string; note: string; icon: typeof Users; gradient: string; to?: string }[] = [];
  if (s?.students) {
    const st = s.students;
    stats.push({
      title: st.scope === "school" ? "Students" : "My students",
      value: st.enrolled.toLocaleString("en-IN"),
      note:
        st.scope === "school"
          ? st.enrolled === 0
            ? "No students yet"
            : st.joined_this_month
              ? `${st.joined_this_month} joined this month`
              : "None joined this month"
          : st.sections
            ? `In your ${st.sections} section${st.sections === 1 ? "" : "s"}`
            : "No sections assigned to you",
      icon: Users,
      gradient: "from-blue-500 to-blue-600",
      to: "students",
    });
  }
  if (s?.staff) {
    stats.push({
      title: "Staff",
      value: s.staff.active.toLocaleString("en-IN"),
      note: s.staff.active === 0 ? "No staff added yet" : s.staff.joined_this_month ? `${s.staff.joined_this_month} joined this month` : "None joined this month",
      icon: UserCheck,
      gradient: "from-green-500 to-green-600",
      to: "teachers",
    });
  }
  if (s?.classes) {
    stats.push({
      title: "Classes",
      value: String(s.classes.classes),
      note: !s.year ? "No active academic year" : s.classes.classes === 0 ? `No classes in ${s.year.name} yet` : `${s.classes.sections} sections in ${s.year.name}`,
      icon: School,
      gradient: "from-purple-500 to-purple-600",
      to: "School Course",
    });
  }
  if (s?.fees) {
    const now = s.fees.collected_this_month;
    const last = s.fees.collected_last_month;
    stats.push({
      title: "Fee collection",
      value: lakhs(now),
      note:
        last > 0
          ? `${now >= last ? "+" : ""}${(((now - last) / last) * 100).toFixed(1)}% on last month so far`
          : now > 0
            ? "Collected this month"
            : "Nothing collected this month yet",
      icon: IndianRupee,
      gradient: "from-emerald-500 to-emerald-600",
      to: "reports",
    });
  }
  if (attendance?.state === "ok") {
    const t = attendance.data.today;
    stats.push({
      title: "Attendance today",
      value: t?.percent != null ? `${t.percent}%` : "-",
      note: t ? `${t.sections_taken} of ${attendance.data.sections} section${attendance.data.sections === 1 ? "" : "s"} taken` : `No register taken today, ${attendance.data.sections} section${attendance.data.sections === 1 ? "" : "s"}`,
      icon: CheckSquare,
      gradient: "from-orange-500 to-orange-600",
      to: "attendance",
    });
  }
  const waiting = (s?.pending || []).filter((p) => p.count > 0);
  if (s && s.pending.length) {
    const total = waiting.reduce((a, p) => a + p.count, 0);
    stats.push({
      title: "Waiting for you",
      value: String(total),
      note: total ? `${waiting.length} kind${waiting.length === 1 ? "" : "s"} of approval` : "Nothing to approve",
      icon: TrendingUp,
      gradient: "from-red-500 to-red-600",
    });
  }

  const heading = (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-8">
      <h1 className="text-3xl font-semibold text-gray-900 mb-2">
        {greeting}, {currentUser.name}!
      </h1>
      <p className="text-gray-600">
        {today}
        {school ? ` • ${schoolName(school)}` : ""}
        {s?.year ? ` • ${s.year.name}` : ""}
      </p>
    </motion.div>
  );

  if (!school) {
    return (
      <div className="relative z-10 p-6 lg:p-8">
        {heading}
        <Card className={cardClass}>
          <CardContent>
            <Empty>You don't have a school yet. Ask the school owner to give you access to one.</Empty>
          </CardContent>
        </Card>
      </div>
    );
  }

  const chartTip = { backgroundColor: "white", border: "none", borderRadius: "12px", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" };
  const today_ = attendance?.state === "ok" ? attendance.data.today : null;
  const pie = today_
    ? [
        { name: "Present", value: today_.present + today_.late + today_.on_duty + today_.half_day, color: "#10b981" },
        { name: "Absent", value: today_.absent, color: "#ef4444" },
        ...(today_.leave ? [{ name: "On leave", value: today_.leave, color: "#8b5cf6" }] : []),
      ]
    : [];

  return (
    <div className="relative z-10 p-6 lg:p-8 space-y-8">
      {heading}

      {summary?.state === "error" && (
        <Card className={cardClass}>
          <CardContent>
            <Failed onRetry={retrySummary} />
          </CardContent>
        </Card>
      )}
      {summary?.state === "loading" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-3xl bg-white/70 animate-pulse" />
          ))}
        </div>
      )}

      {stats.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-6"
        >
          {stats.map((m, index) => (
            <motion.div
              key={m.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 * index }}
              whileHover={{ y: -8, transition: { type: "spring", stiffness: 300 } }}
              onClick={() => m.to && sidebar.includes(m.to) && onNavigate(m.to)}
              className={m.to && sidebar.includes(m.to) ? "cursor-pointer" : ""}
            >
              <Card className="relative overflow-hidden border-0 shadow-sm hover:shadow-xl transition-all duration-300 bg-white/80 backdrop-blur-sm rounded-3xl">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-2xl bg-gradient-to-br ${m.gradient} shadow-lg`}>
                      <m.icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <p className="text-2xl font-semibold text-gray-900 mb-1">{m.value}</p>
                  <p className="text-sm font-medium text-gray-600 mb-2">{m.title}</p>
                  <p className="text-xs text-gray-500">{m.note}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}

      {s && (s.fees || canAttendance) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {s.fees && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.4 }} className={canAttendance ? "xl:col-span-2" : "xl:col-span-3"}>
              <Card className={cardClass}>
                <CardHeader>
                  <CardTitle>Fee collection, last 6 months</CardTitle>
                </CardHeader>
                <CardContent>
                  {!trend || trend.state === "loading" ? (
                    <Loading />
                  ) : trend.state === "error" ? (
                    <Failed onRetry={retryTrend} />
                  ) : trend.data.every((m) => !m.collection && !m.target) ? (
                    <Empty>No fees billed or collected in the last 6 months</Empty>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={trend.data}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip contentStyle={chartTip} />
                        <Legend />
                        <Bar dataKey="collection" fill="#10b981" radius={[4, 4, 0, 0]} name="Collected (₹L)" />
                        <Bar dataKey="target" fill="#e5e7eb" radius={[4, 4, 0, 0]} name="Due (₹L)" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
          {canAttendance && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.6 }}>
              <Card className={cardClass}>
                <CardHeader>
                  <CardTitle>Today's attendance</CardTitle>
                </CardHeader>
                <CardContent>
                  {!attendance || attendance.state === "loading" ? (
                    <Loading />
                  ) : attendance.state === "error" ? (
                    <Failed onRetry={retryAttendance} />
                  ) : !pie.length || pie.every((p) => !p.value) ? (
                    <Empty>No register taken today yet</Empty>
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie data={pie} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                          {pie.map((e, i) => (
                            <Cell key={i} fill={e.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      {s && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 0.8 }} className="lg:col-span-2">
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CheckSquare className="w-5 h-5 text-skoolhaus-orange" />
                  <span>Waiting for you</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {s.pending.length === 0 ? (
                  <Empty>Nothing here needs your approval</Empty>
                ) : waiting.length === 0 ? (
                  <Empty>You're all caught up</Empty>
                ) : (
                  waiting.map((p) => {
                    const info = PENDING[p.key];
                    const can = info && sidebar.includes(info.module);
                    return (
                      <div
                        key={p.key}
                        onClick={() => can && onNavigate(info.module)}
                        className={`flex items-center justify-between p-3 rounded-xl border border-gray-100 transition-colors ${can ? "hover:bg-gray-50/80 cursor-pointer" : ""}`}
                      >
                        <span className="text-sm text-gray-900">{info ? info.label(p.count) : `${p.count} ${p.key}`}</span>
                        <Badge className="bg-red-100 text-red-800 text-xs">{p.count}</Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, delay: 1.0 }}>
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5 text-skoolhaus-blue" />
                  <span>Notices</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {!on("comms") ? (
                  <Empty>Notices are switched off for this school</Empty>
                ) : !notices || notices.state === "loading" ? (
                  <Loading />
                ) : notices.state === "error" ? (
                  <Failed onRetry={retryNotices} />
                ) : notices.data.length === 0 ? (
                  <Empty>No notices yet</Empty>
                ) : (
                  notices.data.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => onNavigate("inbox")}
                      className="p-3 rounded-xl hover:bg-gray-50/80 transition-colors cursor-pointer border border-gray-100"
                    >
                      <div className="flex items-start justify-between mb-1 gap-2">
                        <h4 className="font-medium text-gray-900 text-sm">{inLanguage(n.title)}</h4>
                        {!n.read_at && <Badge className="bg-blue-100 text-blue-800 text-xs">New</Badge>}
                      </div>
                      <p className="text-xs text-gray-600 mb-1 line-clamp-2">{inLanguage(n.body)}</p>
                      <p className="text-xs text-gray-400">{timeAgo(n.published_at)}</p>
                    </div>
                  ))
                )}
                {on("comms") && sidebar.includes("inbox") && (
                  <Button variant="ghost" className="w-full text-skoolhaus-blue hover:text-skoolhaus-navy" onClick={() => onNavigate("inbox")}>
                    <Inbox className="w-4 h-4 mr-2" />
                    All notices
                  </Button>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      {s && (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {periods?.state === "ok" && periods.data && (
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle>My periods today</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {periods.data.length === 0 ? (
                  <Empty>No periods for you today</Empty>
                ) : (
                  periods.data.map((p) => (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border ${
                        p.status === "current" ? "bg-blue-100 text-blue-800 border-blue-200" : p.status === "completed" ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900 text-sm">{p.subject}</span>
                        <Badge variant="outline" className="text-xs">
                          {p.section}
                        </Badge>
                      </div>
                      <div className="text-xs text-gray-600 mt-1">
                        🕒 {p.time} · Period {p.period}
                        {p.status === "current" ? " · Now" : ""}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {canAttendance && (
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle>Attendance, last 5 school days</CardTitle>
              </CardHeader>
              <CardContent>
                {!attendance || attendance.state === "loading" ? (
                  <Loading />
                ) : attendance.state === "error" ? (
                  <Failed onRetry={retryAttendance} />
                ) : attendance.data.week.length === 0 ? (
                  <Empty>No registers taken in the last two weeks</Empty>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart data={attendance.data.week}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="day" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} />
                      <Tooltip contentStyle={chartTip} />
                      <Line type="monotone" dataKey="percentage" name="Present %" stroke="#3b82f6" strokeWidth={3} dot={{ fill: "#3b82f6", strokeWidth: 2, r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}

          {on("exams") && sidebar.includes("exams") && (
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <GraduationCap className="w-5 h-5 text-skoolhaus-purple" />
                  <span>{scores?.state === "ok" && scores.data ? `Average by subject, ${scores.data.plan}` : "Average by subject"}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!s.year ? (
                  <Empty>No active academic year</Empty>
                ) : !scores || scores.state === "loading" ? (
                  <Loading />
                ) : scores.state === "error" ? (
                  <Failed onRetry={retryScores} />
                ) : !scores.data ? (
                  <Empty>No exam results yet this year</Empty>
                ) : (
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={scores.data.rows}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="subject" stroke="#64748b" fontSize={12} />
                      <YAxis stroke="#64748b" fontSize={12} domain={[0, 100]} />
                      <Tooltip contentStyle={chartTip} />
                      <Bar dataKey="grade" name="Average %" fill="url(#performanceGradient)" radius={[4, 4, 0, 0]} />
                      <defs>
                        <linearGradient id="performanceGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={1} />
                          <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.6} />
                        </linearGradient>
                      </defs>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          )}

          {s.events && (
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5 text-skoolhaus-green" />
                  <span>Coming up</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {s.events.length === 0 ? (
                  <Empty>Nothing on the school calendar in the next 30 days</Empty>
                ) : (
                  s.events.map((e, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-gray-100">
                      <div>
                        <p className="font-medium text-gray-900 text-sm">{inLanguage(e.title)}</p>
                        <p className="text-xs text-gray-600">{dateRange(e.from, e.to)}</p>
                      </div>
                      <Badge className="bg-gray-100 text-gray-700 text-xs capitalize">{e.kind.replace(/_/g, " ")}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
