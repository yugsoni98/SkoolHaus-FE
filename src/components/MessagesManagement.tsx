import { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import { MessageSquare, Plus, Send, Megaphone, FileText, Inbox, CheckCircle2, Eye, AlertTriangle, Wallet } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { SendingPanel } from "./MessagesSending";
import { canDo } from "../lib/api/session";
import { toast } from "sonner@2.0.3";
import {
  listNotices, createNotice, updateNotice, publishNotice, noticeReceipts, listTemplates, saveTemplate, previewTemplate, listMessages,
  usage, inLanguage, timeAgo, type Notice, type Audience, type Template, type Message, type Usage, type Receipts,
  type Channel, type TemplateKey, type NoticeChannel,
} from "../lib/api/comms";
import { activeYear, listClasses, text, type SchoolClass } from "../lib/api/academic";
import { rupees } from "../lib/api/fees";
import { errorMessage } from "../lib/api/client";

interface MessagesManagementProps {
  sub_modules?: { id: number; name: string }[];
}

const AUDIENCE: { value: Audience; label: string }[] = [
  { value: "school", label: "Whole school" },
  { value: "classes", label: "Some classes" },
  { value: "sections", label: "Some sections" },
  { value: "staff", label: "Staff only" },
];

const KEY_LABEL: Record<string, string> = {
  absence_alert: "Absence alert",
  fee_due: "Fee due reminder",
  fee_overdue: "Fee overdue reminder",
  payment_receipt: "Payment receipt",
  notice: "New notice",
  results_published: "Results published",
};

/** How a notice goes out besides the Notices inbox. */
type Delivery = "app" | "app_text" | "text";
const DELIVERY: { value: Delivery; label: string; channels: NoticeChannel[] }[] = [
  { value: "app", label: "App only", channels: ["push"] },
  { value: "app_text", label: "App, and SMS or WhatsApp for parents without the app", channels: ["push", "whatsapp", "sms"] },
  { value: "text", label: "SMS or WhatsApp to every parent", channels: ["whatsapp", "sms"] },
];
const deliveryOf = (channels?: string[]): Delivery => {
  const c = channels && channels.length ? channels : ["push"];
  if (!c.includes("sms") && !c.includes("whatsapp")) return "app";
  return c.includes("push") ? "app_text" : "text";
};

type Draft = { title: string; body: string; audience: Audience; class_ids: string[]; section_ids: string[]; needs_ack: boolean; language: string; delivery: Delivery };
const EMPTY_DRAFT: Draft = { title: "", body: "", audience: "school", class_ids: [], section_ids: [], needs_ack: false, language: "en", delivery: "app" };

const STATUS_TONE: Record<string, string> = {
  draft: "bg-slate-50 text-slate-700 border-slate-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200",
  queued: "bg-blue-50 text-blue-700 border-blue-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  read: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  skipped: "bg-amber-50 text-amber-700 border-amber-200",
};

const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const SAMPLE: Record<string, string> = {
  student: "Aarav Sharma",
  school: "Your school",
  date: new Date().toLocaleDateString("en-IN"),
  amount: "₹12,000",
  label: "Quarter 3",
  receipt: "R/2026/00012",
  title: "PTM on Saturday",
};

export default function MessagesManagement({ sub_modules = [] }: MessagesManagementProps) {
  const canManage = sub_modules.some((s) => s.name.startsWith("Add"));
  const [tab, setTab] = useState("notices");
  const [classes, setClasses] = useState<SchoolClass[]>([]);

  const [notices, setNotices] = useState<Notice[]>([]);
  const [receipts, setReceipts] = useState<Record<string, Receipts>>({});
  const [composeOpen, setComposeOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  // a notice being fixed: a draft, or one published to nobody
  const [editing, setEditing] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);

  const [templates, setTemplates] = useState<{ items: Template[]; built_in: Template[] }>({ items: [], built_in: [] });
  const [tplOpen, setTplOpen] = useState(false);
  const [tpl, setTpl] = useState<{ key: TemplateKey; channel: Channel; language: string; subject: string; body: string; dlt: string; sender: string; whatsapp: string }>({ key: "absence_alert", channel: "push", language: "en", subject: "", body: "", dlt: "", sender: "", whatsapp: "" });
  const [preview, setPreview] = useState<{ text: string; missing: string[]; dlt_text: string | null } | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [msgFilter, setMsgFilter] = useState("all");
  const [use, setUse] = useState<Usage | null>(null);

  useEffect(() => {
    activeYear().then((y) => (y ? listClasses(y.id) : [])).then(setClasses).catch(() => undefined);
  }, []);

  const loadNotices = useCallback(async () => {
    try {
      const list = await listNotices();
      setNotices(list);
      const pub = list.filter((n) => n.status === "published").slice(0, 20);
      const got = await Promise.all(pub.map((n) => noticeReceipts(n.id).catch(() => null)));
      setReceipts(Object.fromEntries(got.filter(Boolean).map((r) => [r!.notice_id, r!])));
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load notices"));
    }
  }, []);

  const loadTemplates = useCallback(async () => {
    try {
      setTemplates(await listTemplates());
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load templates"));
    }
  }, []);

  const loadMessages = useCallback(async () => {
    try {
      const [m, u] = await Promise.all([listMessages(msgFilter === "all" ? {} : { status: msgFilter }), usage().catch(() => null)]);
      setMessages(m);
      setUse(u);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to load the delivery log"));
    }
  }, [msgFilter]);

  useEffect(() => {
    if (tab === "notices") void loadNotices();
    if (tab === "templates") void loadTemplates();
    if (tab === "log") void loadMessages();
  }, [tab, loadNotices, loadTemplates, loadMessages]);

  // Preview a template as it is typed
  useEffect(() => {
    if (!tplOpen || tpl.body.trim().length < 3) { setPreview(null); return; }
    const t = setTimeout(() => {
      previewTemplate(tpl.channel, tpl.body, SAMPLE).then(setPreview).catch(() => setPreview(null));
    }, 300);
    return () => clearTimeout(t);
  }, [tplOpen, tpl.body, tpl.channel]);

  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;
  const allSections = classes.flatMap((c: any) => (c.sections || []).map((s: any) => ({ id: String(s.id), name: `${className(c)} ${s.name}` })));

  const save = async (publish: boolean) => {
    if (draft.title.trim().length < 3 || draft.body.trim().length < 3) return toast.error("Write a title and the notice");
    if (draft.audience === "classes" && !draft.class_ids.length) return toast.error("Choose at least one class");
    if (draft.audience === "sections" && !draft.section_ids.length) return toast.error("Choose at least one section");
    setSaving(true);
    try {
      const channels = DELIVERY.find((d) => d.value === draft.delivery)?.channels || ["push"];
      const n = editing
        ? await updateNotice(editing.id, {
            title: { [draft.language]: draft.title.trim() },
            body: { [draft.language]: draft.body.trim() },
            audience: draft.audience,
            class_ids: draft.audience === "classes" ? draft.class_ids : [],
            section_ids: draft.audience === "sections" ? draft.section_ids : [],
            needs_ack: draft.needs_ack,
            channels,
          })
        : await createNotice({ ...draft, title: draft.title.trim(), body: draft.body.trim(), channels });
      if (publish) {
        const p = await publishNotice(n.id);
        toast.success(published(p));
      } else toast.success("Notice saved as a draft");
      setComposeOpen(false);
      setEditing(null);
      void loadNotices();
    } catch (e) {
      toast.error(errorMessage(e, "Notice not saved"));
    } finally {
      setSaving(false);
    }
  };

  const published = (p: Notice) =>
    `Notice published to ${p.reached ?? 0} people${p.by_text ? `, and ${p.by_text} by SMS or WhatsApp` : ""}`;

  const fix = (n: Notice) => {
    const lang = n.title.en !== undefined ? "en" : Object.keys(n.title)[0] || "en";
    setDraft({
      title: n.title[lang] || "",
      body: n.body[lang] || "",
      audience: n.audience,
      class_ids: n.class_ids,
      section_ids: n.section_ids,
      needs_ack: n.needs_ack,
      language: lang,
      delivery: deliveryOf(n.channels),
    });
    setEditing(n);
    setComposeOpen(true);
  };

  const publish = async (n: Notice) => {
    try {
      const p = await publishNotice(n.id);
      toast.success(published(p));
      void loadNotices();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const openTemplate = (t: Template) => {
    const own = templates.items.find((x) => x.key === t.key && x.language === t.language);
    const src = own || t;
    setTpl({ key: src.key, channel: (own?.channel as Channel) || "push", language: src.language, subject: src.subject || "", body: src.body, dlt: own?.dlt_template_id || "", sender: own?.sender || "", whatsapp: own?.whatsapp_name || "" });
    setTplOpen(true);
  };

  const saveTpl = async () => {
    setSaving(true);
    try {
      await saveTemplate({
        key: tpl.key,
        channel: tpl.channel,
        language: tpl.language,
        subject: tpl.subject.trim() || null,
        body: tpl.body.trim(),
        dlt_template_id: tpl.dlt.trim() || null,
        sender: tpl.sender.trim() || null,
        whatsapp_name: tpl.whatsapp.trim() || null,
      });
      toast.success("Template saved for this school");
      setTplOpen(false);
      void loadTemplates();
    } catch (e) {
      toast.error(errorMessage(e, "Template not saved"));
    } finally {
      setSaving(false);
    }
  };

  const audienceText = (n: Notice) => {
    if (n.audience === "results") return "Families of the pupils whose results were published";
    if (n.audience === "school") return "Whole school";
    if (n.audience === "staff") return "Staff";
    if (n.audience === "classes") return classes.filter((c) => n.class_ids.includes(c.id)).map(className).join(", ") || `${n.class_ids.length} classes`;
    return allSections.filter((s) => n.section_ids.includes(s.id)).map((s) => s.name).join(", ") || `${n.section_ids.length} sections`;
  };

  const stat = (title: string, value: string, Icon: typeof MessageSquare, bg: string, fg: string) => (
    <Card className="border-gray-200 hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-2xl font-semibold text-gray-900 mt-2">{value}</p>
          </div>
          <div className={`w-12 h-12 ${bg} rounded-xl flex items-center justify-center`}>
            <Icon className={`w-6 h-6 ${fg}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const skipped = messages.filter((m) => m.status === "skipped").length;
  const failed = messages.filter((m) => m.status === "failed").length;
  const templateRows = templates.built_in.map((b) => ({ base: b, own: templates.items.find((x) => x.key === b.key && x.language === b.language) }));

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <MessageSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Messages</h1>
            <p className="text-gray-600 mt-1">Notices to parents and staff, alert templates and what was delivered</p>
          </div>
        </div>
        {canManage && (
          <Button onClick={() => { setDraft(EMPTY_DRAFT); setEditing(null); setComposeOpen(true); }} className="flex items-center gap-2 bg-primary hover:bg-primary/90 transition-colors">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Notice</span>
          </Button>
        )}
      </motion.div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="notices">Notices</TabsTrigger>
          <TabsTrigger value="templates">Alert Templates</TabsTrigger>
          <TabsTrigger value="log">Delivery Log</TabsTrigger>
          {canDo("comms.provider.manage", true) && <TabsTrigger value="sending">SMS and WhatsApp</TabsTrigger>}
        </TabsList>

        <TabsContent value="notices">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Notices", String(notices.length), Megaphone, "bg-blue-50", "text-blue-600")}
            {stat("Published", String(notices.filter((n) => n.status === "published").length), CheckCircle2, "bg-emerald-50", "text-emerald-600")}
            {stat("Drafts", String(notices.filter((n) => n.status === "draft").length), FileText, "bg-slate-50", "text-slate-600")}
            {stat("Waiting to Be Read", String(Object.values(receipts).reduce((a, r) => a + Math.max(0, r.reached - r.read), 0)), Eye, "bg-amber-50", "text-amber-600")}
          </div>
          <div className="space-y-4">
            {notices.map((n) => {
              const r = receipts[n.id];
              const pct = r && r.reached ? Math.round((r.read * 100) / r.reached) : 0;
              return (
                <Card key={n.id} className="border-gray-200 hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-gray-900 text-lg">{inLanguage(n.title)}</h3>
                          <Badge className={`${STATUS_TONE[n.status] || ""} border font-medium`}>{label(n.status)}</Badge>
                          {n.needs_ack && <Badge variant="outline" className="bg-orange-50 border-orange-200 text-orange-700">Needs acknowledgement</Badge>}
                        </div>
                        <p className="text-gray-600 mt-2 whitespace-pre-line line-clamp-3">{inLanguage(n.body)}</p>
                        <div className="text-sm text-gray-500 mt-3">To {audienceText(n)}{n.published_at ? ` · ${timeAgo(n.published_at)}` : ""}</div>
                      </div>
                      <div className="flex flex-col items-end gap-2 min-w-40">
                        {n.status === "draft" && canManage && (
                          <Button size="sm" onClick={() => publish(n)} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Send className="w-3 h-3" />Publish</Button>
                        )}
                        {n.status === "published" && canManage && n.audience !== "results" && r && r.reached === 0 && (
                          <Button size="sm" variant="outline" onClick={() => fix(n)} className="flex items-center gap-2 border-amber-200 text-amber-700 hover:bg-amber-50"><AlertTriangle className="w-3 h-3" />Reached nobody: fix and publish</Button>
                        )}
                        {r && (
                          <div className="text-right">
                            <div className="text-sm text-gray-700"><span className="font-semibold">{r.read}</span> of {r.reached} read</div>
                            {r.needs_ack && <div className="text-sm text-gray-700"><span className="font-semibold">{r.acknowledged}</span> acknowledged</div>}
                            <div className="w-40 h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
                              <div className="h-full bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {!notices.length && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">No notices yet.</div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="templates">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">Alert</TableHead>
                  <TableHead className="font-semibold text-gray-900">Language</TableHead>
                  <TableHead className="font-semibold text-gray-900">Message</TableHead>
                  <TableHead className="font-semibold text-gray-900">Used</TableHead>
                  {canManage && <TableHead className="font-semibold text-gray-900"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {templateRows.map(({ base, own }) => (
                  <TableRow key={`${base.key}-${base.language}`} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <TableCell className="py-4 font-medium text-gray-900">{KEY_LABEL[base.key] || label(base.key)}</TableCell>
                    <TableCell><Badge variant="outline">{base.language === "hi" ? "Hindi" : base.language === "en" ? "English" : base.language}</Badge></TableCell>
                    <TableCell className="text-sm text-gray-600 max-w-md">{(own || base).body}</TableCell>
                    <TableCell>
                      {own ? <Badge className="bg-blue-50 text-blue-700 border-blue-200 border font-medium">School's own, {own.channel}</Badge> : <Badge variant="outline">Built in</Badge>}
                    </TableCell>
                    {canManage && (
                      <TableCell><Button size="sm" variant="outline" onClick={() => openTemplate(base)} className="border-gray-200 hover:border-primary hover:text-primary">Edit</Button></TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        {canDo("comms.provider.manage", true) && <TabsContent value="sending">{tab === "sending" && <SendingPanel onSent={() => {}} />}</TabsContent>}

        <TabsContent value="log">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stat("Messages", String(messages.length), Inbox, "bg-blue-50", "text-blue-600")}
            {stat("Not Sent", String(skipped), AlertTriangle, "bg-amber-50", "text-amber-600")}
            {stat("Failed", String(failed), AlertTriangle, "bg-red-50", "text-red-600")}
            {stat("Cost This Month", use ? rupees(use.cost, 2) : "-", Wallet, "bg-emerald-50", "text-emerald-600")}
          </div>
          {skipped > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 text-sm text-amber-800">
              Some messages weren't sent because no SMS or WhatsApp account is connected yet, and those parents don't have the app. Notices still reach parents who use the app.
            </div>
          )}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex items-center gap-3">
            <Label className="text-sm font-medium text-gray-700">Show</Label>
            <Select value={msgFilter} onValueChange={setMsgFilter}>
              <SelectTrigger className="h-11 w-44 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All messages</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="skipped">Not sent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-100 bg-gray-50/50">
                  <TableHead className="font-semibold text-gray-900 py-4">When</TableHead>
                  <TableHead className="font-semibold text-gray-900">Alert</TableHead>
                  <TableHead className="font-semibold text-gray-900">Channel</TableHead>
                  <TableHead className="font-semibold text-gray-900">Message</TableHead>
                  <TableHead className="font-semibold text-gray-900">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {messages.map((m) => (
                  <TableRow key={m.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                    <TableCell className="py-4 text-sm text-gray-600 whitespace-nowrap">{timeAgo(m.created_at)}</TableCell>
                    <TableCell className="font-medium text-gray-900">{KEY_LABEL[m.key] || label(m.key)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Badge variant="outline">{m.channel === "none" ? "None" : label(m.channel)}</Badge>
                        {m.test && <Badge className="bg-amber-50 text-amber-700 border-amber-200 border font-medium">Test</Badge>}
                      </div>
                      {m.parts ? <div className="text-xs text-gray-500 mt-1">{m.parts} SMS</div> : null}
                    </TableCell>
                    <TableCell className="text-sm text-gray-600 max-w-md">{m.body || m.reason || "-"}</TableCell>
                    <TableCell>
                      <Badge className={`${STATUS_TONE[m.status] || ""} border font-medium`}>{m.status === "skipped" ? "Not sent" : label(m.status)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {!messages.length && <TableRow><TableCell colSpan={5} className="text-center text-gray-500 py-12">No messages yet</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Compose a notice --------------------------------------------------------------------- */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><Megaphone className="w-5 h-5 text-primary" /></div>
              {editing ? "Fix Notice" : "New Notice"}
            </DialogTitle>
            <DialogDescription>{editing ? "This notice reached nobody. Check who it goes to, then publish it again." : "Parents, pupils and staff see it in the app. Publishing sends it straight away."}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-2">
                <Label className="text-sm font-medium text-gray-700">Title *</Label>
                <Input value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} placeholder="e.g., PTM on Saturday" className="h-11 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Language</Label>
                <Select value={draft.language} onValueChange={(v) => setDraft((d) => ({ ...d, language: v }))}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="hi">Hindi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Notice *</Label>
              <Textarea value={draft.body} onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))} rows={5} placeholder="What parents or staff need to know" className="border-gray-200 focus:border-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Send To</Label>
              <Select value={draft.audience} onValueChange={(v) => setDraft((d) => ({ ...d, audience: v as Audience }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{AUDIENCE.map((a) => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {draft.audience === "classes" && (
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => {
                  const on = draft.class_ids.includes(c.id);
                  return (
                    <button key={c.id} type="button" onClick={() => setDraft((d) => ({ ...d, class_ids: toggle(d.class_ids, c.id) }))}
                      className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                      {className(c)}
                    </button>
                  );
                })}
              </div>
            )}
            {draft.audience === "sections" && (
              <div className="flex flex-wrap gap-2">
                {allSections.map((s) => {
                  const on = draft.section_ids.includes(s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => setDraft((d) => ({ ...d, section_ids: toggle(d.section_ids, s.id) }))}
                      className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${on ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-200 hover:border-primary"}`}>
                      {s.name}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">How It Goes</Label>
              <Select value={draft.delivery} onValueChange={(v) => setDraft((d) => ({ ...d, delivery: v as Delivery }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{DELIVERY.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-gray-500">Every notice is in the Notices inbox of parents and pupils with the app. SMS and WhatsApp use the school's templates and go in test mode until the school's accounts are set up.</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <Checkbox checked={draft.needs_ack} onCheckedChange={(v) => setDraft((d) => ({ ...d, needs_ack: v === true }))} />
              Ask readers to acknowledge it
            </label>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" disabled={saving} onClick={() => save(false)}>Save Draft</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90 flex items-center gap-2" disabled={saving} onClick={() => save(true)}><Send className="w-4 h-4" />Publish Now</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit an alert template ------------------------------------------------------------------- */}
      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center"><FileText className="w-5 h-5 text-primary" /></div>
              {KEY_LABEL[tpl.key]} ({tpl.language === "hi" ? "Hindi" : "English"})
            </DialogTitle>
            <DialogDescription>Write values in double braces, such as {"{{student}}"}. SMS needs a DLT template id, and WhatsApp an approved template name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Channel</Label>
              <Select value={tpl.channel} onValueChange={(v) => setTpl((t) => ({ ...t, channel: v as Channel }))}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="push">App notification</SelectItem>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {tpl.channel === "email" && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Subject</Label>
                <Input value={tpl.subject} onChange={(e) => setTpl((t) => ({ ...t, subject: e.target.value }))} className="h-11 border-gray-200 focus:border-primary" />
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Message *</Label>
              <Textarea value={tpl.body} onChange={(e) => setTpl((t) => ({ ...t, body: e.target.value }))} rows={4} className="border-gray-200 focus:border-primary" />
            </div>
            {tpl.channel === "sms" && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">DLT Template Id *</Label>
                  <Input value={tpl.dlt} onChange={(e) => setTpl((t) => ({ ...t, dlt: e.target.value }))} className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-gray-700">Sender Id</Label>
                  <Input value={tpl.sender} onChange={(e) => setTpl((t) => ({ ...t, sender: e.target.value.toUpperCase() }))} placeholder="e.g., SCHOOL" className="h-11 border-gray-200 focus:border-primary font-mono" />
                </div>
              </div>
            )}
            {tpl.channel === "whatsapp" && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Approved Template Name *</Label>
                <Input value={tpl.whatsapp} onChange={(e) => setTpl((t) => ({ ...t, whatsapp: e.target.value.toLowerCase() }))} placeholder="e.g., absence_alert_en" className="h-11 border-gray-200 focus:border-primary font-mono" />
              </div>
            )}
            {preview && (
              <div className="p-4 rounded-xl bg-gray-50 space-y-2">
                <div className="text-xs font-medium text-gray-500">How it reads, with sample values</div>
                <p className="text-sm text-gray-900 whitespace-pre-line">{preview.text}</p>
                {preview.dlt_text && <div className="text-xs text-gray-500">Register on the DLT portal as: <span className="font-mono">{preview.dlt_text}</span></div>}
                {preview.missing.length > 0 && <div className="text-xs text-amber-700">No sample for: {preview.missing.join(", ")}</div>}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setTplOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={saving} onClick={saveTpl}>Save Template</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
