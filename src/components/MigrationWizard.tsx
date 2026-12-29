import { useState, useEffect } from "react";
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
  Copy,
  Plus,
  Minus,
  Upload,
  AlertTriangle,
  X,
  Save,
  User,
  GraduationCap,
  UserCheck,
  RotateCcw
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Checkbox } from "./ui/checkbox";
import { Progress } from "./ui/progress";
import { toast } from "sonner@2.0.3";
import SuccessAnimation from "./SuccessAnimation";

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Archived' | 'Planned';
  createdAt: string;
  updatedAt: string;
}

interface Class {
  id: string;
  name: string;
  sections: Section[];
}

interface Section {
  id: string;
  name: string;
  capacity: number;
}

interface Student {
  id: string;
  name: string;
  currentClass: string;
  currentSection: string;
  rollNumber: string;
  isPromoted?: boolean;
  isRepeating?: boolean;
  isAlumni?: boolean;
  newClass?: string;
  newSection?: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
  classId: string;
}

interface MigrationWizardProps {
  baseYearId: string | null;
  academicYears: AcademicYear[];
  onClose: () => void;
  onYearCreated: (newYear: AcademicYear) => void;
}

// Mock data for demonstration
const mockClasses: Class[] = [
  {
    id: "1",
    name: "Class 1",
    sections: [
      { id: "1-a", name: "A", capacity: 30 },
      { id: "1-b", name: "B", capacity: 30 }
    ]
  },
  {
    id: "2", 
    name: "Class 2",
    sections: [
      { id: "2-a", name: "A", capacity: 32 },
      { id: "2-b", name: "B", capacity: 32 }
    ]
  },
  {
    id: "10",
    name: "Class 10",
    sections: [
      { id: "10-a", name: "A", capacity: 25 },
      { id: "10-b", name: "B", capacity: 25 }
    ]
  },
  {
    id: "12",
    name: "Class 12",
    sections: [
      { id: "12-a", name: "A", capacity: 30 }
    ]
  }
];

const mockStudents: Student[] = [
  { id: "1", name: "Alice Johnson", currentClass: "Class 1", currentSection: "A", rollNumber: "101" },
  { id: "2", name: "Bob Smith", currentClass: "Class 1", currentSection: "B", rollNumber: "102" },
  { id: "3", name: "Carol Davis", currentClass: "Class 10", currentSection: "A", rollNumber: "1001" },
  { id: "4", name: "David Wilson", currentClass: "Class 12", currentSection: "A", rollNumber: "1201" },
];

const mockSubjects: Subject[] = [
  { id: "1", name: "Mathematics", code: "MATH", classId: "1" },
  { id: "2", name: "English", code: "ENG", classId: "1" },
  { id: "3", name: "Science", code: "SCI", classId: "2" },
  { id: "4", name: "History", code: "HIST", classId: "10" },
];

export default function MigrationWizard({ baseYearId, academicYears, onClose, onYearCreated }: MigrationWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  
  // Step 1: Base & New Year
  const [selectedBaseYear, setSelectedBaseYear] = useState<string>(baseYearId || "");
  const [newYearData, setNewYearData] = useState(() => {
    const currentYear = new Date().getFullYear();
    const nextYear = currentYear + 1;
    return {
      name: `${currentYear}-${nextYear.toString().slice(-2)}`,
      startDate: `${currentYear}-04-01`,
      endDate: `${nextYear}-03-31`,
      status: "Active" as const
    };
  });

  // Step 2: Classes & Sections
  const [copyClassesSections, setCopyClassesSections] = useState(true);
  const [selectedClasses, setSelectedClasses] = useState<Class[]>(mockClasses);

  // Step 3: Student Promotion
  const [autoPromote, setAutoPromote] = useState(true);
  const [allowRepeats, setAllowRepeats] = useState(true);
  const [students, setStudents] = useState<Student[]>(mockStudents);

  // Step 4: Subjects & Syllabus
  const [copySubjects, setCopySubjects] = useState(true);
  const [copySyllabus, setCopySyllabus] = useState(false);
  const [selectedSubjects, setSelectedSubjects] = useState<Subject[]>(mockSubjects);

  // Step 5: Timetable
  const [copyTimetable, setCopyTimetable] = useState(false);

  // Step 6: Review & Create
  const [archivePrevious, setArchivePrevious] = useState(true);

  const steps = [
    { id: 1, title: "Base & New Year", icon: Calendar },
    { id: 2, title: "Classes & Sections", icon: School },
    { id: 3, title: "Student Promotion", icon: Users },
    { id: 4, title: "Subjects & Syllabus", icon: BookOpen },
    { id: 5, title: "Timetable", icon: Clock },
    { id: 6, title: "Review & Create", icon: CheckCircle }
  ];

  const progressPercentage = (currentStep / steps.length) * 100;

  useEffect(() => {
    // Auto-promote students when enabled
    if (autoPromote) {
      setStudents(prev => prev.map(student => {
        const currentClassNum = parseInt(student.currentClass.replace('Class ', ''));
        
        if (currentClassNum === 12) {
          return { ...student, isAlumni: true, newClass: "Alumni", newSection: "" };
        } else {
          return { 
            ...student, 
            isPromoted: true, 
            newClass: `Class ${currentClassNum + 1}`,
            newSection: student.currentSection 
          };
        }
      }));
    } else {
      setStudents(prev => prev.map(student => ({
        ...student,
        isPromoted: false,
        isRepeating: false,
        isAlumni: false,
        newClass: student.currentClass,
        newSection: student.currentSection
      })));
    }
  }, [autoPromote]);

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
    
    // Simulate API call
    setTimeout(() => {
      const newYear: AcademicYear = {
        id: Date.now().toString(),
        name: newYearData.name,
        startDate: newYearData.startDate,
        endDate: newYearData.endDate,
        status: newYearData.status,
        createdAt: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString().split('T')[0]
      };

      setIsLoading(false);
      setShowSuccess(true);
      
      // Auto close success animation and complete wizard
      setTimeout(() => {
        onYearCreated(newYear);
      }, 3500);
    }, 2000);
  };

  const validateCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return newYearData.name.trim() && newYearData.startDate && newYearData.endDate;
      case 2:
        return !copyClassesSections || selectedClasses.length > 0;
      case 3:
        return true; // Always valid
      case 4:
        return !copySubjects || selectedSubjects.length > 0;
      case 5:
        return true; // Always valid
      case 6:
        return true; // Always valid
      default:
        return true;
    }
  };

  const getStepSummary = () => {
    const promotedCount = students.filter(s => s.isPromoted).length;
    const repeatingCount = students.filter(s => s.isRepeating).length;
    const alumniCount = students.filter(s => s.isAlumni).length;

    return {
      classes: copyClassesSections ? selectedClasses.length : 0,
      sections: copyClassesSections ? selectedClasses.reduce((sum, cls) => sum + cls.sections.length, 0) : 0,
      students: students.length,
      promoted: promotedCount,
      repeating: repeatingCount,
      alumni: alumniCount,
      subjects: copySubjects ? selectedSubjects.length : 0,
      timetable: copyTimetable ? "Yes" : "No"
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
                A step-by-step wizard to create a new academic year and migrate data from previous years including classes, sections, students, subjects, and timetables.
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
            <AnimatePresence mode="wait">
              {currentStep === 1 && <Step1BaseYear 
                selectedBaseYear={selectedBaseYear}
                setSelectedBaseYear={setSelectedBaseYear}
                newYearData={newYearData}
                setNewYearData={setNewYearData}
                academicYears={academicYears}
              />}
              {currentStep === 2 && <Step2ClassesSections 
                copyClassesSections={copyClassesSections}
                setCopyClassesSections={setCopyClassesSections}
                selectedClasses={selectedClasses}
                setSelectedClasses={setSelectedClasses}
              />}
              {currentStep === 3 && <Step3StudentPromotion 
                autoPromote={autoPromote}
                setAutoPromote={setAutoPromote}
                allowRepeats={allowRepeats}
                setAllowRepeats={setAllowRepeats}
                students={students}
                setStudents={setStudents}
              />}
              {currentStep === 4 && <Step4Subjects 
                copySubjects={copySubjects}
                setCopySubjects={setCopySubjects}
                copySyllabus={copySyllabus}
                setCopySyllabus={setCopySyllabus}
                selectedSubjects={selectedSubjects}
                setSelectedSubjects={setSelectedSubjects}
              />}
              {currentStep === 5 && <Step5Timetable 
                copyTimetable={copyTimetable}
                setCopyTimetable={setCopyTimetable}
              />}
              {currentStep === 6 && <Step6Review 
                summary={getStepSummary()}
                archivePrevious={archivePrevious}
                setArchivePrevious={setArchivePrevious}
                newYearData={newYearData}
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
                    Create Academic Year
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
        message={`${newYearData.name} has been successfully created with all migrated data.`}
        onComplete={() => {
          // This will be called after the animation completes
          setShowSuccess(false);
        }}
      />
    )}
  </>);
}

// Step Components

function Step1BaseYear({ selectedBaseYear, setSelectedBaseYear, newYearData, setNewYearData, academicYears }: any) {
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
        <p className="text-gray-600">Select a base year to copy from and configure your new academic year</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Base Year Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Base Academic Year (Optional)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Label>Select base year to copy data from:</Label>
            <Select value={selectedBaseYear || "none"} onValueChange={(value) => setSelectedBaseYear(value === "none" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="No base year (start fresh)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No base year (start fresh)</SelectItem>
                {academicYears.map((year) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} ({year.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {selectedBaseYear && selectedBaseYear !== "none" && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-700">
                  Data from the selected base year will be copied to the new academic year.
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
                onChange={(e) => setNewYearData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., 2024-25"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={newYearData.startDate}
                  onChange={(e) => setNewYearData(prev => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="endDate">End Date *</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={newYearData.endDate}
                  onChange={(e) => setNewYearData(prev => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label>Status</Label>
              <Select 
                value={newYearData.status} 
                onValueChange={(value) => setNewYearData(prev => ({ ...prev, status: value as any }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Planned">Planned</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
}

function Step2ClassesSections({ copyClassesSections, setCopyClassesSections, selectedClasses, setSelectedClasses }: any) {
  const [expandedClass, setExpandedClass] = useState<string | null>(null);

  const handleAddSection = (classId: string) => {
    setSelectedClasses((prev: Class[]) => prev.map(cls => 
      cls.id === classId 
        ? {
            ...cls,
            sections: [...cls.sections, {
              id: `${classId}-${Date.now()}`,
              name: String.fromCharCode(65 + cls.sections.length),
              capacity: 30
            }]
          }
        : cls
    ));
  };

  const handleRemoveSection = (classId: string, sectionId: string) => {
    setSelectedClasses((prev: Class[]) => prev.map(cls => 
      cls.id === classId 
        ? { ...cls, sections: cls.sections.filter(s => s.id !== sectionId) }
        : cls
    ));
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
        <p className="text-gray-600">Configure which classes and sections to copy to the new academic year</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Copy Classes & Sections</CardTitle>
            <Switch 
              checked={copyClassesSections}
              onCheckedChange={setCopyClassesSections}
            />
          </div>
        </CardHeader>
        
        {copyClassesSections && (
          <CardContent>
            <div className="space-y-4">
              {selectedClasses.map((cls) => (
                <Card key={cls.id} className="border-l-4 border-l-skoolhaus-blue">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <School className="w-5 h-5 text-skoolhaus-blue" />
                        <div>
                          <h3 className="font-medium">{cls.name}</h3>
                          <p className="text-sm text-gray-500">
                            {cls.sections.length} sections
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedClass(expandedClass === cls.id ? null : cls.id)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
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
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleAddSection(cls.id)}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add Section
                          </Button>
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {cls.sections.map((section) => (
                            <div key={section.id} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                              <div>
                                <span className="font-medium">Section {section.name}</span>
                                <p className="text-sm text-gray-500">Capacity: {section.capacity}</p>
                              </div>
                              {cls.sections.length > 1 && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleRemoveSection(cls.id, section.id)}
                                  className="text-red-500 hover:text-red-700"
                                >
                                  <Minus className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        )}
      </Card>
    </motion.div>
  );
}

function Step3StudentPromotion({ autoPromote, setAutoPromote, allowRepeats, setAllowRepeats, students, setStudents }: any) {
  const [activeTab, setActiveTab] = useState("auto");

  const handleStudentPromotionChange = (studentId: string, field: string, value: any) => {
    setStudents((prev: Student[]) => prev.map(s => 
      s.id === studentId ? { ...s, [field]: value } : s
    ));
  };

  const promotedCount = students.filter((s: Student) => s.isPromoted).length;
  const repeatingCount = students.filter((s: Student) => s.isRepeating).length;
  const alumniCount = students.filter((s: Student) => s.isAlumni).length;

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
        <p className="text-gray-600">Configure how students should be promoted to the new academic year</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="auto">Auto Promote</TabsTrigger>
          <TabsTrigger value="manual">Manual Adjustments</TabsTrigger>
        </TabsList>

        <TabsContent value="auto" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Automatic Promotion Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Auto Promotion</Label>
                  <p className="text-sm text-gray-500">
                    Automatically promote students to the next class
                  </p>
                </div>
                <Switch checked={autoPromote} onCheckedChange={setAutoPromote} />
              </div>

              {autoPromote && (
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Allow Repeating Students</Label>
                    <p className="text-sm text-gray-500">
                      Enable checkbox for students to repeat current class
                    </p>
                  </div>
                  <Switch checked={allowRepeats} onCheckedChange={setAllowRepeats} />
                </div>
              )}

              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-medium text-blue-800 mb-2">Auto Promotion Rules</h4>
                <ul className="text-sm text-blue-700 space-y-1">
                  <li>• Class 1 → Class 2, Class 2 → Class 3, etc.</li>
                  <li>• Class 12 → Alumni status</li>
                  <li>• Students can be marked as repeating if enabled</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Student List</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {students.map((student: Student) => (
                  <div key={student.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{student.name}</p>
                      <p className="text-sm text-gray-500">
                        {student.currentClass} - Section {student.currentSection} (Roll: {student.rollNumber})
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select 
                        value={student.isAlumni ? "alumni" : student.isRepeating ? "repeat" : "promote"}
                        onValueChange={(value) => {
                          if (value === "alumni") {
                            handleStudentPromotionChange(student.id, "isAlumni", true);
                            handleStudentPromotionChange(student.id, "isPromoted", false);
                            handleStudentPromotionChange(student.id, "isRepeating", false);
                          } else if (value === "repeat") {
                            handleStudentPromotionChange(student.id, "isRepeating", true);
                            handleStudentPromotionChange(student.id, "isPromoted", false);
                            handleStudentPromotionChange(student.id, "isAlumni", false);
                          } else {
                            handleStudentPromotionChange(student.id, "isPromoted", true);
                            handleStudentPromotionChange(student.id, "isRepeating", false);
                            handleStudentPromotionChange(student.id, "isAlumni", false);
                          }
                        }}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="promote">Promote</SelectItem>
                          <SelectItem value="repeat">Repeat</SelectItem>
                          <SelectItem value="alumni">Alumni</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Promotion Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <UserCheck className="w-5 h-5 text-green-600" />
              </div>
              <p className="text-2xl font-bold text-green-600">{promotedCount}</p>
              <p className="text-sm text-green-700">Promoted</p>
            </div>
            <div className="text-center p-3 bg-yellow-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <RotateCcw className="w-5 h-5 text-yellow-600" />
              </div>
              <p className="text-2xl font-bold text-yellow-600">{repeatingCount}</p>
              <p className="text-sm text-yellow-700">Repeating</p>
            </div>
            <div className="text-center p-3 bg-purple-50 rounded-lg">
              <div className="flex items-center justify-center mb-2">
                <GraduationCap className="w-5 h-5 text-purple-600" />
              </div>
              <p className="text-2xl font-bold text-purple-600">{alumniCount}</p>
              <p className="text-sm text-purple-700">Alumni</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Step4Subjects({ copySubjects, setCopySubjects, copySyllabus, setCopySyllabus, selectedSubjects, setSelectedSubjects }: any) {
  return (
    <motion.div
      key="step4"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Subjects & Syllabus</h2>
        <p className="text-gray-600">Configure which subjects and syllabus content to copy</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Copy Subjects</CardTitle>
              <Switch checked={copySubjects} onCheckedChange={setCopySubjects} />
            </div>
          </CardHeader>
          {copySubjects && (
            <CardContent>
              <div className="space-y-3">
                {selectedSubjects.map((subject: Subject) => (
                  <div key={subject.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{subject.name}</p>
                      <p className="text-sm text-gray-500">Code: {subject.code}</p>
                    </div>
                    <Badge variant="secondary">{mockClasses.find(c => c.id === subject.classId)?.name}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Copy Syllabus Attachments</CardTitle>
              <Switch checked={copySyllabus} onCheckedChange={setCopySyllabus} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {copySyllabus ? (
              <div className="space-y-3">
                <div className="p-4 border-2 border-dashed border-gray-300 rounded-lg text-center">
                  <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600">
                    Syllabus files will be copied from the base year
                  </p>
                </div>
                <p className="text-sm text-gray-500">
                  You can upload new syllabus files or replace existing ones later.
                </p>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-gray-500">Syllabus attachments will not be copied</p>
                <p className="text-sm text-gray-400 mt-1">
                  You can upload syllabus files later from the subject management module.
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
              You can always update subjects and syllabus content later from the Subjects Management module. 
              The migration wizard focuses on getting your basic structure ready.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function Step5Timetable({ copyTimetable, setCopyTimetable }: any) {
  const mockTimetable = [
    { period: "1", monday: "Math", tuesday: "English", wednesday: "Science", thursday: "History", friday: "Art", saturday: "Sports" },
    { period: "2", monday: "English", tuesday: "Math", wednesday: "History", thursday: "Science", friday: "Music", saturday: "Library" },
    { period: "3", monday: "Science", tuesday: "History", wednesday: "Math", thursday: "English", friday: "PE", saturday: "-" },
  ];

  return (
    <motion.div
      key="step5"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="text-center mb-6">
        <h2 className="text-xl font-semibold mb-2">Timetable Configuration</h2>
        <p className="text-gray-600">Choose whether to copy the weekly timetable structure</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Copy Weekly Timetable</CardTitle>
              <p className="text-sm text-gray-500 mt-1">
                Copy the timetable structure from the base academic year
              </p>
            </div>
            <Switch checked={copyTimetable} onCheckedChange={setCopyTimetable} />
          </div>
        </CardHeader>
        
        {copyTimetable && (
          <CardContent>
            <div className="space-y-4">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-600" />
                  <p className="text-sm text-yellow-700">
                    Some schedule conflicts may occur. These can be resolved later in the timetable editor.
                  </p>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <h3 className="font-medium p-3 bg-gray-50 border-b">Preview: Weekly Timetable</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="p-2 text-left border-r">Period</th>
                        <th className="p-2 text-left border-r">Monday</th>
                        <th className="p-2 text-left border-r">Tuesday</th>
                        <th className="p-2 text-left border-r">Wednesday</th>
                        <th className="p-2 text-left border-r">Thursday</th>
                        <th className="p-2 text-left border-r">Friday</th>
                        <th className="p-2 text-left">Saturday</th>
                      </tr>
                    </thead>
                    <tbody>
                      {mockTimetable.map((row, index) => (
                        <tr key={index} className="border-t">
                          <td className="p-2 font-medium border-r">{row.period}</td>
                          <td className="p-2 border-r">{row.monday}</td>
                          <td className="p-2 border-r">{row.tuesday}</td>
                          <td className="p-2 border-r">{row.wednesday}</td>
                          <td className="p-2 border-r">{row.thursday}</td>
                          <td className="p-2 border-r">{row.friday}</td>
                          <td className="p-2">{row.saturday}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-center">
                <Button variant="outline" size="sm">
                  <Calendar className="w-4 h-4 mr-2" />
                  Open Full Timetable Editor
                </Button>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {!copyTimetable && (
        <Card>
          <CardContent className="text-center py-8">
            <Clock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <h3 className="font-medium text-gray-900 mb-2">No Timetable Copy</h3>
            <p className="text-gray-500">
              You can create a new timetable from scratch later using the Timetable Management module.
            </p>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}

function Step6Review({ summary, archivePrevious, setArchivePrevious, newYearData }: any) {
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
        <p className="text-gray-600">Review your migration settings and create the new academic year</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <School className="w-8 h-8 text-skoolhaus-blue mx-auto mb-2" />
            <p className="text-2xl font-bold text-skoolhaus-blue">{summary.classes}</p>
            <p className="text-sm text-gray-600">Classes</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <div className="w-8 h-8 bg-skoolhaus-green rounded-full flex items-center justify-center mx-auto mb-2">
              <span className="text-white text-sm font-bold">S</span>
            </div>
            <p className="text-2xl font-bold text-skoolhaus-green">{summary.sections}</p>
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
            <p className="text-2xl font-bold text-skoolhaus-orange">{summary.subjects}</p>
            <p className="text-sm text-gray-600">Subjects</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <p className="text-2xl font-bold text-blue-600">{summary.timetable}</p>
            <p className="text-sm text-gray-600">Timetable</p>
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
              <Badge className={
                newYearData.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
              }>
                {newYearData.status}
              </Badge>
            </div>
            <div>
              <Label>Start Date</Label>
              <p className="font-medium">{new Date(newYearData.startDate).toLocaleDateString()}</p>
            </div>
            <div>
              <Label>End Date</Label>
              <p className="font-medium">{new Date(newYearData.endDate).toLocaleDateString()}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Archive Previous Active Year</Label>
              <p className="text-sm text-gray-500">
                Mark the previous active academic year as archived
              </p>
            </div>
            <Switch checked={archivePrevious} onCheckedChange={setArchivePrevious} />
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}