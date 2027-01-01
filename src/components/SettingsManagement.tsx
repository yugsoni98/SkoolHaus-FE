/** Settings: each module's settings for this school or the whole organisation, drawn
 * from the backend's settings schema so new settings show up by themselves. Same look as
 * the other screens. */
import { useState, useEffect, useCallback, useMemo } from "react";
import { motion } from "motion/react";
import { Settings as SettingsIcon, Save, RotateCcw, Building2, School as SchoolIcon, Lock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Textarea } from "./ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "./ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { toast } from "sonner@2.0.3";
import { ApiError, errorMessage } from "../lib/api/client";
import { schoolName, type Session } from "../lib/api/session";
import {
  settingsSchema, settingValues, saveSettings, fieldErrors, toText, fromText, sameValue,
  type SettingsModule, type SettingField, type SettingValues, type Level, type Source,
} from "../lib/api/settings";
import { DataLoader } from "./LoadingScreen";

type Scope = { organisation?: boolean; schools?: string[] } | undefined;
const reaches = (scope: Scope, level: Level) => !!scope && (!!scope.organisation || (level !== null && (scope.schools || []).includes(level)));

const SOURCE_TONE: Record<Source, string> = {
  school: "bg-blue-50 text-blue-700 border-blue-200",
  organisation: "bg-emerald-50 text-emerald-700 border-emerald-200",
  default: "bg-slate-50 text-slate-600 border-slate-200",
};

function sourceText(source: Source, level: Level): string {
  if (source === "default") return "Default";
  if (source === "school") return "Set for this school";
  return level === null ? "Set for the organisation" : "From the organisation";
}

/** A draft is what the box holds: text for most fields, true/false for a switch. */
type Draft = string | boolean;

export default function SettingsManagement({ session }: { session?: Session | null }) {
  const codes = session?.permissions?.codes || {};
  const read = codes["platform.setting.read"] as Scope;
  const manage = codes["platform.setting.manage"] as Scope;
  const school = session?.school || null;
  const levels = useMemo(() => {
    const out: Level[] = [];
    if (school && reaches(read, school.id)) out.push(school.id);
    if (read?.organisation) out.push(null);
    return out;
  }, [school, read]);
  const [level, setLevel] = useState<Level | undefined>(levels[0]);
  const [schema, setSchema] = useState<SettingsModule[] | null>(null);
  const [values, setValues] = useState<SettingValues | null>(null);
  const [tab, setTab] = useState<string>("");
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    settingsSchema()
      .then((s) => { setSchema(s); setTab((t) => t || s[0]?.key || ""); })
      .catch((e) => setLoadError(errorMessage(e, "Couldn't load the settings")));
  }, []);

  const loadValues = useCallback(async (lvl: Level) => {
    try {
      setValues(await settingValues(lvl));
    } catch (e) {
      setLoadError(errorMessage(e, "Couldn't load the settings"));
    }
  }, []);
  useEffect(() => { if (level !== undefined) { setValues(null); loadValues(level); } }, [level, loadValues]);

  const canSave = level !== undefined && reaches(manage, level);

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm"><SettingsIcon className="w-6 h-6 text-white" /></div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
            <p className="text-gray-600 mt-1">How each part of SkoolHaus works for {level === null ? "every school in the organisation" : schoolName(school) || "this school"}</p>
          </div>
        </div>
        {levels.length > 1 && (
          <div className="inline-flex bg-white rounded-xl border border-gray-200 p-1 shadow-sm" role="group" aria-label="Settings level">
            {levels.map((l) => (
              <button
                key={l ?? "org"}
                type="button"
                data-testid={l === null ? "level-organisation" : "level-school"}
                aria-pressed={level === l}
                onClick={() => setLevel(l)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${level === l ? "bg-primary text-white" : "text-gray-600 hover:text-primary"}`}
              >
                {l === null ? <Building2 className="w-4 h-4" /> : <SchoolIcon className="w-4 h-4" />}
                {l === null ? "Whole organisation" : "This school"}
              </button>
            ))}
          </div>
        )}
      </motion.div>

      {loadError ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">{loadError}</div>
      ) : level === undefined ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center text-gray-600">Choose a school first to see its settings.</div>
      ) : !schema || !values ? (
        <DataLoader label="Loading settings" />
      ) : (
        <>
          {!canSave && (
            <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 mb-6 text-sm">
              <Lock className="w-4 h-4 shrink-0" />
              You can see these settings. Changing them {level === null ? "for the whole organisation needs organisation-wide" : "needs"} permission to change settings.
            </div>
          )}
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-6 flex-wrap h-auto">
              {schema.map((m) => <TabsTrigger key={m.key} value={m.key}>{m.name?.en || m.key}</TabsTrigger>)}
            </TabsList>
            {schema.map((m) => (
              <TabsContent key={m.key} value={m.key}>
                {tab === m.key && (
                  <ModuleForm
                    key={`${m.key}:${level ?? "org"}`}
                    module={m}
                    values={values[m.key] || {}}
                    level={level}
                    canSave={canSave}
                    switchedOff={level !== null && m.kind === "switchable" && !!session && !session.modulesOn.includes(m.key)}
                    onSaved={() => loadValues(level)}
                  />
                )}
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}
    </div>
  );
}

function ModuleForm({ module, values, level, canSave, switchedOff, onSaved }: {
  module: SettingsModule;
  values: SettingValues[string];
  level: Level;
  canSave: boolean;
  switchedOff: boolean;
  onSaved: () => Promise<void>;
}) {
  const current = (f: SettingField) => (f.key in values ? values[f.key].value : f.default);
  const initial = useCallback(
    () => Object.fromEntries(module.fields.map((f) => [f.key, f.type === "boolean" ? !!current(f) : toText(f, current(f))])) as Record<string, Draft>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [module, values],
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>(initial);
  const [clear, setClear] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  useEffect(() => { setDrafts(initial()); setClear(new Set()); }, [initial]);

  const changes = useMemo(() => {
    const out: Record<string, unknown> = {};
    const bad: Record<string, string[]> = {};
    for (const f of module.fields) {
      if (clear.has(f.key)) { out[f.key] = null; continue; }
      const d = drafts[f.key];
      const parsed = typeof d === "boolean" ? { value: d } : fromText(f, d ?? "");
      if (parsed.error) { bad[f.key] = [parsed.error]; continue; }
      if (!sameValue(parsed.value, current(f))) {
        // A blank optional box clears the value here, so the level above applies
        out[f.key] = parsed.value;
      }
    }
    return { out, bad };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafts, clear, module, values]);
  const dirty = Object.keys(changes.out).length > 0 || Object.keys(changes.bad).length > 0;

  const set = (key: string, d: Draft) => {
    setDrafts((x) => ({ ...x, [key]: d }));
    setClear((c) => { if (!c.has(key)) return c; const n = new Set(c); n.delete(key); return n; });
    setErrors((e) => { if (!e[key]) return e; const n = { ...e }; delete n[key]; return n; });
    setSavedAt(null);
  };

  const save = async () => {
    if (Object.keys(changes.bad).length) { setErrors(changes.bad); setFormError("Fix the settings marked below first."); return; }
    if (!Object.keys(changes.out).length) return;
    setBusy(true);
    setErrors({});
    setFormError(null);
    try {
      await saveSettings(module.key, level, changes.out);
      await onSaved();
      setSavedAt(new Date());
      toast.success(`${module.name?.en || module.key} settings saved`);
    } catch (e) {
      const byField = fieldErrors(e);
      setErrors(byField);
      const across = byField[""]?.join(" ");
      setFormError(e instanceof ApiError && e.status === 422 ? (across || e.message) : errorMessage(e, "Couldn't save the settings"));
    } finally {
      setBusy(false);
    }
  };

  const discard = () => { setDrafts(initial()); setClear(new Set()); setErrors({}); setFormError(null); };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200" data-testid={`settings-${module.key}`}>
      {switchedOff && (
        <div className="flex items-center gap-3 bg-slate-50 border-b border-gray-200 text-slate-700 rounded-t-xl px-6 py-3 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
          {module.name?.en || module.key} is switched off for this school. These settings apply once it is switched on.
        </div>
      )}
      {formError && (
        <div className="mx-6 mt-6 bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800" role="alert">{formError}</div>
      )}
      <div className="divide-y divide-gray-100">
        {module.fields.map((f) => {
          const src: Source = values[f.key]?.source || "default";
          const own = level === null ? src === "organisation" : src === "school";
          const clearing = clear.has(f.key);
          const fieldErrs = errors[f.key] || [];
          return (
            <div key={f.key} className="px-6 py-5 grid grid-cols-1 lg:grid-cols-5 gap-4" data-setting={`${module.key}.${f.key}`}>
              <div className="lg:col-span-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Label htmlFor={`set-${module.key}-${f.key}`} className="text-sm font-medium text-gray-900">{f.label}</Label>
                  <Badge variant="outline" className={`text-xs ${SOURCE_TONE[clearing ? "default" : src]}`}>{clearing ? "Will be cleared" : sourceText(src, level)}</Badge>
                </div>
                {f.help && <p className="text-sm text-gray-500 mt-1">{f.help}</p>}
              </div>
              <div className="lg:col-span-3">
                <FieldInput field={f} id={`set-${module.key}-${f.key}`} draft={drafts[f.key]} disabled={!canSave || busy} invalid={fieldErrs.length > 0} onChange={(d) => set(f.key, d)} />
                {fieldErrs.map((m, i) => <p key={i} className="text-sm text-red-600 mt-1.5" data-testid="setting-error">{m}</p>)}
                {canSave && own && !clearing && (
                  <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs text-gray-500 hover:text-primary" onClick={() => { setClear((c) => new Set(c).add(f.key)); setSavedAt(null); }}>
                    <RotateCcw className="w-3 h-3" />{level === null ? "Back to the default" : "Use the organisation's value"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {canSave && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50/60 rounded-b-xl">
          <div className="text-sm text-gray-500" aria-live="polite">
            {savedAt ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700" data-testid="settings-saved"><CheckCircle2 className="w-4 h-4" />Saved</span>
            ) : dirty ? "You have changes that aren't saved yet" : level === null ? "Applies to every school that hasn't set its own value" : "Applies to this school only"}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" disabled={!dirty || busy} onClick={discard} className="border-gray-200 hover:border-primary hover:text-primary">Discard</Button>
            <Button disabled={!dirty || busy} onClick={save} className="flex items-center gap-2 bg-primary hover:bg-primary/90" data-testid="settings-save"><Save className="w-4 h-4" />{busy ? "Saving…" : "Save Changes"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FieldInput({ field, id, draft, disabled, invalid, onChange }: {
  field: SettingField;
  id: string;
  draft: Draft | undefined;
  disabled: boolean;
  invalid: boolean;
  onChange: (d: Draft) => void;
}) {
  const border = invalid ? "border-red-300 focus:border-red-400" : "border-gray-200 focus:border-primary";
  const unit = field.unit ? <span className="text-sm text-gray-500 whitespace-nowrap">{field.unit}</span> : null;
  switch (field.type) {
    case "boolean":
      return <Switch id={id} checked={draft === true} disabled={disabled} onCheckedChange={(on) => onChange(on)} />;
    case "choice":
      return (
        <Select value={String(draft ?? "")} onValueChange={(v) => onChange(v)} disabled={disabled}>
          <SelectTrigger id={id} className={`h-11 ${border}`}><SelectValue placeholder="Choose" /></SelectTrigger>
          <SelectContent>{(field.choices || []).map((c) => <SelectItem key={c} value={c}>{field.choice_labels?.[c] || c}</SelectItem>)}</SelectContent>
        </Select>
      );
    case "integer":
    case "number":
      return (
        <div className="flex items-center gap-3 max-w-xs">
          <Input id={id} type="number" inputMode={field.type === "integer" ? "numeric" : "decimal"} step={field.type === "integer" ? 1 : "any"} min={field.minimum} max={field.maximum}
            value={String(draft ?? "")} placeholder={field.nullable ? "No limit" : undefined} disabled={disabled} aria-invalid={invalid}
            onChange={(e) => onChange(e.target.value)} className={`h-11 ${border}`} />
          {unit}
        </div>
      );
    case "time":
      return <Input id={id} type="time" value={String(draft ?? "")} disabled={disabled} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} className={`h-11 max-w-[10rem] ${border}`} />;
    case "list":
    case "map":
    case "json":
      return (
        <div className="flex items-start gap-3">
          <Textarea id={id} value={String(draft ?? "")} disabled={disabled} aria-invalid={invalid} rows={field.type === "list" ? 4 : 6}
            onChange={(e) => onChange(e.target.value)} className={`${border} ${field.type === "list" ? "" : "font-mono text-sm"}`} />
          {unit}
        </div>
      );
    default:
      return (
        <div className="flex items-center gap-3">
          <Input id={id} value={String(draft ?? "")} maxLength={field.max_length} placeholder={field.nullable ? "Leave blank for none" : undefined} disabled={disabled} aria-invalid={invalid}
            onChange={(e) => onChange(e.target.value)} className={`h-11 ${border} ${/pattern|code/i.test(field.key) ? "font-mono" : ""}`} />
          {unit}
        </div>
      );
  }
}
