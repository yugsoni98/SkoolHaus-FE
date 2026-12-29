/** SMS and WhatsApp sending: test mode, which checks and logs each message but sends
 * nothing, and a test message to see an alert as a parent would. */
import { useState, useEffect, useCallback } from "react";
import { MessageSquare, Smartphone, FlaskConical, Send } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { toast } from "sonner@2.0.3";
import { listProviders, setTestMode, testSend, type Provider, type Message, type TemplateKey } from "../lib/api/comms";
import { errorMessage } from "../lib/api/client";
import { DataLoader } from "./LoadingScreen";

const KEYS: { key: TemplateKey; label: string }[] = [
  { key: "absence_alert", label: "Absence alert" },
  { key: "fee_due", label: "Fee due reminder" },
  { key: "fee_overdue", label: "Fee overdue reminder" },
  { key: "payment_receipt", label: "Payment receipt" },
  { key: "notice", label: "Notice" },
];
const SAMPLE: Record<string, string> = {
  student: "Aarav Sharma", school: "Your school", date: new Date().toLocaleDateString("en-IN"),
  amount: "₹12,000", label: "Quarter 3", receipt: "R/2026/00012", title: "PTM on Saturday",
};
const CHANNELS = [
  { ch: "sms" as const, name: "SMS", Icon: Smartphone, note: "A real SMS account needs the school's own SMS gateway and its DLT registration." },
  { ch: "whatsapp" as const, name: "WhatsApp", Icon: MessageSquare, note: "Real WhatsApp needs the school's own WhatsApp Business account with approved templates." },
];

export function SendingPanel({ onSent }: { onSent: () => void }) {
  const [data, setData] = useState<{ items: Provider[]; test_mode_allowed: boolean } | null>(null);
  const [form, setForm] = useState<{ channel: "sms" | "whatsapp"; to: string; key: TemplateKey; language: string }>({ channel: "sms", to: "", key: "absence_alert", language: "en" });
  const [last, setLast] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listProviders().then(setData).catch((e) => { setData({ items: [], test_mode_allowed: false }); toast.error(errorMessage(e, "Failed to load sending settings")); });
  }, []);
  useEffect(load, [load]);

  if (!data) return <DataLoader />;
  const of = (ch: string) => data.items.find((p) => p.channel === ch);
  const isTest = (ch: string) => { const p = of(ch); return !!p && p.provider === "test" && p.active; };

  const toggle = async (ch: "sms" | "whatsapp") => {
    setBusy(true);
    try {
      await setTestMode(ch, !isTest(ch));
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      const m = await testSend({ ...form, to: form.to.replace(/[\s-]/g, ""), values: SAMPLE });
      setLast(m);
      if (m.status === "delivered") toast.success("Test message logged. Nothing was sent to the phone.");
      else toast.error(m.reason || "The test message didn't pass");
      onSent();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't run the test"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {CHANNELS.map(({ ch, name, Icon, note }) => {
          const p = of(ch);
          const own = !!p && p.provider !== "test" && p.provider !== "fake" && p.active;
          return (
            <div key={ch} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center"><Icon className="w-6 h-6 text-blue-600" /></div>
                  <div>
                    <h3 className="font-semibold text-gray-900">{name}</h3>
                    <p className="text-sm text-gray-500 mt-1">{own ? "The school's own account is connected." : isTest(ch) ? "Test mode: messages are checked and logged, and none reach a phone." : "Off: alerts go by app notification or the next channel."}</p>
                  </div>
                </div>
                <Badge className={`border font-medium ${own ? "bg-emerald-50 text-emerald-700 border-emerald-200" : isTest(ch) ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>{own ? "Live" : isTest(ch) ? "Test mode" : "Off"}</Badge>
              </div>
              <p className="text-xs text-gray-500 mt-4">{note}</p>
              {!own && data.test_mode_allowed && (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => toggle(ch)} className="mt-4 flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
                  <FlaskConical className="w-4 h-4" />{isTest(ch) ? "Switch Off" : "Use Test Mode"}
                </Button>
              )}
            </div>
          );
        })}
      </div>

      {(isTest("sms") || isTest("whatsapp")) && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="font-semibold text-gray-900">Try an alert</h3>
          <p className="text-sm text-gray-500 mt-1">Runs a saved alert template with sample values through test mode. It shows in the Delivery Log; nothing is sent.</p>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Channel</Label>
              <Select value={form.channel} onValueChange={(v) => setForm({ ...form, channel: v as "sms" })}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{CHANNELS.filter((c) => isTest(c.ch)).map((c) => <SelectItem key={c.ch} value={c.ch}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Alert</Label>
              <Select value={form.key} onValueChange={(v) => setForm({ ...form, key: v as TemplateKey })}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent>{KEYS.map((k) => <SelectItem key={k.key} value={k.key}>{k.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Language</Label>
              <Select value={form.language} onValueChange={(v) => setForm({ ...form, language: v })}>
                <SelectTrigger className="h-11 border-gray-200 focus:border-primary"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="hi">Hindi</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Phone number</Label>
              <Input value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} placeholder="+91 98xxxxxxxx" inputMode="tel" className="h-11 border-gray-200 font-mono" />
            </div>
          </div>
          <div className="flex justify-end mt-4">
            <Button disabled={busy || !/^\+?[0-9]{10,15}$/.test(form.to.replace(/[\s-]/g, "")) || !isTest(form.channel)} onClick={send} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><Send className="w-4 h-4" />Run Test</Button>
          </div>
          {last && (
            <div className={`mt-4 rounded-xl border p-4 text-sm ${last.status === "delivered" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-red-50 border-red-200 text-red-800"}`}>
              {last.status === "delivered" ? (
                <>
                  <div className="font-medium mb-1">This is what the parent would get{last.parts ? `, ${last.parts} SMS` : ""}:</div>
                  <div className="whitespace-pre-wrap">{last.body}</div>
                </>
              ) : <div>{last.reason || "The test didn't pass"}</div>}
            </div>
          )}
        </div>
      )}
    </>
  );
}
