import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Mail, Send, User } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { errorMessage } from "../lib/api/client";
import { confirmPasswordReset, requestPasswordReset } from "../lib/api/auth";

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AnimatedEnvelope = () => {
  return (
    <div className="relative flex justify-center mb-6">
      <motion.div
        className="relative"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
      >
        {/* Envelope Base */}
        <motion.div
          className="w-16 h-12 bg-gradient-to-r from-skoolhaus-orange to-skoolhaus-blue rounded-lg relative overflow-hidden"
          animate={{ 
            rotateY: [0, 5, -5, 0],
            scale: [1, 1.05, 1]
          }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Envelope Flap */}
          <motion.div
            className="absolute -top-2 left-0 w-full h-6 bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green"
            style={{
              clipPath: "polygon(0 100%, 50% 0, 100% 100%)"
            }}
            animate={{
              rotateX: [0, -15, 0],
            }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          
          {/* Mail Icon */}
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            animate={{
              y: [0, -2, 0],
            }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <Mail className="w-6 h-6 text-white" />
          </motion.div>
          
          {/* Sparkles Effect */}
          {Array.from({ length: 3 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-white rounded-full"
              style={{
                top: `${20 + i * 20}%`,
                left: `${80 + i * 5}%`,
              }}
              animate={{
                scale: [0, 1, 0],
                opacity: [0, 1, 0],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                delay: i * 0.5,
                ease: "easeInOut"
              }}
            />
          ))}
        </motion.div>
      </motion.div>
    </div>
  );
};

export default function ForgotPasswordModal({ isOpen, onClose }: ForgotPasswordModalProps) {
  const [identifier, setIdentifier] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");

  // Step 1 asks the backend to send a code; step 2 sets the new password with that code.
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      if (!challengeId) {
        const c = await requestPasswordReset(identifier);
        setChallengeId(c.challenge_id);
      } else {
        await confirmPasswordReset(challengeId, code, newPassword);
        setIsSuccess(true);
        // Auto close after success
        setTimeout(() => {
          handleClose();
        }, 3000);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setIdentifier("");
    setChallengeId("");
    setCode("");
    setNewPassword("");
    setError("");
    setIsSuccess(false);
    setIsLoading(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <motion.div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
          />

          {/* Modal */}
          <motion.div
            className="relative w-full max-w-md glassmorphism rounded-3xl overflow-hidden shadow-2xl"
            initial={{ scale: 0.8, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 50 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
          >
            {/* Close Button */}
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>

            {/* Content */}
            <div className="p-8">
              {!isSuccess ? (
                <>
                  <AnimatedEnvelope />
                  
                  <motion.h2
                    className="text-white text-center mb-2"
                    style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600 }}
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    Reset Your Password
                  </motion.h2>
                  
                  <motion.p
                    className="text-white/80 text-center mb-6 text-sm"
                    style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 400 }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                  >
                    {challengeId ? "Enter the code we sent you and choose a new password." : "Enter your email or phone and we'll send you a code to reset your password."}
                  </motion.p>

                  <motion.form
                    onSubmit={handleSubmit}
                    className="space-y-6"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                  >
                    {error && (
                      <p className="text-sm text-white bg-red-500/40 rounded-xl px-3 py-2" style={{ fontFamily: 'Poppins, sans-serif' }}>
                        {error}
                      </p>
                    )}
                    {!challengeId ? (
                    <div className="space-y-2">
                      <Label 
                        htmlFor="reset-identifier" 
                        className="text-white"
                        style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 500 }}
                      >
                        Email or phone
                      </Label>
                      <div className="relative">
                        <User className="absolute left-3 top-3 h-5 w-5 text-white/60" />
                        <Input
                          id="reset-identifier"
                          type="text"
                          placeholder="Enter your email or phone number"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          className="pl-10 h-12 rounded-xl bg-white/20 border-white/30 text-white placeholder:text-white/60 focus:border-white/60 focus:ring-white/20"
                          style={{ fontFamily: 'Poppins, sans-serif' }}
                          required
                        />
                      </div>
                    </div>
                    ) : (
                    <>
                    <div className="space-y-2">
                      <Label 
                        htmlFor="reset-code" 
                        className="text-white"
                        style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 500 }}
                      >
                        Code
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-5 w-5 text-white/60" />
                        <Input
                          id="reset-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="Enter the 6-digit code"
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          className="pl-10 h-12 rounded-xl bg-white/20 border-white/30 text-white placeholder:text-white/60 focus:border-white/60 focus:ring-white/20"
                          style={{ fontFamily: 'Poppins, sans-serif' }}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label 
                        htmlFor="reset-new-password" 
                        className="text-white"
                        style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 500 }}
                      >
                        New password
                      </Label>
                      <div className="relative">
                        <User className="absolute left-3 top-3 h-5 w-5 text-white/60" />
                        <Input
                          id="reset-new-password"
                          type="password"
                          autoComplete="new-password"
                          placeholder="Enter a new password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="pl-10 h-12 rounded-xl bg-white/20 border-white/30 text-white placeholder:text-white/60 focus:border-white/60 focus:ring-white/20"
                          style={{ fontFamily: 'Poppins, sans-serif' }}
                          required
                        />
                      </div>
                    </div>
                    </>
                    )}

                    <Button
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-12 rounded-xl bg-gradient-to-r from-skoolhaus-orange to-skoolhaus-blue hover:from-skoolhaus-blue hover:to-skoolhaus-green text-white transition-all duration-300 ripple-effect"
                      style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600 }}
                    >
                      {isLoading ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                        />
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          {challengeId ? "Set New Password" : "Send Reset Code"}
                        </>
                      )}
                    </Button>
                  </motion.form>
                </>
              ) : (
                <motion.div
                  className="text-center"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                >
                  <motion.div
                    className="w-16 h-16 bg-skoolhaus-green rounded-full flex items-center justify-center mx-auto mb-4"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 0.5 }}
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.2, type: "spring" }}
                      className="text-white text-2xl"
                      style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 700 }}
                    >
                      ✓
                    </motion.div>
                  </motion.div>
                  
                  <h2 
                    className="text-white mb-2"
                    style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 600 }}
                  >
                    Password Changed!
                  </h2>
                  <p 
                    className="text-white/80 text-sm"
                    style={{ fontFamily: 'Poppins, sans-serif', fontWeight: 400 }}
                  >
                    Sign in with your new password.
                  </p>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}