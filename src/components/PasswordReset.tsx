import { useState } from "react";
import type React from "react";
import { motion } from "motion/react";
import { Eye, EyeOff, Lock, CheckCircle, Save } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { toast } from "sonner";
import { User } from "../App";

interface PasswordResetProps {
  currentUser: User;
  onPasswordReset: () => void;
}

export default function PasswordReset({ currentUser, onPasswordReset }: PasswordResetProps) {
  const baseUrl = (import.meta as any).env.VITE_API_BASE_URL;
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // ...existing validation code...
    // ...existing password strength code...
    setIsLoading(true);
    try {
      const token = localStorage.getItem("authToken");
  const response = await fetch(`${baseUrl}/auth/change_password`, {
        method: "POST",
        headers: {
          "accept": "application/json",
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          old_password: formData.currentPassword,
          new_password: formData.newPassword
        })
      });
      const resp_json = await response.json();
      setIsLoading(false);
      if (!response.ok) {
        toast.error(resp_json.detail || resp_json.message || "Password change failed");
        return;
      }
      toast.success(resp_json.message || "Password updated successfully!");
      // Ensure local cached login response no longer shows first-time login
      try {
        const loginResponseRaw = localStorage.getItem("loginResponse");
        if (loginResponseRaw) {
          const parsed = JSON.parse(loginResponseRaw);
          if (parsed?.user) {
            parsed.user.login_flag = 1;
            localStorage.setItem("loginResponse", JSON.stringify(parsed));
          }
        }
      } catch (_) {
        // ignore cache update errors
      }

      // If academic year isn't set for admin, move directly to the wizard.
      if (currentUser.acadmic_year_flag === 0 && currentUser.role === 2) {
        try {
          // Update URL optimistically; App will render the wizard on next tick
          if (window.location.pathname !== "/academic-year-setup-wizard") {
            window.history.replaceState({}, "", "/academic-year-setup-wizard");
          }
        } catch (_) {}
      }

      // Notify parent (App) to transition out of PasswordReset
      onPasswordReset();
    } catch (err) {
      setIsLoading(false);
      toast.error("An error occurred. Please try again.");
    }
  };

  const getPasswordStrength = (password: string) => {
    let strength = 0;
    const checks = [
      password.length >= 8,
      /[A-Z]/.test(password),
      /[a-z]/.test(password),
      /\d/.test(password),
      /[!@#$%^&*(),.?":{}|<>]/.test(password)
    ];
    
    strength = checks.filter(Boolean).length;
    
    if (strength <= 2) return { level: "Weak", color: "bg-red-500", percentage: 40 };
    if (strength <= 3) return { level: "Fair", color: "bg-yellow-500", percentage: 60 };
    if (strength <= 4) return { level: "Good", color: "bg-blue-500", percentage: 80 };
    return { level: "Strong", color: "bg-green-500", percentage: 100 };
  };

  const passwordStrength = getPasswordStrength(formData.newPassword);

  return (
    <div className="min-h-screen bg-gradient-to-br from-classhive-light-blue via-white to-classhive-light-green relative overflow-hidden flex items-center justify-center p-4">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        {/* Floating Bubbles */}
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm"
            initial={{ 
              x: Math.random() * window.innerWidth, 
              y: window.innerHeight + 100,
              scale: Math.random() * 0.5 + 0.5
            }}
            animate={{ 
              y: -100,
              x: Math.random() * window.innerWidth
            }}
            transition={{ 
              duration: Math.random() * 10 + 10,
              repeat: Infinity,
              ease: "linear"
            }}
            style={{ left: `${Math.random() * 100}%` }}
          />
        ))}

        {/* Geometric Shapes */}
        <motion.div
          className="absolute top-20 left-20 w-32 h-32 border-2 border-classhive-blue/20 rounded-2xl"
          animate={{ rotate: 360 }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
        />
        <motion.div
          className="absolute bottom-32 right-32 w-24 h-24 bg-gradient-to-br from-classhive-green/20 to-classhive-blue/20 rounded-full"
          animate={{ y: [-20, 20, -20] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {/* Main Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md relative z-10"
      >
        <Card className="glassmorphism border-white/30 shadow-2xl">
          <CardHeader className="text-center pb-6">
            {/* Logo Animation */}
            <motion.div
              className="mx-auto mb-6"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ 
                delay: 0.2,
                type: "spring",
                stiffness: 200,
                damping: 10
              }}
            >
              <div className="w-16 h-16 bg-gradient-to-br from-classhive-blue to-classhive-green rounded-2xl flex items-center justify-center animate-logo-gentle-glow">
                <span className="text-2xl font-bold text-white">C</span>
              </div>
            </motion.div>

            <CardTitle className="text-2xl font-semibold text-gray-900 mb-2">
              Set Your New Password
            </CardTitle>
            <p className="text-gray-600">
              Welcome {currentUser.name}! Please set a new password to continue.
            </p>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Current Password (Optional for first-time) */}
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password (if any)</Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showPasswords.current ? "text" : "password"}
                    value={formData.currentPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, currentPassword: e.target.value }))}
                    className="pr-10"
                    placeholder="Leave blank if first-time login"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                  >
                    {showPasswords.current ? (
                      <EyeOff className="w-4 h-4 text-gray-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-gray-400" />
                    )}
                  </Button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-2">
                <Label htmlFor="newPassword">New Password *</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPasswords.new ? "text" : "password"}
                    value={formData.newPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                    className="pr-10"
                    placeholder="Enter new password"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPasswords(prev => ({ ...prev, new: !prev.new }))}
                  >
                    {showPasswords.new ? (
                      <EyeOff className="w-4 h-4 text-gray-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-gray-400" />
                    )}
                  </Button>
                </div>

                {/* Password Strength Indicator */}
                {formData.newPassword && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Password Strength:</span>
                      <span className={`font-medium ${
                        passwordStrength.level === 'Weak' ? 'text-red-500' :
                        passwordStrength.level === 'Fair' ? 'text-yellow-500' :
                        passwordStrength.level === 'Good' ? 'text-blue-500' :
                        'text-green-500'
                      }`}>
                        {passwordStrength.level}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <motion.div
                        className={`h-2 rounded-full ${passwordStrength.color}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${passwordStrength.percentage}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm Password */}
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm New Password *</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showPasswords.confirm ? "text" : "password"}
                    value={formData.confirmPassword}
                    onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="pr-10"
                    placeholder="Confirm new password"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                  >
                    {showPasswords.confirm ? (
                      <EyeOff className="w-4 h-4 text-gray-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-gray-400" />
                    )}
                  </Button>
                </div>

                {/* Password Match Indicator */}
                {formData.confirmPassword && (
                  <div className="flex items-center gap-2 text-xs">
                    {formData.newPassword === formData.confirmPassword ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span className="text-green-500">Passwords match</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 text-red-500" />
                        <span className="text-red-500">Passwords do not match</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Password Requirements */}
              <div className="bg-gray-50 rounded-lg p-3">
                <p className="text-xs font-medium text-gray-700 mb-2">Password must contain:</p>
                <div className="grid grid-cols-2 gap-1 text-xs text-gray-600">
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${formData.newPassword.length >= 8 ? 'bg-green-500' : 'bg-gray-300'}`} />
                    8+ characters
                  </div>
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${/[A-Z]/.test(formData.newPassword) ? 'bg-green-500' : 'bg-gray-300'}`} />
                    Uppercase letter
                  </div>
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${/[a-z]/.test(formData.newPassword) ? 'bg-green-500' : 'bg-gray-300'}`} />
                    Lowercase letter
                  </div>
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${/\d/.test(formData.newPassword) ? 'bg-green-500' : 'bg-gray-300'}`} />
                    Number
                  </div>
                  <div className="flex items-center gap-1 col-span-2">
                    <div className={`w-2 h-2 rounded-full ${/[!@#$%^&*(),.?":{}|<>]/.test(formData.newPassword) ? 'bg-green-500' : 'bg-gray-300'}`} />
                    Special character (!@#$%^&*)
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-classhive-blue to-classhive-green hover:from-classhive-blue/90 hover:to-classhive-green/90 text-white py-3"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Updating Password...
                  </div>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Reset & Continue
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}