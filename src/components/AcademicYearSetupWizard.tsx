import { useState } from "react";
import { getAccessToken } from "../lib/api/client";
import type React from "react";
import { motion } from "motion/react";
import { CalendarDays, Save, Calendar, School, CheckCircle } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { toast } from "sonner";
import { User } from "../App";

interface AcademicYearSetupWizardProps {
  currentUser: User;
  onAcademicYearCreated: () => void;
}

export default function AcademicYearSetupWizard({ currentUser, onAcademicYearCreated }: AcademicYearSetupWizardProps) {
  const baseUrl = (import.meta as any).env.VITE_API_BASE_URL;
  const [formData, setFormData] = useState(() => {
    // Auto-generate year name based on current year
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    return {
      name: `${currentYear}-${nextYear.toString().slice(-2)}`,
      startDate: `${currentYear}-04-01`,
      endDate: `${nextYear}-03-31`
    };
  });
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name.trim()) {
      toast.error("Academic year name is required");
      return;
    }
    if (!formData.startDate) {
      toast.error("Start date is required");
      return;
    }
    if (!formData.endDate) {
      toast.error("End date is required");
      return;
    }

    // Validate date range
    const startDate = new Date(formData.startDate);
    const endDate = new Date(formData.endDate);
    
    if (endDate <= startDate) {
      toast.error("End date must be after start date");
      return;
    }

    setIsLoading(true);

    try {
      const token = getAccessToken();
      const response = await fetch(`${baseUrl}/academic_year/add_academic_year`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          id: null,
          start_date: formData.startDate,
          end_date: formData.endDate,
          status: 1
        })
      });
      const resp_json = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(resp_json?.detail || resp_json?.message || "Failed to create academic year");
      }

      // Mark academic year as created in local cache for subsequent app loads
      try {
        const loginResponseRaw = localStorage.getItem("loginResponse");
        if (loginResponseRaw) {
          const parsed = JSON.parse(loginResponseRaw);
          parsed.acadmic_year_flag = 1;
          localStorage.setItem("loginResponse", JSON.stringify(parsed));
        }
      } catch { /* ignore */ }

      toast.success(resp_json?.message || "Academic year created successfully!");

      // Optionally normalize URL back to dashboard
      try {
        if (window.location.pathname === "/academic-year-setup-wizard") {
          window.history.replaceState({}, "", "/dashboard");
        }
      } catch { /* ignore */ }

      onAcademicYearCreated();
    } catch (err: any) {
      toast.error(err?.message || "An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getYearDuration = () => {
    if (!formData.startDate || !formData.endDate) return "";
    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const months = Math.floor(diffDays / 30);
    return `${months} months`;
  };

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent 
        className="max-w-2xl border-0 p-0 bg-transparent shadow-none"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Academic Year Setup</DialogTitle>
          <DialogDescription>
            Create your first academic year to get started with ClassHive
          </DialogDescription>
        </DialogHeader>
        <div className="bg-gradient-to-br from-classhive-light-blue via-white to-classhive-light-orange min-h-screen relative overflow-hidden flex items-center justify-center p-4">
          {/* Animated Background Elements */}
          <div className="absolute inset-0 overflow-hidden">
            {/* Floating Academic Elements */}
            <motion.div
              className="absolute top-20 left-20 w-16 h-16 text-classhive-blue/20"
              animate={{ 
                y: [-10, 10, -10],
                rotate: [0, 5, -5, 0]
              }}
              transition={{ 
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <School className="w-full h-full" />
            </motion.div>

            <motion.div
              className="absolute top-40 right-32 w-12 h-12 text-classhive-green/20"
              animate={{ 
                y: [10, -10, 10],
                rotate: [0, -5, 5, 0]
              }}
              transition={{ 
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            >
              <CalendarDays className="w-full h-full" />
            </motion.div>

            <motion.div
              className="absolute bottom-32 left-32 w-20 h-20 bg-gradient-to-br from-classhive-orange/10 to-classhive-blue/10 rounded-full"
              animate={{ 
                scale: [1, 1.1, 1],
                opacity: [0.5, 0.8, 0.5]
              }}
              transition={{ 
                duration: 8,
                repeat: Infinity,
                ease: "easeInOut"
              }}
            />

            <motion.div
              className="absolute bottom-20 right-20 w-24 h-24 border-2 border-classhive-purple/20 rounded-2xl"
              animate={{ rotate: [0, 360] }}
              transition={{ 
                duration: 20,
                repeat: Infinity,
                ease: "linear"
              }}
            />
          </div>

          {/* Main Content */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="w-full max-w-lg relative z-10"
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
                  <div className="w-20 h-20 bg-gradient-to-br from-classhive-orange to-classhive-blue rounded-3xl flex items-center justify-center animate-logo-gentle-glow">
                    <CalendarDays className="w-10 h-10 text-white" />
                  </div>
                </motion.div>

                <CardTitle className="text-2xl font-semibold text-gray-900 mb-2">
                  Setup Academic Year
                </CardTitle>
                <p className="text-gray-600">
                  Welcome {currentUser.name}! Let's create your first academic year to get started.
                </p>
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Academic Year Name */}
                  <div className="space-y-2">
                    <Label htmlFor="name">Academic Year Name *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      placeholder="e.g., 2024-25"
                      className="text-center font-semibold text-lg"
                      readOnly
                      disabled
                    />
                  </div>

                  {/* Date Range */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="startDate">Start Date *</Label>
                      <Input
                        id="startDate"
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="endDate">End Date *</Label>
                      <Input
                        id="endDate"
                        type="date"
                        value={formData.endDate}
                        onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                      />
                    </div>
                  </div>

                  {/* Preview Card */}
                  {formData.startDate && formData.endDate && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="bg-gradient-to-r from-classhive-light-blue to-classhive-light-green rounded-xl p-4 border border-white/50"
                    >
                      <h3 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        Academic Year Preview
                      </h3>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-600">Name:</span>
                          <span className="font-medium text-gray-800">{formData.name}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-gray-600">Duration:</span>
                          <span className="font-medium text-gray-800">{getYearDuration()}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-1 mt-3">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3 h-3 text-green-600" />
                            <span className="text-gray-600 text-xs">Starts: {formatDate(formData.startDate)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3 h-3 text-red-600" />
                            <span className="text-gray-600 text-xs">Ends: {formatDate(formData.endDate)}</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Important Note */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-yellow-400 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <span className="text-white text-xs font-bold">!</span>
                      </div>
                      <div>
                        <h4 className="font-medium text-yellow-800 mb-1">Important</h4>
                        <p className="text-sm text-yellow-700">
                          This will be your primary academic year. You can create additional years and modify settings later from the Academic Year Management module.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    className="modern-button w-full bg-gradient-to-r from-classhive-orange to-classhive-blue hover:from-classhive-orange/90 hover:to-classhive-blue/90 text-white py-4 text-lg shadow-lg hover:shadow-xl"
                    disabled={isLoading}
                    size="lg"
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-3">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Creating Academic Year...
                      </div>
                    ) : (
                      <>
                        <Save className="w-5 h-5 mr-3" />
                        Create Academic Year
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </DialogContent>
    </Dialog>
  );
}