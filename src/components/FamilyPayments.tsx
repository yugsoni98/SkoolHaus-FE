/** A parent's side of paying online: the test checkout, and UPI AutoPay for one child. */
import { useState, useEffect, useCallback } from "react";
import { Repeat, Smartphone, XCircle, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import {
  payInTest, myMandates, setUpAutopay, approveAutopayInTest, cancelAutopay, type OnlineOrder, type MyMandate,
} from "../lib/api/portal";
import { rupees, toPaise } from "../lib/api/fees";
import { errorMessage, ApiError } from "../lib/api/client";

const CAP = 1_500_000; // ₹15,000, the most one AutoPay charge may take without extra approval
const niceDate = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Stands in for the gateway's checkout while the school is in test mode. No money moves. */
export function TestCheckout({ order, child, school, onClose, onPaid }: {
  order: OnlineOrder | null; child: string; school: string; onClose: () => void; onPaid: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await payInTest(order.order_id);
      toast.success("Test payment received. The receipt is in your payments.");
      onPaid();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "The test payment didn't go through"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold text-gray-900">{school}</DialogTitle>
          <DialogDescription>School fees for {child}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="p-6 rounded-xl bg-gray-50 text-center">
            <div className="text-sm text-gray-600">Amount</div>
            <div className="text-3xl font-semibold text-gray-900 mt-1">{order ? rupees(order.amount) : ""}</div>
          </div>
          <Badge className="w-full justify-center py-2 bg-amber-50 text-amber-700 border border-amber-200 font-medium">Test payment: no real money moves</Badge>
          <Button onClick={pay} disabled={busy} className="w-full h-11 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90">
            <Smartphone className="w-4 h-4" />{busy ? "Paying..." : "Pay with UPI (test)"}
          </Button>
          <Button variant="outline" onClick={onClose} className="w-full h-11 border-gray-200">Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** UPI AutoPay for one child: set up, approve (test mode), see the next charge, stop. */
export function AutopayCard({ studentId, child, balance, onChange }: {
  studentId: string; child: string; balance: number; onChange: () => void;
}) {
  const [mandate, setMandate] = useState<MyMandate | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [cap, setCap] = useState("");
  const [day, setDay] = useState("5");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    myMandates().then((ms) => setMandate(ms.find((m) => m.student_id === studentId) || null)).catch(() => setMandate(null));
  }, [studentId]);
  useEffect(load, [load]);

  const start = () => {
    setCap(String(Math.min(Math.max(balance, 100), CAP) / 100));
    setOpen(true);
  };

  const create = async () => {
    const paise = toPaise(cap);
    if (!(paise > 0) || paise > CAP) return;
    setBusy(true);
    try {
      setMandate(await setUpAutopay({ student_id: studentId, max_amount: paise, charge_day: parseInt(day, 10) }));
      setOpen(false);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      toast.error(code === "fees.online_off" || code === "fees.autopay_unavailable"
        ? "AutoPay isn't available at your school yet."
        : errorMessage(e, "Couldn't set up AutoPay"));
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!mandate) return;
    try {
      setMandate(await approveAutopayInTest(mandate.id));
      toast.success("AutoPay is on");
      onChange();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't approve AutoPay"));
    }
  };

  const stop = async () => {
    if (!mandate) return;
    try {
      await cancelAutopay(mandate.id);
      setMandate(null);
      toast.success("AutoPay stopped. No more charges will be taken.");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't stop AutoPay"));
    }
  };

  if (mandate === undefined) return null;
  const paise = toPaise(cap);
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center"><Repeat className="w-6 h-6 text-emerald-600" /></div>
          <div>
            <h3 className="font-semibold text-gray-900">UPI AutoPay</h3>
            <p className="text-sm text-gray-500 mt-1">
              {!mandate && `Pay ${child}'s fees each month from your UPI app, up to a limit you set.`}
              {mandate?.status === "pending" && (mandate.test_mode ? "Waiting for you to approve it in your UPI app (test)." : "Approve the request in your UPI app to turn it on.")}
              {mandate?.status === "active" && `On: up to ${rupees(mandate.max_amount)} on the ${mandate.charge_day} of each month. You're told a day before each charge.`}
            </p>
            {mandate?.next_notice && (
              <p className="text-sm text-gray-900 mt-1 font-medium">Next charge {rupees(mandate.next_notice.amount)} on {niceDate(mandate.next_notice.on)}</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {!mandate && <Button onClick={start} className="bg-primary hover:bg-primary/90">Set Up AutoPay</Button>}
          {mandate?.status === "pending" && mandate.test_mode && (
            <Button onClick={approve} className="flex items-center gap-2 bg-primary hover:bg-primary/90"><CheckCircle2 className="w-4 h-4" />Approve (test)</Button>
          )}
          {mandate && <Button variant="outline" onClick={stop} className="flex items-center gap-1 border-gray-200 hover:border-red-500 hover:text-red-600"><XCircle className="w-4 h-4" />Stop</Button>}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold text-gray-900">AutoPay for {child}</DialogTitle>
            <DialogDescription>On the day you pick, what's due is taken from your UPI account, never more than your limit. You can stop it any time.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Most to take in a month (₹)</Label>
              <Input value={cap} onChange={(e) => setCap(e.target.value)} inputMode="decimal" className="h-11 border-gray-200 focus:border-primary" />
              {paise > CAP && <p className="text-xs text-red-600">AutoPay can take up to ₹15,000 at a time</p>}
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Day of the month</Label>
              <Select value={day} onValueChange={setDay}>
                <SelectTrigger className="h-11 border-gray-200"><SelectValue /></SelectTrigger>
                <SelectContent>{Array.from({ length: 28 }, (_, i) => String(i + 1)).map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" className="flex-1 h-11 border-gray-200" onClick={() => setOpen(false)}>Cancel</Button>
              <Button className="flex-1 h-11 bg-primary hover:bg-primary/90" disabled={busy || !(paise > 0) || paise > CAP} onClick={create}>Continue</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
