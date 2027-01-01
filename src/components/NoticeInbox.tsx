import { useState, useEffect, useCallback } from "react";
import { DataLoader } from "./LoadingScreen";
import { motion } from "motion/react";
import { Bell, CheckCircle2, GraduationCap, Megaphone } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { toast } from "sonner@2.0.3";
import { myNotices, markNoticeRead, acknowledgeNotice, inLanguage, timeAgo, type Notice } from "../lib/api/comms";
import { errorMessage } from "../lib/api/client";

/** The notices sent to the person signed in: a parent, a student or a staff member. When
 * results are published the school's notice about them shows here too. */
export default function NoticeInbox() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [lang, setLang] = useState("en");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await myNotices();
      setNotices(r.items);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load notices"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openNotice = async (n: Notice) => {
    setOpen(open === n.id ? null : n.id);
    if (!n.read_at) {
      setNotices((list) => list.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
      window.dispatchEvent(new Event("skoolhaus:notices-changed"));
      await markNoticeRead(n.id).catch(() => undefined);
    }
  };

  const ack = async (n: Notice) => {
    try {
      await acknowledgeNotice(n.id);
      setNotices((list) => list.map((x) => (x.id === n.id ? { ...x, acked_at: new Date().toISOString(), read_at: x.read_at || new Date().toISOString() } : x)));
      window.dispatchEvent(new Event("skoolhaus:notices-changed"));
      toast.success("Thanks, the school can see you've read it");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const unread = notices.filter((n) => !n.read_at).length;
  const hasHindi = notices.some((n) => n.title?.hi || n.body?.hi);

  return (
    <div className="p-6 lg:p-8 max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Bell className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Notices</h1>
            <p className="text-gray-600 mt-1">{unread ? `${unread} new from the school` : "Everything from the school, newest first"}</p>
          </div>
        </div>
        {hasHindi && (
          <div className="flex gap-2">
            <Button size="sm" variant={lang === "en" ? "default" : "outline"} onClick={() => setLang("en")} className={lang === "en" ? "bg-primary" : "border-gray-200"}>English</Button>
            <Button size="sm" variant={lang === "hi" ? "default" : "outline"} onClick={() => setLang("hi")} className={lang === "hi" ? "bg-primary" : "border-gray-200"}>हिंदी</Button>
          </div>
        )}
      </motion.div>

      <div className="space-y-3">
        {notices.map((n, i) => (
          <motion.div key={n.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            <Card onClick={() => openNotice(n)} className={`cursor-pointer border-gray-200 hover:shadow-md transition-shadow ${!n.read_at ? "bg-skoolhaus-light-blue/30" : ""}`}>
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  {n.audience === "results" ? (
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                      <GraduationCap className="w-5 h-5 text-emerald-600" />
                    </div>
                  ) : (
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                      <Megaphone className="w-5 h-5 text-blue-600" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className={`text-gray-900 ${!n.read_at ? "font-semibold" : "font-medium"}`}>{inLanguage(n.title, lang)}</h3>
                      <span className="text-xs text-gray-400 whitespace-nowrap">{timeAgo(n.published_at)}</span>
                    </div>
                    <p className={`text-sm text-gray-600 mt-1 whitespace-pre-line ${open === n.id ? "" : "line-clamp-2"}`}>{inLanguage(n.body, lang)}</p>
                    {n.audience === "results" && (
                      <Badge className="mt-3 bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium w-fit">Results are in the Results tab</Badge>
                    )}
                    {n.needs_ack && (
                      <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                        {n.acked_at ? (
                          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 border font-medium flex items-center gap-1 w-fit"><CheckCircle2 className="w-3 h-3" />Acknowledged</Badge>
                        ) : (
                          <Button size="sm" onClick={() => ack(n)} className="bg-primary hover:bg-primary/90">I have read this</Button>
                        )}
                      </div>
                    )}
                  </div>
                  {!n.read_at && <div className="w-2 h-2 bg-skoolhaus-blue rounded-full flex-shrink-0 mt-2" />}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
        {loading && <DataLoader label="Loading notices" />}
        {!loading && !notices.length && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">No notices yet.</div>
        )}
      </div>
    </div>
  );
}
