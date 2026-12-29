/** The UDISE+ and identity parts of admission: what the government forms ask about each
 * student. All optional, so a school can fill them in over time. */
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Checkbox } from "./ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Landmark } from "lucide-react";

export interface GovFields {
  admissionDate: string;
  motherTongue: string;
  minority: string;
  previousStatus: string;
  bpl: boolean;
  aay: boolean;
  ews: boolean;
  cwsn: boolean;
  impairment: string;
  disabilityPercent: string;
  notIndian: boolean;
  aadhaar: string;
  pen: string;
  apaar: string;
}

export const EMPTY_GOV: GovFields = {
  admissionDate: "", motherTongue: "", minority: "", previousStatus: "", bpl: false, aay: false, ews: false,
  cwsn: false, impairment: "", disabilityPercent: "", notIndian: false, aadhaar: "", pen: "", apaar: "",
};

const LANGUAGES = ["hindi", "english", "rajasthani", "marathi", "gujarati", "punjabi", "bengali", "odia", "assamese",
  "urdu", "tamil", "telugu", "kannada", "malayalam", "konkani", "nepali", "sindhi", "other"];
const MINORITY: [string, string][] = [["none", "None"], ["muslim", "Muslim"], ["christian", "Christian"], ["sikh", "Sikh"],
  ["buddhist", "Buddhist"], ["parsi", "Parsi"], ["jain", "Jain"]];
const PREVIOUS: [string, string][] = [["other_school", "Another school"], ["anganwadi", "Anganwadi or pre-school"],
  ["not_studying", "Wasn't studying"], ["same_school", "This school"]];
// The 21 disabilities in the schedule of the RPwD Act 2016, in that order
export const IMPAIRMENTS = ["Blindness", "Low vision", "Leprosy cured", "Hearing impairment", "Locomotor disability",
  "Dwarfism", "Intellectual disability", "Mental illness", "Autism spectrum disorder", "Cerebral palsy",
  "Muscular dystrophy", "Chronic neurological condition", "Specific learning disability", "Multiple sclerosis",
  "Speech and language disability", "Thalassemia", "Haemophilia", "Sickle cell disease", "Multiple disabilities",
  "Acid attack victim", "Parkinson's disease"];

/** Only digits, for Aadhaar, PEN and APAAR. */
const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);

export function govErrors(g: GovFields): string | null {
  if (g.aadhaar && g.aadhaar.length !== 12) return "Aadhaar has 12 digits";
  if (g.apaar && g.apaar.length !== 12) return "An APAAR ID has 12 digits";
  if (g.pen && (g.pen.length < 11 || g.pen.length > 20)) return "PEN is 11 to 20 digits";
  const pct = parseInt(g.disabilityPercent, 10);
  if (g.disabilityPercent && (!(pct >= 0) || pct > 100)) return "Disability percent runs from 0 to 100";
  return null;
}

/** The fields of the create call that come from this card. */
export function govProfile(g: GovFields): Record<string, unknown> {
  const pct = parseInt(g.disabilityPercent, 10);
  return {
    admission_date: g.admissionDate || null,
    mother_tongue: g.motherTongue || null,
    minority: g.minority || null,
    bpl: g.bpl || null,
    aay: g.aay || null,
    ews: g.ews || null,
    cwsn: g.cwsn,
    impairment_code: g.cwsn && g.impairment ? Number(g.impairment) : null,
    disability_percent: g.cwsn && Number.isFinite(pct) ? pct : null,
    indian_national: !g.notIndian,
  };
}

export function StudentGovCard({ value, onChange }: { value: GovFields; onChange: (v: GovFields) => void }) {
  const set = (patch: Partial<GovFields>) => onChange({ ...value, ...patch });
  const box = (key: "bpl" | "aay" | "ews" | "cwsn" | "notIndian", label: string) => (
    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
      <Checkbox checked={value[key]} onCheckedChange={(c) => set({ [key]: c === true } as Partial<GovFields>)} />
      {label}
    </label>
  );
  return (
    <Card className="border-gray-200 shadow-sm">
      <CardHeader className="border-b border-gray-100">
        <CardTitle className="flex items-center gap-3 text-gray-900 text-base">
          <Landmark className="w-5 h-5 text-primary" />
          Government records (UDISE+)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Date of admission</Label>
            <Input type="date" value={value.admissionDate} onChange={(e) => set({ admissionDate: e.target.value })} className="h-11 border-gray-200" />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Before this school</Label>
            <Select value={value.previousStatus} onValueChange={(v) => set({ previousStatus: v })}>
              <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{PREVIOUS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Mother tongue</Label>
            <Select value={value.motherTongue} onValueChange={(v) => set({ motherTongue: v })}>
              <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Minority community</Label>
            <Select value={value.minority} onValueChange={(v) => set({ minority: v })}>
              <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder="Choose" /></SelectTrigger>
              <SelectContent>{MINORITY.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {box("bpl", "Below poverty line (BPL)")}
          {box("aay", "Antyodaya card (AAY)")}
          {box("ews", "Economically weaker section (EWS)")}
          {box("cwsn", "Child with special needs (CWSN)")}
          {box("notIndian", "Not an Indian national")}
        </div>
        {value.cwsn && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Type of disability</Label>
              <Select value={value.impairment} onValueChange={(v) => set({ impairment: v })}>
                <SelectTrigger className="h-11 border-gray-200"><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>{IMPAIRMENTS.map((l, i) => <SelectItem key={l} value={String(i + 1)}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Disability percent (certificate)</Label>
              <Input inputMode="numeric" value={value.disabilityPercent} onChange={(e) => set({ disabilityPercent: digits(e.target.value, 3) })} className="h-11 border-gray-200" />
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">Aadhaar number</Label>
            <Input inputMode="numeric" autoComplete="off" value={value.aadhaar} onChange={(e) => set({ aadhaar: digits(e.target.value, 12) })} placeholder="12 digits" className="h-11 border-gray-200 font-mono" />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">PEN</Label>
            <Input inputMode="numeric" value={value.pen} onChange={(e) => set({ pen: digits(e.target.value, 20) })} placeholder="From UDISE+" className="h-11 border-gray-200 font-mono" />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-gray-700">APAAR ID</Label>
            <Input inputMode="numeric" value={value.apaar} onChange={(e) => set({ apaar: digits(e.target.value, 12) })} placeholder="12 digits" className="h-11 border-gray-200 font-mono" />
          </div>
        </div>
        <p className="text-xs text-gray-500">Aadhaar is stored locked; staff see only its last four digits.</p>
      </CardContent>
    </Card>
  );
}
