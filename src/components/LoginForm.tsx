import { useState } from "react";
import { motion } from "motion/react";
import { Eye, EyeOff, User, Lock, Info } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Alert, AlertDescription } from "./ui/alert";
import ForgotPasswordModal from "./ForgotPasswordModal";
import { rememberedBrand } from "../lib/api/branding";
import { PoweredBy, SchoolBadge } from "./brand/SchoolBrand";
import { User as UserType } from "../App";
import { errorMessage } from "../lib/api/client";
import { OrgOption, SignInResult, chooseOrganisation, isSetupRequired, signInWithPassword, signOut, verifyTwoStepCode } from "../lib/api/auth";
import { refreshSession } from "../lib/api/client";
import AuthenticatorSetup from "./AuthenticatorSetup";
import { loadSession, toLegacyUser } from "../lib/api/session";

interface LoginFormProps {
  onLogin?: (loginResult: any) => void;
  dummyUsers?: UserType[];
  /** Signed in already, but the role needs an authenticator app set up first. */
  startWithSetup?: boolean;
}

export default function LoginForm({ onLogin, dummyUsers = [], startWithSetup = false }: LoginFormProps) {
  // The school last used on this device leads; SkoolHaus is the fallback
  const [school] = useState(() => rememberedBrand());
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [step, setStep] = useState<"password" | "code" | "org" | "setup">(startWithSetup ? "setup" : "password");
  const [ticket, setTicket] = useState("");
  const [code, setCode] = useState("");
  const [orgOptions, setOrgOptions] = useState<OrgOption[]>([]);

  // Sign-in can ask for a two-step code, or for one of several organisations, before it ends.
  const finish = async (result: SignInResult) => {
    if (result.status === "mfa_required" && result.ticket) {
      setTicket(result.ticket);
      setCode("");
      setStep("code");
      return;
    }
    if (result.status === "choose_organisation" && result.ticket) {
      setTicket(result.ticket);
      setOrgOptions(result.options || []);
      setStep("org");
      return;
    }
    let session;
    try {
      session = await loadSession();
    } catch (err) {
      // The role needs an authenticator app, and this account has none yet.
      if (isSetupRequired(err)) {
        setStep("setup");
        return;
      }
      throw err;
    }
    const user = toLegacyUser(session);
    if (onLogin) {
      onLogin(user);
    }
  };

  // After setup the token still says "setup only", so get a fresh one before opening the app.
  const afterSetup = async () => {
    if (!(await refreshSession())) throw new Error("Please sign in again.");
    const user = toLegacyUser(await loadSession());
    if (onLogin) onLogin(user);
  };

  const leaveSetup = async () => {
    try {
      await signOut();
    } catch {
      // Signed out on this device either way
    }
    setPassword("");
    setStep("password");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (step === "code") {
        await finish(await verifyTwoStepCode(ticket, code));
      } else {
        await finish(await signInWithPassword(username, password));
      }
    } catch (err) {
      setError(errorMessage(err, "An error occurred. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleChooseOrg = async (accountId: string) => {
    setLoading(true);
    setError("");
    try {
      await finish(await chooseOrganisation(ticket, accountId));
    } catch (err) {
      setError(errorMessage(err, "An error occurred. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  // Removed quickLogin and demo credentials logic

  return (
    <>
      <div className="min-h-screen flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="w-full max-w-md"
        >
          <motion.div
            whileHover={{ scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            <Card className="border-0 shadow-2xl backdrop-blur-md bg-white/95 rounded-3xl overflow-hidden transition-all duration-300 hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]">
              <CardHeader className="text-center pb-6 pt-8">
                {/* Logo with enhanced bubbling animation and transparent background */}
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ 
                    type: "spring", 
                    stiffness: 260, 
                    damping: 20, 
                    delay: 0.5 
                  }}
                  className="flex justify-center mb-6"
                >
                  <motion.div
                    className="animate-logo-bubble-pop animate-logo-gentle-glow"
                    whileHover={{ scale: 1.1 }}
                    transition={{ type: "spring", stiffness: 400 }}
                  >
                    {school ? (
                      <SchoolBadge name={school.name} logo={school.logo} size={96} rounded="xl" />
                    ) : (
                      <img src="/brand/skoolhaus-icon.svg" alt="SkoolHaus" className="h-24 w-24" style={{ imageRendering: "pixelated" }} />
                    )}
                  </motion.div>
                </motion.div>

                {/* Main Heading with beautiful typography */}
                <motion.h1
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.7 }}
                  className="text-3xl font-semibold text-gray-900 mb-3"
                >
                  {step === "setup" ? "Set up your authenticator app" : school ? `Welcome to ${school.name}` : "Welcome to SkoolHaus"}
                </motion.h1>

                {/* Tagline with beautiful typography */}
                <motion.p
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.8 }}
                  className="text-gray-600 mb-6"
                >
                  {step === "setup"
                    ? "Your role signs in with a code from your phone as well as your password."
                    : "Empowering Schools, Teachers & Students"}
                </motion.p>
              </CardHeader>

              <CardContent className="px-8 pb-8">
                {/* Error Alert */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4"
                  >
                    <Alert variant="destructive">
                      <AlertDescription className="text-sm">
                        {error}
                      </AlertDescription>
                    </Alert>
                  </motion.div>
                )}

                {step === "setup" ? (
                  <AuthenticatorSetup onDone={afterSetup} onCancel={leaveSetup} cancelLabel="Sign out" />
                ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {step === "password" && (<>
                  {/* Username Field */}
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 1.0 }}
                    className="space-y-2"
                  >
                    <Label 
                      htmlFor="username" 
                      className="text-gray-700 font-medium"
                    >
                      Email or phone
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <Input
                        id="username"
                        type="text"
                        autoComplete="username"
                        placeholder="Enter your email or phone number"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="pl-10 h-12 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 focus:shadow-lg transition-all duration-300 bg-white/80"
                        required
                      />
                    </div>
                  </motion.div>

                  {/* Password Field */}
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5, delay: 1.2 }}
                    className="space-y-2"
                  >
                    <Label 
                      htmlFor="password" 
                      className="text-gray-700 font-medium"
                    >
                      Password
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-10 pr-10 h-12 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 focus:shadow-lg transition-all duration-300 bg-white/80"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </motion.div>

                  {/* Remember Me & Forgot Password */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 1.4 }}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="remember"
                        checked={rememberMe}
                        onCheckedChange={setRememberMe}
                        className="border-gray-300 data-[state=checked]:bg-skoolhaus-blue data-[state=checked]:border-skoolhaus-blue"
                      />
                      <Label 
                        htmlFor="remember" 
                        className="text-sm text-gray-600"
                      >
                        Remember me
                      </Label>
                    </div>
                    
                    <motion.button
                      type="button"
                      onClick={() => setShowForgotModal(true)}
                      className="text-sm text-skoolhaus-blue hover:text-skoolhaus-navy transition-colors font-medium"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      Forgot Password?
                    </motion.button>
                  </motion.div>

                  </>)}

                  {step === "code" && (
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5 }}
                    className="space-y-2"
                  >
                    <Label 
                      htmlFor="code" 
                      className="text-gray-700 font-medium"
                    >
                      Code from your authenticator app
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                      <Input
                        id="code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="Enter the 6-digit code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className="pl-10 h-12 rounded-xl border-2 border-gray-200 focus:border-skoolhaus-blue focus:ring-skoolhaus-blue/20 focus:shadow-lg transition-all duration-300 bg-white/80"
                        required
                        autoFocus
                      />
                    </div>
                  </motion.div>
                  )}

                  {step === "org" && (
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5 }}
                    className="space-y-2"
                  >
                    <Label className="text-gray-700 font-medium">
                      Choose where to sign in
                    </Label>
                    {orgOptions.map((o) => (
                      <button
                        key={o.account_id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleChooseOrg(o.account_id)}
                        className="w-full h-12 px-4 text-left rounded-xl border-2 border-gray-200 hover:border-skoolhaus-blue transition-all duration-300 bg-white/80 text-gray-900 font-medium"
                      >
                        {o.org_name?.en || Object.values(o.org_name || {})[0] || "Organisation"}
                      </button>
                    ))}
                  </motion.div>
                  )}

                  {/* Login Button - Updated with modern styling */}
                  {step !== "org" && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 1.6 }}
                  >
                    <motion.div
                      whileHover={{ scale: 1.02, boxShadow: "0 10px 30px rgba(59, 130, 246, 0.3)" }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      <Button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 rounded-xl bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green hover:from-blue-600 hover:to-green-600 text-white font-semibold shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden relative group"
                      >
                        {/* Ripple effect */}
                        <motion.div
                          className="absolute inset-0 bg-white/20 rounded-xl"
                          initial={{ scale: 0, opacity: 0 }}
                          whileTap={{ scale: 2, opacity: [0, 1, 0] }}
                          transition={{ duration: 0.4 }}
                        />
                        
                        {/* Button content */}
                        <div className="relative z-10 flex items-center justify-center">
                          {loading ? (
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                            />
                          ) : (
                            step === "code" ? "Verify" : "Sign In"
                          )}
                        </div>
                        
                        {/* Hover glow effect */}
                        <motion.div
                          className="absolute inset-0 bg-gradient-to-r from-blue-400/20 to-green-400/20 rounded-xl"
                          initial={{ opacity: 0 }}
                          whileHover={{ opacity: 1 }}
                          transition={{ duration: 0.3 }}
                        />
                      </Button>
                    </motion.div>
                  </motion.div>
                  )}
                </form>
                )}

                {/* Additional Options */}
                {step !== "setup" && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 1.8 }}
                  className="mt-8 text-center"
                >
                  <p className="text-sm text-gray-600">
                    Don't have an account?{" "}
                    <motion.a
                      href="#"
                      className="text-skoolhaus-blue hover:text-skoolhaus-navy transition-colors font-medium"
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      Contact Administrator
                    </motion.a>
                  </p>
                </motion.div>
                )}
                <div className="flex justify-center mt-6">
                  <PoweredBy height={12} />
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      </div>

      {/* Forgot Password Modal */}
      <ForgotPasswordModal 
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
      />
    </>
  );
}