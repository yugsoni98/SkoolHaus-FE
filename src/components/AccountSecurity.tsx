import { useState } from "react";
import { KeyRound, Lock, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Alert, AlertDescription } from "./ui/alert";
import AuthenticatorSetup from "./AuthenticatorSetup";
import { changePassword, removeAuthenticator } from "../lib/api/auth";
import { errorMessage } from "../lib/api/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether this account has an authenticator app now. */
  mfaEnabled: boolean;
  onMfaChange?: (enabled: boolean) => void;
}

const field =
  "pl-10 h-11 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 bg-white/80";

/** The signed-in person's own password and authenticator app. */
export default function AccountSecurity({ open, onOpenChange, mfaEnabled, onMfaChange }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [settingUp, setSettingUp] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [enabled, setEnabled] = useState(mfaEnabled);

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (next !== again) {
      setError("The two new passwords are different.");
      return;
    }
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      toast.success("Password changed. Your other devices are signed out.");
    } catch (err) {
      setError(errorMessage(err, "Couldn't change the password."));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await removeAuthenticator();
      setEnabled(false);
      onMfaChange?.(false);
      setConfirmRemove(false);
      toast.success("Authenticator app removed");
    } catch (err) {
      setError(errorMessage(err, "Couldn't remove the authenticator app."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setSettingUp(false);
          setConfirmRemove(false);
          setError("");
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>Account settings</DialogTitle>
          <DialogDescription>Your password and the authenticator app you sign in with.</DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription className="text-sm">{error}</AlertDescription>
          </Alert>
        )}

        <section className="space-y-4 rounded-2xl border border-gray-100 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-skoolhaus-blue" />
              <h3 className="font-medium text-gray-900">Authenticator app</h3>
            </div>
            <Badge className={enabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}>
              {enabled ? "On" : "Off"}
            </Badge>
          </div>
          {settingUp ? (
            <AuthenticatorSetup
              onDone={() => {
                setSettingUp(false);
                setEnabled(true);
                onMfaChange?.(true);
                toast.success("Authenticator app is on");
              }}
              onCancel={() => setSettingUp(false)}
            />
          ) : enabled ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">
                Each sign-in asks for a code from your phone. If you lose it, use one of your backup codes.
              </p>
              {confirmRemove ? (
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setConfirmRemove(false)}>
                    Keep it
                  </Button>
                  <Button disabled={busy} className="flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white" onClick={remove}>
                    <ShieldOff className="w-4 h-4 mr-2" />
                    Remove it
                  </Button>
                </div>
              ) : (
                <Button variant="outline" className="rounded-xl" onClick={() => setConfirmRemove(true)}>
                  Remove authenticator app
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">
                Add a code from your phone to each sign-in, so a stolen password alone can't open your account.
              </p>
              <Button
                className="rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white"
                onClick={() => {
                  setError("");
                  setSettingUp(true);
                }}
              >
                Set up authenticator app
              </Button>
            </div>
          )}
        </section>

        <form onSubmit={savePassword} className="space-y-3 rounded-2xl border border-gray-100 p-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-skoolhaus-orange" />
            <h3 className="font-medium text-gray-900">Change password</h3>
          </div>
          {[
            { id: "pw-current", label: "Current password", value: current, set: setCurrent, auto: "current-password" },
            { id: "pw-new", label: "New password", value: next, set: setNext, auto: "new-password" },
            { id: "pw-again", label: "New password again", value: again, set: setAgain, auto: "new-password" },
          ].map((f) => (
            <div key={f.id} className="space-y-1">
              <Label htmlFor={f.id} className="text-gray-700 text-sm">
                {f.label}
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <Input
                  id={f.id}
                  type="password"
                  autoComplete={f.auto}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className={field}
                  required
                />
              </div>
            </div>
          ))}
          <Button type="submit" disabled={busy} className="rounded-xl bg-skoolhaus-blue text-white">
            Change password
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
