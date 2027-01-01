import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, Download, KeyRound, Lock, Send, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { Alert, AlertDescription } from "./ui/alert";
import {
  AuthenticatorSecret,
  SetupProof,
  confirmAuthenticator,
  isSetupCodeRequired,
  sendAuthenticatorSetupCode,
  startAuthenticatorSetup,
} from "../lib/api/auth";
import { errorMessage } from "../lib/api/client";
import { qrSvgPath } from "../lib/qr";

interface Props {
  /** Called once the backup codes are saved and the person carries on. */
  onDone: () => void | Promise<void>;
  onCancel?: () => void;
  cancelLabel?: string;
}

type Step = "verify" | "scan" | "code" | "codes";

function grouped(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

/** Scan or type the key, check one code, then keep the backup codes. A sign-in that may
 * only set up the app first proves the account's phone or email with a one-time code. */
export default function AuthenticatorSetup({ onDone, onCancel, cancelLabel = "Cancel" }: Props) {
  const [step, setStep] = useState<Step>("scan");
  const [setup, setSetup] = useState<AuthenticatorSecret | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<"key" | "codes" | null>(null);
  const [needsProof, setNeedsProof] = useState(false);
  const [challenge, setChallenge] = useState<{ challenge_id: string; sent_to: string } | null>(null);
  const [proofCode, setProofCode] = useState("");

  const start = async (proof?: SetupProof) => {
    setBusy(true);
    setError("");
    try {
      setSetup(await startAuthenticatorSetup(proof));
      setStep("scan");
      setCode("");
    } catch (err) {
      if (!proof && isSetupCodeRequired(err)) {
        setNeedsProof(true);
        setStep("verify");
      } else {
        setError(errorMessage(err, proof ? "That code didn't work. Please check it or send a new one." : "Couldn't start the setup. Please try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    setBusy(true);
    setError("");
    try {
      setChallenge(await sendAuthenticatorSetupCode());
      setProofCode("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't send the code. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (challenge) void start({ challenge_id: challenge.challenge_id, code: proofCode });
  };

  // Start once; a second start would replace the key the person is about to scan.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  }, []);

  const qr = useMemo(() => (setup ? qrSvgPath(setup.otpauth_uri) : null), [setup]);

  const copy = async (text: string, what: "key" | "codes") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Couldn't copy here. Please select the text and copy it.");
    }
  };

  const download = () => {
    const body = [
      "SkoolHaus backup codes",
      "Each code works once, in place of a code from your authenticator app.",
      "",
      ...codes,
      "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "skoolhaus-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      setCodes(await confirmAuthenticator(code));
      setStep("codes");
    } catch (err) {
      setError(errorMessage(err, "That code didn't work. Please try the newest code."));
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      await onDone();
    } catch (err) {
      setError(errorMessage(err, "Something went wrong. Please sign in again."));
      setBusy(false);
    }
  };

  const steps: { key: Step; label: string }[] = [
    ...(needsProof ? [{ key: "verify" as Step, label: "Verify" }] : []),
    { key: "scan", label: "Add" },
    { key: "code", label: "Check" },
    { key: "codes", label: "Save codes" },
  ];
  const at = steps.findIndex((s) => s.key === step);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-center gap-2">
        {steps.map((s, i) => (
          <div key={s.key} className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
                i < at ? "bg-skoolhaus-green text-white" : i === at ? "bg-skoolhaus-blue text-white" : "bg-gray-100 text-gray-500"
              }`}
            >
              {i < at ? <Check className="w-4 h-4" /> : i + 1}
            </div>
            <span className={`text-xs ${i === at ? "text-gray-900 font-medium" : "text-gray-500"}`}>{s.label}</span>
            {i < steps.length - 1 && <div className="w-6 h-px bg-gray-200" />}
          </div>
        ))}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="text-sm">{error}</AlertDescription>
        </Alert>
      )}

      {step === "verify" && (
        <motion.form
          data-testid="setup-verify"
          onSubmit={verify}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-5"
        >
          <div className="flex items-start gap-3 text-sm text-gray-600">
            <Send className="w-5 h-5 text-skoolhaus-blue shrink-0 mt-0.5" />
            <p>
              {challenge
                ? `We sent a one-time code to ${challenge.sent_to}. Type it here to carry on.`
                : "To keep your account safe, we first check it's you. We'll send a one-time code to the phone or email on your account."}
            </p>
          </div>
          {challenge && (
            <div className="space-y-2">
              <Label htmlFor="setup-verify-code" className="text-gray-700 font-medium">
                One-time code
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <Input
                  id="setup-verify-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter the 6-digit code"
                  value={proofCode}
                  maxLength={7}
                  onChange={(e) => setProofCode(e.target.value.replace(/[^\d ]/g, ""))}
                  className="pl-10 h-12 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 bg-white/80 tracking-widest"
                  autoFocus
                  required
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={sendCode}
                className="text-xs text-skoolhaus-blue hover:underline disabled:opacity-50"
              >
                Send a new code
              </button>
            </div>
          )}
          <div className="flex gap-3">
            {onCancel && (
              <Button type="button" variant="outline" className="flex-1 h-12 rounded-xl" onClick={onCancel}>
                {cancelLabel}
              </Button>
            )}
            {challenge ? (
              <Button
                type="submit"
                disabled={busy || proofCode.replace(/\s/g, "").length !== 6}
                className="flex-1 h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium"
              >
                {busy ? "Checking..." : "Check code"}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={busy}
                onClick={sendCode}
                className="flex-1 h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium"
              >
                {busy ? "Sending..." : "Send the code"}
              </Button>
            )}
          </div>
        </motion.form>
      )}

      {step === "scan" && (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          <div className="flex items-start gap-3 text-sm text-gray-600">
            <Smartphone className="w-5 h-5 text-skoolhaus-blue shrink-0 mt-0.5" />
            <p>
              Open an authenticator app such as Google Authenticator, Microsoft Authenticator or Authy, add an
              account, and scan this code.
            </p>
          </div>
          <div className="flex justify-center">
            <div className="p-3 bg-white rounded-2xl border-2 border-gray-200 shadow-sm">
              {qr ? (
                <svg
                  role="img"
                  aria-label="QR code for your authenticator app"
                  viewBox={`0 0 ${qr.size} ${qr.size}`}
                  width={208}
                  height={208}
                  shapeRendering="crispEdges"
                >
                  <rect width={qr.size} height={qr.size} fill="#ffffff" />
                  <path d={qr.path} fill="#111827" />
                </svg>
              ) : (
                <div className="w-52 h-52 rounded-xl bg-gray-100 animate-pulse" />
              )}
            </div>
          </div>
          {setup && (
            <div className="space-y-2">
              <Label className="text-gray-700 font-medium">Can't scan? Type this key instead</Label>
              <div className="flex items-center gap-2">
                <code
                  data-testid="totp-secret"
                  className="flex-1 px-3 py-2.5 rounded-xl border-2 border-gray-200 bg-gray-50 text-sm font-mono tracking-wider text-gray-900 break-all select-all"
                >
                  {grouped(setup.secret)}
                </code>
                <Button type="button" variant="outline" className="rounded-xl h-11" onClick={() => copy(setup.secret, "key")}>
                  {copied === "key" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              </div>
              <p className="text-xs text-gray-500">Choose "time based" if the app asks.</p>
            </div>
          )}
          <div className="flex gap-3">
            {onCancel && (
              <Button type="button" variant="outline" className="flex-1 h-12 rounded-xl" onClick={onCancel}>
                {cancelLabel}
              </Button>
            )}
            <Button
              type="button"
              disabled={!setup || busy}
              onClick={() => setStep("code")}
              className="flex-1 h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium"
            >
              I've added it
            </Button>
          </div>
        </motion.div>
      )}

      {step === "code" && (
        <motion.form onSubmit={check} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="totp-code" className="text-gray-700 font-medium">
              Code from your authenticator app
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <Input
                id="totp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Enter the 6-digit code"
                value={code}
                maxLength={7}
                onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
                className="pl-10 h-12 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 bg-white/80 tracking-widest"
                autoFocus
                required
              />
            </div>
            <p className="text-xs text-gray-500">The code changes every 30 seconds. Type the one showing now.</p>
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1 h-12 rounded-xl" onClick={() => setStep("scan")}>
              Back
            </Button>
            <Button
              type="submit"
              disabled={busy || code.replace(/\s/g, "").length !== 6}
              className="flex-1 h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium"
            >
              {busy ? "Checking..." : "Check code"}
            </Button>
          </div>
        </motion.form>
      )}

      {step === "codes" && (
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          <div className="flex items-start gap-3 text-sm text-gray-600">
            <KeyRound className="w-5 h-5 text-skoolhaus-orange shrink-0 mt-0.5" />
            <p>
              Your authenticator app is set up. Keep these backup codes somewhere safe. Each one signs you in once if
              you lose your phone, and they won't be shown again.
            </p>
          </div>
          <div data-testid="backup-codes" className="grid grid-cols-2 gap-2 p-4 rounded-2xl border-2 border-gray-200 bg-gray-50">
            {codes.map((c) => (
              <code key={c} className="text-center font-mono text-sm text-gray-900 py-1">
                {c}
              </code>
            ))}
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => copy(codes.join("\n"), "codes")}>
              {copied === "codes" ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
              Copy
            </Button>
            <Button type="button" variant="outline" className="flex-1 h-11 rounded-xl" onClick={download}>
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="codes-saved"
              checked={saved}
              onCheckedChange={(v) => setSaved(v === true)}
              className="border-gray-300 data-[state=checked]:bg-skoolhaus-blue data-[state=checked]:border-skoolhaus-blue"
            />
            <Label htmlFor="codes-saved" className="text-sm text-gray-600">
              I've saved my backup codes
            </Label>
          </div>
          <Button
            type="button"
            disabled={!saved || busy}
            onClick={finish}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white font-medium"
          >
            <ShieldCheck className="w-4 h-4 mr-2" />
            {busy ? "Opening..." : "Continue"}
          </Button>
        </motion.div>
      )}
    </div>
  );
}
