import { useState, useEffect, useCallback } from "react";
import { DataLoader } from "./LoadingScreen";
import { motion } from "motion/react";
import { BarChart3, Download, CalendarDays, Wallet, AlertTriangle } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Label } from "./ui/label";
import { toast } from "sonner@2.0.3";
import { report, saveCsv, type ReportKind } from "../lib/api/fees";
import { activeYear } from "../lib/api/academic";
import { errorMessage } from "../lib/api/client";

const isoToday = () => new Date().toISOString().slice(0, 10);

const REPORTS: { kind: ReportKind; title: string; about: string; icon: typeof BarChart3; bg: string; fg: string }[] = [
  { kind: "day-book", title: "Day Book", about: "Every receipt taken on a day, with totals by mode", icon: CalendarDays, bg: "bg-blue-50", fg: "text-blue-600" },
  { kind: "collection", title: "Collection", about: "Money received each day between two dates", icon: Wallet, bg: "bg-emerald-50", fg: "text-emerald-600" },
  { kind: "defaulters", title: "Defaulters", about: "Students with overdue fees and their parents' numbers", icon: AlertTriangle, bg: "bg-red-50", fg: "text-red-600" },
];

export default function FeeReports() {
  const [kind, setKind] = useState<ReportKind>("day-book");
  const [on, setOn] = useState(isoToday());
  const [start, setStart] = useState(isoToday().slice(0, 8) + "01");
  const [end, setEnd] = useState(isoToday());
  const [data, setData] = useState<{ header: string[]; rows: string[][]; csv: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    activeYear().then((y) => y && setStart(y.start_date)).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = kind === "day-book" ? { on } : kind === "collection" ? { start, end } : { as_of: on };
      setData(await report(kind, q));
    } catch (e) {
      setData(null);
      toast.error(errorMessage(e, "Failed to load the report"));
    } finally {
      setLoading(false);
    }
  }, [kind, on, start, end]);

  useEffect(() => { void load(); }, [load]);

  const current = REPORTS.find((r) => r.kind === kind)!;
  const fileName = kind === "collection" ? `fee-collection-${start}-to-${end}.csv` : `fee-${kind}-${on}.csv`;
  const isTotal = (r: string[]) => /^total/i.test(r[0] || "");

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <BarChart3 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Fee Reports</h1>
            <p className="text-gray-600 mt-1">Day book, collection and defaulters, ready for the accountant</p>
          </div>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {REPORTS.map((r) => (
          <Card key={r.kind} onClick={() => setKind(r.kind)} className={`cursor-pointer transition-shadow hover:shadow-md ${kind === r.kind ? "border-primary ring-2 ring-primary/20" : "border-gray-200"}`}>
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 ${r.bg} rounded-xl flex items-center justify-center`}>
                  <r.icon className={`w-6 h-6 ${r.fg}`} />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">{r.title}</p>
                  <p className="text-sm text-gray-600 mt-1">{r.about}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6 flex flex-col lg:flex-row gap-4 lg:items-end justify-between">
        <div className="flex flex-wrap gap-4">
          {kind === "collection" ? (
            <>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">From</Label>
                <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-11 w-44 border-gray-200 focus:border-primary" />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">To</Label>
                <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-11 w-44 border-gray-200 focus:border-primary" />
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">{kind === "day-book" ? "Date" : "Overdue as of"}</Label>
              <Input type="date" value={on} max={isoToday()} onChange={(e) => setOn(e.target.value)} className="h-11 w-44 border-gray-200 focus:border-primary" />
            </div>
          )}
        </div>
        <Button variant="outline" disabled={!data} onClick={() => data && saveCsv(data.csv, fileName)} className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary">
          <Download className="w-4 h-4" />
          Download {current.title} CSV
        </Button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              {(data?.header || []).map((h) => (
                <TableHead key={h} className="font-semibold text-gray-900 py-4 whitespace-nowrap">{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.rows.map((r, i) => (
              <TableRow key={i} className={`border-b border-gray-50 ${isTotal(r) ? "bg-gray-50 font-semibold" : "hover:bg-gray-50/50"}`}>
                {r.map((c, j) => (
                  <TableCell key={j} className={`whitespace-nowrap ${/^-?\d+(\.\d+)?$/.test(c) ? "font-mono text-right" : ""}`}>{c}</TableCell>
                ))}
              </TableRow>
            ))}
            {!loading && data && data.rows.length === 0 && (
              <TableRow><TableCell colSpan={Math.max(1, data.header.length)} className="text-center text-gray-500 py-12">Nothing for these dates</TableCell></TableRow>
            )}
            {loading && (
              <TableRow><TableCell colSpan={Math.max(1, data?.header.length || 1)} className="p-0"><DataLoader label="Loading report" /></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
