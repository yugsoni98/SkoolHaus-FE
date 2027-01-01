import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Calendar,
  School,
  Users,
  BookOpen,
  Clock,
  Eye,
  Plus,
  Minus,
  AlertTriangle,
  X,
  Save,
  GraduationCap,
  UserCheck,
  RotateCcw,
  HelpCircle
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Checkbox } from "./ui/checkbox";
import { Progress } from "./ui/progress";
import { toast } from "sonner@2.0.3";
import SuccessAnimation from "./SuccessAnimation";
import { errorMessage } from "../lib/api/client";
import { rolloverYear, structure, text, type RolloverResult, type SchoolClass, type Section } from "../lib/api/academic";
import { promoteYear, type PromotionResult } from "../lib/api/people";

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Archived' | 'Planned';
  createdAt: string;
  updatedAt: string;
}

type ClassRow = SchoolClass & { sections: Section[] };

interface MigrationWizardProps {
  baseYearId: string | null;
  academicYears: AcademicYear[];
  onClose: () => void;
  onYearCreated: (newYear: AcademicYear) => void;
}

interface Choices {
  skipSections: string[];
  copyTeachers: boolean;
  leavingClasses: string[];
  promoteAnyway: string[];
  earlyReason: string;
}

/**
 * Next year from this one, in two real steps: the rollover (classes, sections, subject plans,
 * teachers, yearly holidays) and the students' promotion. Each step shows the server's own dry
 * run, so what is previewed is what will happen; nothing is saved until Create.
 */
export default function MigrationWizard({ baseYearId, academicYears, onClose, onYearCreated }: MigrationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");

  // Step 1: Base & New Year
  const startYear = baseYearId || academicYears.find((y) => y.status === 'Active')?.id || academicYears[0]?.id || "";
  const [selectedBaseYear, setSelectedBaseYear] = useState<string>(startYear);
  const [newYearData, setNewYearData] = useState({ name: "", startDate: "", endDate: "" });

  // Step 2: Classes & Sections (from the base year)
  const [classes, setClasses] = useState<ClassRow[]>([]);

  // Choices sent with the dry runs and with the real run
  const [choices, setChoices] = useState<Choices>({
    skipSections: [],
    copyTeachers: true,
    leavingClasses: [],
    promoteAnyway: [],
    earlyReason: "",
  });

  // The server's previews
  const [rollover, setRollover] = useState<RolloverResult | null>(null);
  const [promotion, setPromotion] = useState<PromotionResult | null>(null);

  const alreadyRolled = !!rollover && !rollover.created && !!rollover.new_year_id;

  const steps = [
    { id: 1, title: "Base & New Year", icon: Calendar },
    { id: 2, title: "Classes & Sections", icon: School },
    { id: 3, title: "Student Promotion", icon: Users },
    { id: 4, title: "Subjects & Teachers", icon: BookOpen },
    { id: 5, title: "Timetable", icon: Clock },
    { id: 6, title: "Review & Create", icon: CheckCircle }
  ];

  const progressPercentage = (currentStep / steps.length) * 100;

  // Load the base year's classes and the rollover's defaults (name and dates).
  useEffect(() => {
    if (!selectedBaseYear) return;
    let live = true;
    (async () => {
      try {
        setPreviewing(true);
        const [tree, dry] = await Promise.all([
          structure(selectedBaseYear),
          rolloverYear(selectedBaseYear, { dry_run: true }),
        ]);
        if (!live) return;
        setClasses(tree.classes || []);
        setRollover(dry);
        setNewYearData({ name: dry.year.name, startDate: dry.year.start_date, endDate: dry.year.end_date });
        setChoices((c) => ({ ...c, skipSections: [], leavingClasses: [], promoteAnyway: [] }));
        setPromotion(null);
      } catch (e) {
        if (live) toast.error(errorMessage(e, "Couldn't read this year's classes"));
      } finally {
        if (live) setPreviewing(false);
      }
    })();
    return () => { live = false; };
  }, [selectedBaseYear]);

  /** Ask the server again what the rollover and the promotion would do with these choices. */
  const refreshPreview = useCallback(async () => {
    if (!selectedBaseYear) return;
    try {
      setPreviewing(true);
      const dry = await rolloverYear(selectedBaseYear, {
        dry_run: true,
        name: newYearData.name || null,
        start_date: newYearData.startDate || null,
        end_date: newYearData.endDate || null,
        copy_teachers: choices.copyTeachers,
        skip_section_ids: choices.skipSections,
      });
      setRollover(dry);
      const promo = await promoteYear(selectedBaseYear, {
        dry_run: true,
        to_year_id: dry.new_year_id,
        leaving_class_ids: choices.leavingClasses,
        promote_anyway: choices.promoteAnyway,
      });
      setPromotion(promo);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't work out the preview"));
    } finally {
      setPreviewing(false);
    }
  }, [selectedBaseYear, newYearData, choices.copyTeachers, choices.skipSections, choices.leavingClasses, choices.promoteAnyway]);

  useEffect(() => {
    if (currentStep >= 3) refreshPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, choices.leavingClasses, choices.promoteAnyway]);

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleCreateYear = async () => {
    setIsLoading(true);
    try {
      const made = await rolloverYear(selectedBaseYear, {
        dry_run: false,
        name: newYearData.name || null,
        start_date: newYearData.startDate || null,
        end_date: newYearData.endDate || null,
        copy_teachers: choices.copyTeachers,
        skip_section_ids: choices.skipSections,
      });
      const promoted = await promoteYear(selectedBaseYear, {
        dry_run: false,
        to_year_id: made.new_year_id,
        leaving_class_ids: choices.leavingClasses,
        promote_anyway: choices.promoteAnyway,
        early_reason: promotion?.early ? choices.earlyReason.trim() : null,
      });
      const c = promoted.counts;
      setDoneMessage(
        `${made.year.name}: ${c.promoted} promoted, ${c.detained} repeating, ${c.passed_out} passed out` +
          (c.unplaced ? `, ${c.unplaced} waiting to be placed` : "") +
          (promoted.early ? ". Students stay in this year's classes until it ends." : "."),
      );
      setShowSuccess(true);
      const newYear: AcademicYear = {
        id: String(made.new_year_id || ""),
        name: made.year.name,
        startDate: made.year.start_date,
        endDate: made.year.end_date,
        status: 'Planned',
        createdAt: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString().split('T')[0]
      };
      setTimeout(() => {
        onYearCreated(newYear);
      }, 3500);
    } catch (e) {
      toast.error(errorMessage(e, "The new year couldn't be made"));
      refreshPreview();
    } finally {
      setIsLoading(false);
    }
  };

  const validateCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return !!selectedBaseYear && !!newYearData.name.trim() && !!newYearData.startDate && !!newYearData.endDate;
      case 2:
        return classes.length > 0;
      case 3:
      case 6:
        return !!promotion && !previewing && (!promotion.early || choices.earlyReason.trim().length >= 10);
      default:
        return true;
    }
  };

  const getStepSummary = () => {
    const c = promotion?.counts;
    const pupils = (promotion?.classes || []).reduce((sum, k) => sum + k.pupils, 0);
    const keptSections = classes.reduce(
      (sum, cls) => sum + cls.sections.filter((s) => !choices.skipSections.includes(s.id)).length, 0);
    return {
      classes: rollover?.counts.classes ?? classes.length,
      sections: rollover?.counts.sections ?? keptSections,
      students: pupils,
      promoted: c?.promoted ?? 0,
      repeating: c?.detained ?? 0,
      alumni: c?.passed_out ?? 0,
      subjects: rollover?.counts.plan_lines ?? 0,
      unplaced: c?.unplaced ?? 0,
    };
  };

  return (
    <>
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-0 border-0 bg-transparent shadow-none" aria-describedby="migration-wizard-description">
        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden border border-white/20">
          {/* Header with Progress */}
          <div className="bg-gradient-to-r from-skoolhaus-orange to-skoolhaus-blue text-white p-6">
            <DialogHeader>
              <DialogTitle className="text-2xl mb-4 text-white">
                Academic Year Migration Wizard
              </DialogTitle>
              <p id="migration-wizard-description" className="sr-only">
                A step-by-step wizard to make the next academic year from this one and promote its students, previewing each step before anything is saved.
              </p>
              <div className="space-y-4">
                {/* Progress Bar */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Step {currentStep} of {steps.length}</span>
                    <span>{Math.round(progressPercentage)}% Complete</span>
                  </div>
                  <Progress value={progressPercentage} className="bg-white/20" />
                </div>

                {/* Steps */}
                <div className="hidden md:flex justify-between">
                  {steps.map((step, index) => (
                    <div key={step.id} className="flex items-center">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-300 ${
                        currentStep >= step.id
                          ? 'bg-white text-skoolhaus-blue border-white'
                          : 'border-white/50 text-white/70'
                      }`}>
                        {currentStep > step.id ? (
                          <CheckCircle className="w-5 h-5" />
                        ) : (
                          <step.icon className="w-5 h-5" />
                        )}
                      </div>
                      {index < steps.length - 1 && (
                        <div className={`hidden lg:block w-16 h-0.5 mx-2 transition-all duration-300 ${
                          currentStep > step.id ? 'bg-white' : 'bg-white/30'
                        }`} />
                      )}
                    </div>
                  ))}
                </div>

                {/* Mobile Steps */}
                <div className="md:hidden flex space-x-2">
                  {steps.map((step) => (
                    <div key={step.id} className={`w-8 h-2 rounded-full transition-all duration-300 ${
                      currentStep >= step.id ? 'bg-white' : 'bg-white/30'
                    }`} />
                  ))}
                </div>
              </div>
            </DialogHeader>
          </div>

          {/* Content */}
          <div className="p-6 max-h-[60vh] overflow-y-auto">
            {previewing && (
              <div className="flex items-center justify-center gap-2 text-sm text-gray-500 mb-4">
                <div className="w-4 h-4 border-2 border-gray-300 border-t-skoolhaus-blue rounded-full animate-spin" />
                Working out the preview...
              </div>
            )}
            <AnimatePresence mode="wait">
              {currentStep === 1 && <Step1BaseYear
                selectedBaseYear={selectedBaseYear}
                setSelectedBaseYear={setSelectedBaseYear}
                newYearData={newYearData}
                setNewYearData={setNewYearData}
                academicYears={academicYears}
                alreadyRolled={alreadyRolled}
                rolledName={rollover?.year.name}
              />}
              {currentStep === 2 && <Step2ClassesSections
                classes={classes}
                skipSections={choices.skipSections}
                setSkipSections={(ids: string[]) => setChoices((c) => ({ ...c, skipSections: ids }))}
                rollover={rollover}
                alreadyRolled={alreadyRolled}
              />}
              {currentStep === 3 && <Step3StudentPromotion
                promotion={promotion}
                choices={choices}
                setChoices={setChoices}
              />}
              {currentStep === 4 && <Step4Subjects
                copyTeachers={choices.copyTeachers}
                setCopyTeachers={(v: boolean) => setChoices((c) => ({ ...c, copyTeachers: v }))}
                rollover={rollover}
                alreadyRolled={alreadyRolled}
              />}
              {currentStep === 5 && <Step5Timetable rollover={rollover} />}
              {currentStep === 6 && <Step6Review
                summary={getStepSummary()}
                newYearData={newYearData}
                promotion={promotion}
                alreadyRolled={alreadyRolled}
              />}
            </AnimatePresence>
          </div>

          {/* Footer with Glassmorphism */}
          <div className="sticky bottom-0 bg-white/80 backdrop-blur-lg border-t border-gray-200/50 p-4 flex justify-between items-center">
            <Button
              variant="outline"
              onClick={currentStep === 1 ? onClose : handleBack}
              className="flex items-center gap-2"
            >
              {currentStep === 1 ? <X className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              {currentStep === 1 ? "Cancel" : "Back"}
            </Button>

            <div className="text-sm text-gray-500">
              {steps[currentStep - 1]?.title}
            </div>

            {currentStep < steps.length ? (
              <Button
                onClick={handleNext}
                disabled={!validateCurrentStep()}
                className="modern-button bg-gradient-to-r from-skoolhaus-orange to-skoolhaus-blue text-white shadow-lg hover:shadow-xl"
              >
                Next
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            ) : (
              <Button
                onClick={handleCreateYear}
                disabled={isLoading || !validateCurrentStep()}
                className="modern-button bg-gradient-to-r from-skoolhaus-green to-skoolhaus-blue text-white shadow-lg hover:shadow-xl"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {alreadyRolled ? "Promote Students" : "Create Academic Year"}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Success Animation */}
    {showSuccess && (
      <SuccessAnimation
        title="Academic Year Created!"
        message={doneMessage}
        onComplete={() => {
          // This will be called after the animation completes
          setShowSuccess(false);
        }}
      />
    )}
  </>);
}

// Step Components

function Step1BaseYear({ selectedBaseYear, setSelectedBaseYear, newYearData, setNewYearData, academicYears, alreadyRolled, rolledName }: any) {
  return (
    <motion.div
      key="step1"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Base Year & New Year Setup</h2>
        <p className="text-gray-600">Select the year to copy from and configure your new academic year</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Base Year Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Base Academic Year</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Label>Select base year to copy data from:</Label>
            <Select value={selectedBaseYear || undefined} onValueChange={(value) => setSelectedBaseYear(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map((year: AcademicYear) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} ({year.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedBaseYear && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-700">
                  {alreadyRolled
                    ? `This year was already copied into ${rolledName}. The wizard will promote its students into that year.`
                    : "Classes, sections, subject plans, teachers and yearly holidays of this year will be copied to the new academic year."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* New Year Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">New Academic Year</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="yearName">Year Name *</Label>
              <Input
                id="yearName"
                value={newYearData.name}
                disabled={alreadyRolled}
                onChange={(e) => setNewYearData((prev: any) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., 2027-28"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={newYearData.startDate}
                  disabled={alreadyRolled}
                  onChange={(e) => setNewYearData((prev: any) => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="endDate">End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={newYearData.endDate}
                  disabled={alreadyRolled}
                  onChange={(e) => setNewYearData((prev: any) => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label>Status</Label>
              <div className="mt-2 flex items-center gap-2">
                <Badge className="bg-blue-100 text-blue-700">Planned</Badge>
                <span className="text-sm text-gray-500">Set it as current when the year begins.</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}

function Step2ClassesSections({ classes, skipSections, setSkipSections, rollover, alreadyRolled }: any) {
  const [expandedClass, setExpandedClass] = useState<string | null>(null);
  const moves: Record<string, any> = {};
  for (const p of rollover?.promotion || []) if (p.from_class_id) moves[p.from_class_id] = p;

  const toggle = (sectionId: string) => {
    setSkipSections(skipSections.includes(sectionId)
      ? skipSections.filter((id: string) => id !== sectionId)
      : [...skipSections, sectionId]);
  };

  return (
    <motion.div
      key="step2"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Classes & Sections</h2>
        <p className="text-gray-600">Every class is copied; leave out any section you won't run next year</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Copy Classes & Sections</CardTitle>
            <Badge variant="secondary">{classes.length} classes</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {alreadyRolled && (
            <div className="bg-blue-50 p-3 rounded-lg mb-4">
              <p className="text-sm text-blue-700">The new year's classes already exist; change them from Classes and Sections.</p>
            </div>
          )}
          <div className="space-y-4">
            {classes.map((cls: ClassRow) => {
              const move = moves[cls.id];
              const kept = cls.sections.filter((s) => !skipSections.includes(s.id)).length;
              return (
                <Card key={cls.id} className="border-l-4 border-l-skoolhaus-blue">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <School className="w-5 h-5 text-skoolhaus-blue" />
                        <div>
                          <h3 className="font-medium">{text(cls.name) || cls.grade_level}</h3>
                          <p className="text-sm text-gray-500">
                            {kept} of {cls.sections.length} sections
                            {move && (
                              <> · students move to {move.leaves ? "leaving school" : move.to ? text(move.to) : "no class yet"}</>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {move?.unplaced && (
                          <Badge className="bg-yellow-100 text-yellow-700">No next class</Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedClass(expandedClass === cls.id ? null : cls.id)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {expandedClass === cls.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-4 pt-4 border-t"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium">Sections</h4>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {cls.sections.map((section) => {
                            const skipped = skipSections.includes(section.id);
                            return (
                              <div key={section.id} className={`flex items-center justify-between p-3 rounded-lg ${skipped ? 'bg-gray-100 opacity-60' : 'bg-gray-50'}`}>
                                <div>
                                  <span className="font-medium">Section {section.name}</span>
                                  <p className="text-sm text-gray-500">
                                    {skipped ? "Not copied" : `Capacity: ${section.hard_limit ?? "-"}`}
                                  </p>
                                </div>
                                {!alreadyRolled && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => toggle(section.id)}
                                    className={skipped ? "text-skoolhaus-blue" : "text-red-500 hover:text-red-700"}
                                  >
                                    {skipped ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Step3StudentPromotion({ promotion, choices, setChoices }: { promotion: PromotionResult | null; choices: Choices; setChoices: (f: (c: Choices) => Choices) => void }) {
  const toggleLeaving = (classId: string, on: boolean) =>
    setChoices((c) => ({
      ...c,
      leavingClasses: on ? [...c.leavingClasses, classId] : c.leavingClasses.filter((id) => id !== classId),
    }));
  const toggleAnyway = (enrolmentId: string, on: boolean) =>
    setChoices((c) => ({
      ...c,
      promoteAnyway: on ? [...c.promoteAnyway, enrolmentId] : c.promoteAnyway.filter((id) => id !== enrolmentId),
    }));
  const counts = promotion?.counts;
  const heldIds = new Set((promotion?.held_back || []).map((h) => h.enrolment_id));

  return (
    <motion.div
      key="step3"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Student Promotion</h2>
        <p className="text-gray-600">Where each class moves, worked out from your real students</p>
      </div>

      {promotion?.early && (
        <Card className="border-yellow-200">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5" />
              <p className="text-sm text-yellow-700">
                Promotion normally runs from {new Date(promotion.runs_from).toLocaleDateString()}, the year's last month.
                Running it now places students in the new year but keeps them in this year's classes until it ends,
                so fees, notices and attendance carry on. Give the reason to run it early.
              </p>
            </div>
            <Input
              value={choices.earlyReason}
              onChange={(e) => setChoices((c) => ({ ...c, earlyReason: e.target.value }))}
              placeholder="e.g., Board results are out and the new sections are ready"
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Promotion Map</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {(promotion?.classes || []).map((k) => (
              <div key={k.from_class_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium">
                    {k.from} <ArrowRight className="w-3 h-3 inline mx-1" /> {k.leaves ? "Leaves school" : k.to || "No class yet"}
                  </p>
                  <p className="text-sm text-gray-500">
                    {k.pupils} students · {k.promoted} promoted · {k.detained} repeating · {k.passed_out} leaving
                    {k.unplaced ? ` · ${k.unplaced} unplaced` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm text-gray-600">Leaves school</Label>
                  <Switch
                    checked={k.leaves}
                    disabled={k.leaves && !choices.leavingClasses.includes(k.from_class_id)}
                    onCheckedChange={(on) => toggleLeaving(k.from_class_id, on)}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="bg-blue-50 p-4 rounded-lg mt-4">
            <h4 className="font-medium text-blue-800 mb-2">Promotion Rules</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Each class moves to the next class of the new year (Class 6 → Class 7)</li>
              <li>• Only the school's last class, or a class you switch to "Leaves school", passes out</li>
              <li>• With no next class yet, students stay in their class until you place them</li>
              <li>• Students whose published result is a fail repeat unless you promote them</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {(heldIds.size > 0 || choices.promoteAnyway.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Failed in the Final Result</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {(promotion?.held_back || []).map((p) => (
                <div key={p.enrolment_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-gray-500">{p.class} · {p.admission_number}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={choices.promoteAnyway.includes(p.enrolment_id)}
                      onCheckedChange={(on) => toggleAnyway(p.enrolment_id, on === true)}
                    />
                    <Label className="text-sm">Promote anyway</Label>
                  </div>
                </div>
              ))}
              {choices.promoteAnyway.filter((id) => !heldIds.has(id)).map((id) => (
                <div key={id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">A student you chose to promote despite the result</p>
                  <Button size="sm" variant="ghost" onClick={() => toggleAnyway(id, false)}>
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {(promotion?.unplaced || []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Waiting to be Placed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {(promotion?.unplaced || []).map((p) => (
                <div key={p.enrolment_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="text-sm text-gray-500">{p.class} · {p.why}</p>
                  </div>
                  <Badge className="bg-yellow-100 text-yellow-700">Unplaced</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Promotion Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <UserCheck className="w-5 h-5 text-green-600" />
              </div>
              <p className="text-2xl font-bold text-green-600">{counts?.promoted ?? 0}</p>
              <p className="text-sm text-green-700">Promoted</p>
            </div>
            <div className="text-center p-3 bg-yellow-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <RotateCcw className="w-5 h-5 text-yellow-600" />
              </div>
              <p className="text-2xl font-bold text-yellow-600">{counts?.detained ?? 0}</p>
              <p className="text-sm text-yellow-700">Repeating</p>
            </div>
            <div className="text-center p-3 bg-purple-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <GraduationCap className="w-5 h-5 text-purple-600" />
              </div>
              <p className="text-2xl font-bold text-purple-600">{counts?.passed_out ?? 0}</p>
              <p className="text-sm text-purple-700">Alumni</p>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <HelpCircle className="w-5 h-5 text-gray-600" />
              </div>
              <p className="text-2xl font-bold text-gray-600">{counts?.unplaced ?? 0}</p>
              <p className="text-sm text-gray-700">Unplaced</p>
            </div>
          </div>
          {!!counts?.already_done && (
            <p className="text-sm text-gray-500 mt-3 text-center">
              {counts.already_done} students were promoted before and are left as they are.
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Step4Subjects({ copyTeachers, setCopyTeachers, rollover, alreadyRolled }: any) {
  const counts = rollover?.counts || {};
  return (
    <motion.div
      key="step4"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Subjects & Teachers</h2>
        <p className="text-gray-600">Each class's subject plan is copied; choose whether teachers carry over</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Copy Subject Plans</CardTitle>
              <Badge variant="secondary">Always</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <p className="font-medium">Subjects across classes</p>
                <Badge variant="secondary">{counts.plan_lines ?? 0}</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <p className="font-medium">Elective groups</p>
                <Badge variant="secondary">{counts.subject_groups ?? 0}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Copy Teacher Assignments</CardTitle>
              <Switch checked={copyTeachers} disabled={alreadyRolled} onCheckedChange={setCopyTeachers} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {copyTeachers ? (
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <p className="font-medium">Class and subject teachers</p>
                <Badge variant="secondary">{counts.teaching_assignments ?? 0}</Badge>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-gray-500">Teachers will not be copied</p>
                <p className="text-sm text-gray-400 mt-1">
                  You can assign teachers later from Teaching Load.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="bg-blue-50 p-4 rounded-lg">
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-white text-xs">💡</span>
          </div>
          <div>
            <h4 className="font-medium text-blue-800 mb-1">Helper Tip</h4>
            <p className="text-sm text-blue-700">
              Students' elective choices start fresh in the new year. You can change subjects later from the
              Subjects Management module.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Step5Timetable({ rollover }: any) {
  const holidays = rollover?.counts?.calendar_entries ?? 0;
  return (
    <motion.div
      key="step5"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Timetable & Calendar</h2>
        <p className="text-gray-600">What carries over to the new year's calendar</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Yearly Holidays</CardTitle>
              <p className="text-sm text-gray-500 mt-1">
                Holidays marked as repeating every year are copied with next year's dates
              </p>
            </div>
            <Badge variant="secondary">{holidays}</Badge>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardContent className="text-center py-8">
          <Clock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="font-medium text-gray-900 mb-2">No Timetable Copy</h3>
          <p className="text-gray-500">
            You can create a new timetable from scratch later using the Timetable Management module.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Step6Review({ summary, newYearData, promotion, alreadyRolled }: any) {
  return (
    <motion.div
      key="step6"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Review & Create</h2>
        <p className="text-gray-600">This is what will happen when you create the new academic year</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <School className="w-8 h-8 text-skoolhaus-blue mx-auto mb-2" />
            <p className="text-2xl font-bold text-skoolhaus-blue">{alreadyRolled ? "-" : summary.classes}</p>
            <p className="text-sm text-gray-600">Classes</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <div className="w-8 h-8 bg-skoolhaus-green rounded-full flex items-center justify-center mx-auto mb-2">
              <span className="text-white text-sm font-bold">S</span>
            </div>
            <p className="text-2xl font-bold text-skoolhaus-green">{alreadyRolled ? "-" : summary.sections}</p>
            <p className="text-sm text-gray-600">Sections</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <Users className="w-8 h-8 text-skoolhaus-purple mx-auto mb-2" />
            <p className="text-2xl font-bold text-skoolhaus-purple">{summary.students}</p>
            <p className="text-sm text-gray-600">Students</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <UserCheck className="w-8 h-8 text-green-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-green-600">{summary.promoted}</p>
            <p className="text-sm text-gray-600">Promoted</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <RotateCcw className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-yellow-600">{summary.repeating}</p>
            <p className="text-sm text-gray-600">Repeating</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <GraduationCap className="w-8 h-8 text-purple-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-purple-600">{summary.alumni}</p>
            <p className="text-sm text-gray-600">Alumni</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <BookOpen className="w-8 h-8 text-skoolhaus-orange mx-auto mb-2" />
            <p className="text-2xl font-bold text-skoolhaus-orange">{alreadyRolled ? "-" : summary.subjects}</p>
            <p className="text-sm text-gray-600">Subjects</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <HelpCircle className="w-8 h-8 text-gray-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-gray-600">{summary.unplaced}</p>
            <p className="text-sm text-gray-600">Unplaced</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>New Academic Year Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label>Academic Year Name</Label>
              <p className="font-medium">{newYearData.name}</p>
            </div>
            <div>
              <Label>Status</Label>
              <Badge className="bg-blue-100 text-blue-700">Planned</Badge>
            </div>
            <div>
              <Label>Start Date</Label>
              <p className="font-medium">{newYearData.startDate ? new Date(newYearData.startDate).toLocaleDateString() : "-"}</p>
            </div>
            <div>
              <Label>End Date</Label>
              <p className="font-medium">{newYearData.endDate ? new Date(newYearData.endDate).toLocaleDateString() : "-"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div>
            <Label>This Year</Label>
            <p className="text-sm text-gray-500">
              {promotion?.early
                ? "Students stay in this year's classes until it ends, so fees, notices and attendance carry on. Run the promotion again in the last month to close this year's classes."
                : "This year stays current until you set the new year as current; that archives it."}
            </p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
