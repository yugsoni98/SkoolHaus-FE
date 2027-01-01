import React, { useState, useEffect } from "react";
import { createStudent, addGuardian, splitName, setIdentity, possibleDuplicates, readmitStudent, carriedOverLines, type PupilMatch, type Relation } from "../lib/api/people";
import ExistingPupilStep from "./ExistingPupilStep";
import { StudentGovCard, EMPTY_GOV, govErrors, govProfile, type GovFields } from "./StudentGovFields";
import { activeYear, listClasses, listYears, text, type SchoolClass } from "../lib/api/academic";
import { errorMessage } from "../lib/api/client";
import { motion } from "motion/react";
import { 
  User, 
  GraduationCap, 
  Users, 
  FileText, 
  ChevronRight, 
  ChevronLeft,
  Camera,
  X,
  UserPlus,
  Check
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Badge } from "./ui/badge";
import { Progress } from "./ui/progress";
import { toast } from "sonner";

interface StudentFormData {
  // Personal Details
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  religion: string;
  caste: string;
  address: string;
  profileImage: string;
  
  // Academic Info
  admissionNo: string;
  class: string;
  section: string;
  academicYear: string;
  rollNumber: string;
  
  // Parent/Guardian Details
  fatherName: string;
  motherName: string;
  guardianName: string;
  relation: string;
  parentEmail: string;
  fatherPhone: string;
  motherPhone: string;
  fatherOccupation: string;
  motherOccupation: string;
  
  // Other Info
  rteStatus: string;
  previousSchool: string;
  medicalConditions: string;
  notes: string;
}

interface StudentFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentData?: any;
  mode: 'add' | 'edit';
  onSaved?: () => void;
}

const initialFormData: StudentFormData = {
  firstName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  bloodGroup: "",
  religion: "",
  caste: "",
  address: "",
  profileImage: "",
  admissionNo: "",
  class: "",
  section: "",
  academicYear: "",
  rollNumber: "",
  fatherName: "",
  motherName: "",
  guardianName: "",
  relation: "Father",
  parentEmail: "",
  fatherPhone: "",
  motherPhone: "",
  fatherOccupation: "",
  motherOccupation: "",
  rteStatus: "No",
  previousSchool: "",
  medicalConditions: "",
  notes: ""
};

export default function StudentForm({ open, onOpenChange, studentData, mode, onSaved }: StudentFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<StudentFormData>(
    studentData ? { ...studentData } : initialFormData
  );
  const [errors, setErrors] = useState<Partial<StudentFormData>>({});
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [yearNames, setYearNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [gov, setGov] = useState<GovFields>(EMPTY_GOV);
  // Set when the child looks like a pupil already on record
  const [matches, setMatches] = useState<PupilMatch[] | null>(null);

  // Classes and sections of the current year, for the dropdowns
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const [year, years] = await Promise.all([activeYear(), listYears()]);
        setYearNames(years.map((y) => y.name));
        setClasses(year ? await listClasses(year.id) : []);
        if (year) setFormData((prev) => (prev.academicYear ? prev : { ...prev, academicYear: year.name }));
      } catch (e) {
        toast.error(errorMessage(e, 'Failed to load classes'));
      }
    })();
  }, [open]);

  const className = (c: SchoolClass) => text(c.name) || `Class ${c.grade_level}`;
  // Two boards can both have a "Class 6": their board then tells them apart.
  const classLabel = (c: SchoolClass) =>
    classes.filter((x) => className(x) === className(c)).length > 1 && c.board ? `${className(c)} (${String(c.board).toUpperCase()})` : className(c);
  const chosenClass = classes.find((c) => classLabel(c) === formData.class);
  const sectionChoices: { id: string; name: string }[] = ((chosenClass as any)?.sections || []).map((x: any) => ({ id: String(x.id), name: String(x.name) }));

  const steps = [
    {
      id: 1,
      title: "Personal Details",
      icon: User,
      description: "Basic information about the student"
    },
    {
      id: 2,
      title: "Academic Information",
      icon: GraduationCap,
      description: "Class, section, and academic details"
    },
    {
      id: 3,
      title: "Parent/Guardian Details", 
      icon: Users,
      description: "Contact information of parents/guardians"
    },
    {
      id: 4,
      title: "Additional Information",
      icon: FileText,
      description: "Medical conditions, notes, and other details"
    }
  ];

  const handleInputChange = (field: keyof StudentFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const validateStep = (step: number): boolean => {
    const newErrors: Partial<StudentFormData> = {};

    switch (step) {
      case 1:
        if (!formData.firstName.trim()) newErrors.firstName = "First name is required";
        if (!formData.lastName.trim()) newErrors.lastName = "Last name is required";
        if (!formData.dateOfBirth) newErrors.dateOfBirth = "Date of birth is required";
        if (!formData.gender) newErrors.gender = "Gender is required";
        if (!formData.address.trim()) newErrors.address = "Address is required";
        break;
      case 2:
        if (!formData.admissionNo.trim()) newErrors.admissionNo = "Admission number is required";
        if (!formData.class) newErrors.class = "Class is required";
        if (!formData.section) newErrors.section = "Section is required";
        if (!formData.academicYear) newErrors.academicYear = "Academic year is required";
        break;
      case 3:
        if (!formData.fatherName.trim() && !formData.motherName.trim() && !formData.guardianName.trim()) {
          newErrors.fatherName = "At least one parent/guardian name is required";
        }
        if (!formData.parentEmail.trim()) newErrors.parentEmail = "Parent email is required";
        if (!formData.fatherPhone.trim() && !formData.motherPhone.trim()) {
          newErrors.fatherPhone = "At least one parent phone number is required";
        }
        break;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, steps.length));
    }
  };

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const finish = (message: string, details: string[] = []) => {
    if (details.length) {
      // What was set up again for a pupil who came back stays up long enough to read.
      toast.success(message, {
        duration: 12000,
        description: (
          <ul className="mt-1 space-y-0.5 text-sm" data-testid="readmit-carried-over">
            {details.map((d) => <li key={d}>{d}</li>)}
          </ul>
        ),
      });
    } else {
      toast.success(message);
    }
    onSaved?.();
    onOpenChange(false);
    setCurrentStep(1);
    setFormData(initialFormData);
    setGov(EMPTY_GOV);
    setErrors({});
    setMatches(null);
  };

  const handleSubmit = async (createAnywayReason?: string) => {
    if (!validateStep(currentStep) || saving) return;
    const govProblem = govErrors(gov);
    if (govProblem) {
      toast.error(govProblem);
      return;
    }
    const section = sectionChoices.find((x) => x.name === formData.section);
    if (!section) {
      toast.error('Choose a section of this year');
      return;
    }
    const gender = formData.gender === 'Male' ? 'male' : formData.gender === 'Female' ? 'female' : 'transgender';
    const cat = formData.caste.trim().toLowerCase();
    const social = (['general', 'sc', 'st', 'obc'] as const).find((c) => c === cat) || null;
    const roll = parseInt(formData.rollNumber, 10);
    const enrolment = {
      section_id: section.id,
      roll_number: Number.isFinite(roll) && roll > 0 ? roll : null,
      rte: formData.rteStatus === 'Yes',
    };
    setSaving(true);
    try {
      const student = await createStudent({
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim() || null,
        birth_date: formData.dateOfBirth,
        gender,
        blood_group: formData.bloodGroup || null,
        social_category: social,
        admission_number: formData.admissionNo.trim() || null,
        ...govProfile(gov),
        enrolment: {
          ...enrolment,
          ...(gov.previousStatus ? { previous_status: gov.previousStatus } : {}),
        },
        existing_check: {
          phones: [formData.fatherPhone, formData.motherPhone].map((p) => p.trim()).filter(Boolean),
          aadhaar: gov.aadhaar || null,
          pen: gov.pen || null,
          apaar_id: gov.apaar || null,
        },
        create_anyway_reason: createAnywayReason || null,
      } as Parameters<typeof createStudent>[0]);
      if (gov.aadhaar || gov.pen || gov.apaar) {
        await setIdentity(student.id, {
          ...(gov.aadhaar ? { aadhaar: gov.aadhaar } : {}),
          ...(gov.pen ? { pen: gov.pen } : {}),
          ...(gov.apaar ? { apaar_id: gov.apaar } : {}),
        }).catch((e) => toast.error(errorMessage(e, 'The student is saved, but the ID numbers were not')));
      }
      const address = formData.address.trim() ? { lines: [formData.address.trim()] } : null;
      const parents: { relation: Relation; name: string; phone: string; occupation: string }[] = [
        { relation: 'father', name: formData.fatherName, phone: formData.fatherPhone, occupation: formData.fatherOccupation },
        { relation: 'mother', name: formData.motherName, phone: formData.motherPhone, occupation: formData.motherOccupation },
      ];
      const rel = formData.relation.toLowerCase();
      const otherRelation: Relation = rel === 'father' || rel === 'mother' || rel === 'guardian' || rel === 'grandparent' ? (rel as Relation) : rel === 'other' ? 'other' : 'guardian';
      if (formData.guardianName.trim()) parents.push({ relation: otherRelation, name: formData.guardianName, phone: '', occupation: '' });
      let first = true;
      for (const p of parents) {
        if (!p.name.trim()) continue;
        await addGuardian(student.id, {
          relation: p.relation,
          is_primary: first,
          gets_fee_messages: first,
          guardian: {
            ...splitName(p.name),
            phones: p.phone.trim() ? [p.phone.trim()] : [],
            email: first ? formData.parentEmail.trim() || null : null,
            occupation: p.occupation.trim() || null,
            address,
          },
        });
        first = false;
      }
      finish(`Student ${mode === 'add' ? 'added' : 'updated'} successfully!`);
    } catch (e) {
      const found = possibleDuplicates(e);
      if (found) setMatches(found);
      else toast.error(errorMessage(e, 'Failed to save student'));
    } finally {
      setSaving(false);
    }
  };

  // The child is already on record: admit that pupil again with the chosen place. Their
  // guardians stay as on record.
  const linkExisting = async (m: PupilMatch) => {
    const section = sectionChoices.find((x) => x.name === formData.section);
    if (!section || saving) return;
    const roll = parseInt(formData.rollNumber, 10);
    setSaving(true);
    try {
      const back = await readmitStudent(
        m.student_id,
        { section_id: section.id, roll_number: Number.isFinite(roll) && roll > 0 ? roll : null, rte: formData.rteStatus === 'Yes' },
        'Admitted again from the student form',
      );
      finish(`${m.name} is admitted again on their own record`, carriedOverLines(back.carried_over));
    } catch (e) {
      toast.error(errorMessage(e, 'Failed to admit the pupil again'));
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        handleInputChange('profileImage', e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6">
            {/* Profile Image Upload */}
            <div className="flex flex-col items-center space-y-4">
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-primary/20 shadow-lg">
                  <AvatarImage src={formData.profileImage} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                    {formData.firstName[0]}{formData.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <label className="absolute bottom-0 right-0 bg-primary text-white rounded-full p-2 cursor-pointer hover:bg-primary/90 transition-colors shadow-lg">
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-700">Upload student photo</p>
                <p className="text-sm text-gray-500">JPG, PNG or GIF • Max 5MB</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-sm font-medium text-gray-700">First Name *</Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange('firstName', e.target.value)}
                  className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.firstName ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                  placeholder="Enter first name"
                />
                {errors.firstName && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.firstName}
                </p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-sm font-medium text-gray-700">Last Name *</Label>
                <Input
                  id="lastName"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange('lastName', e.target.value)}
                  className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.lastName ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                  placeholder="Enter last name"
                />
                {errors.lastName && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.lastName}
                </p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="dateOfBirth" className="text-sm font-medium text-gray-700">Date of Birth *</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                  className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.dateOfBirth ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                />
                {errors.dateOfBirth && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.dateOfBirth}
                </p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="gender" className="text-sm font-medium text-gray-700">Gender *</Label>
                <Select value={formData.gender} onValueChange={(value) => handleInputChange('gender', value)}>
                  <SelectTrigger className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.gender ? 'border-red-500 focus:border-red-500' : ''
                  }`}>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {errors.gender && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.gender}
                </p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="bloodGroup" className="text-sm font-medium text-gray-700">Blood Group</Label>
                <Select value={formData.bloodGroup} onValueChange={(value) => handleInputChange('bloodGroup', value)}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary transition-colors">
                    <SelectValue placeholder="Select blood group" />
                  </SelectTrigger>
                  <SelectContent>
                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                      <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="religion" className="text-sm font-medium text-gray-700">Religion</Label>
                <Input
                  id="religion"
                  value={formData.religion}
                  onChange={(e) => handleInputChange('religion', e.target.value)}
                  placeholder="Enter religion (optional)"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address" className="text-sm font-medium text-gray-700">Address *</Label>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="Enter complete address"
                className={`border-gray-200 focus:border-primary transition-colors resize-none ${
                  errors.address ? 'border-red-500 focus:border-red-500' : ''
                }`}
                rows={4}
              />
              {errors.address && <p className="text-red-500 text-sm flex items-center gap-1">
                <X className="w-3 h-3" />
                {errors.address}
              </p>}
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="admissionNo" className="text-sm font-medium text-gray-700">Admission Number *</Label>
                <Input
                  id="admissionNo"
                  value={formData.admissionNo}
                  onChange={(e) => handleInputChange('admissionNo', e.target.value)}
                  placeholder="e.g., 2024001"
                  className={`h-11 border-gray-200 focus:border-primary transition-colors font-mono ${
                    errors.admissionNo ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                />
                {errors.admissionNo && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.admissionNo}
                </p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="rollNumber" className="text-sm font-medium text-gray-700">Roll Number</Label>
                <Input
                  id="rollNumber"
                  value={formData.rollNumber}
                  onChange={(e) => handleInputChange('rollNumber', e.target.value)}
                  placeholder="Roll number in class"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="class" className="text-sm font-medium text-gray-700">Class *</Label>
                <Select value={formData.class} onValueChange={(value) => handleInputChange('class', value)}>
                  <SelectTrigger className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.class ? 'border-red-500 focus:border-red-500' : ''
                  }`}>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={classLabel(c)}>{classLabel(c)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.class && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.class}
                </p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="section" className="text-sm font-medium text-gray-700">Section *</Label>
                <Select value={formData.section} onValueChange={(value) => handleInputChange('section', value)}>
                  <SelectTrigger className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.section ? 'border-red-500 focus:border-red-500' : ''
                  }`}>
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectionChoices.map(section => (
                      <SelectItem key={section.id} value={section.name}>Section {section.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.section && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.section}
                </p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="academicYear" className="text-sm font-medium text-gray-700">Academic Year *</Label>
                <Select value={formData.academicYear} onValueChange={(value) => handleInputChange('academicYear', value)}>
                  <SelectTrigger className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.academicYear ? 'border-red-500 focus:border-red-500' : ''
                  }`}>
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent>
                    {yearNames.map((y) => (
                      <SelectItem key={y} value={y}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.academicYear && <p className="text-red-500 text-sm flex items-center gap-1">
                  <X className="w-3 h-3" />
                  {errors.academicYear}
                </p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="previousSchool" className="text-sm font-medium text-gray-700">Previous School</Label>
              <Input
                id="previousSchool"
                value={formData.previousSchool}
                onChange={(e) => handleInputChange('previousSchool', e.target.value)}
                placeholder="Name of previous school (if any)"
                className="h-11 border-gray-200 focus:border-primary transition-colors"
              />
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="fatherName" className="text-sm font-medium text-gray-700">Father's Name</Label>
                <Input
                  id="fatherName"
                  value={formData.fatherName}
                  onChange={(e) => handleInputChange('fatherName', e.target.value)}
                  placeholder="Father's full name"
                  className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                    errors.fatherName ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherName" className="text-sm font-medium text-gray-700">Mother's Name</Label>
                <Input
                  id="motherName"
                  value={formData.motherName}
                  onChange={(e) => handleInputChange('motherName', e.target.value)}
                  placeholder="Mother's full name"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
            </div>
            {errors.fatherName && <p className="text-red-500 text-sm flex items-center gap-1">
              <X className="w-3 h-3" />
              {errors.fatherName}
            </p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="fatherPhone" className="text-sm font-medium text-gray-700">Father's Phone</Label>
                <Input
                  id="fatherPhone"
                  value={formData.fatherPhone}
                  onChange={(e) => handleInputChange('fatherPhone', e.target.value)}
                  placeholder="98290 41111"
                  className={`h-11 border-gray-200 focus:border-primary transition-colors font-mono ${
                    errors.fatherPhone ? 'border-red-500 focus:border-red-500' : ''
                  }`}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherPhone" className="text-sm font-medium text-gray-700">Mother's Phone</Label>
                <Input
                  id="motherPhone"
                  value={formData.motherPhone}
                  onChange={(e) => handleInputChange('motherPhone', e.target.value)}
                  placeholder="98290 41111"
                  className="h-11 border-gray-200 focus:border-primary transition-colors font-mono"
                />
              </div>
            </div>
            {errors.fatherPhone && <p className="text-red-500 text-sm flex items-center gap-1">
              <X className="w-3 h-3" />
              {errors.fatherPhone}
            </p>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="fatherOccupation" className="text-sm font-medium text-gray-700">Father's Occupation</Label>
                <Input
                  id="fatherOccupation"
                  value={formData.fatherOccupation}
                  onChange={(e) => handleInputChange('fatherOccupation', e.target.value)}
                  placeholder="Father's occupation"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="motherOccupation" className="text-sm font-medium text-gray-700">Mother's Occupation</Label>
                <Input
                  id="motherOccupation"
                  value={formData.motherOccupation}
                  onChange={(e) => handleInputChange('motherOccupation', e.target.value)}
                  placeholder="Mother's occupation"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
              <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Guardian Information (if different)
              </h4>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="guardianName" className="text-sm font-medium text-gray-700">Guardian Name</Label>
                  <Input
                    id="guardianName"
                    value={formData.guardianName}
                    onChange={(e) => handleInputChange('guardianName', e.target.value)}
                    placeholder="Guardian's full name"
                    className="h-11 border-gray-200 focus:border-primary transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="relation" className="text-sm font-medium text-gray-700">Relation</Label>
                    <Select value={formData.relation} onValueChange={(value) => handleInputChange('relation', value)}>
                      <SelectTrigger className="h-11 border-gray-200 focus:border-primary transition-colors">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Father">Father</SelectItem>
                        <SelectItem value="Mother">Mother</SelectItem>
                        <SelectItem value="Guardian">Guardian</SelectItem>
                        <SelectItem value="Uncle">Uncle</SelectItem>
                        <SelectItem value="Aunt">Aunt</SelectItem>
                        <SelectItem value="Grandparent">Grandparent</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="parentEmail" className="text-sm font-medium text-gray-700">Primary Email *</Label>
                    <Input
                      id="parentEmail"
                      type="email"
                      value={formData.parentEmail}
                      onChange={(e) => handleInputChange('parentEmail', e.target.value)}
                      placeholder="parent@email.com"
                      className={`h-11 border-gray-200 focus:border-primary transition-colors ${
                        errors.parentEmail ? 'border-red-500 focus:border-red-500' : ''
                      }`}
                    />
                    {errors.parentEmail && <p className="text-red-500 text-sm flex items-center gap-1">
                      <X className="w-3 h-3" />
                      {errors.parentEmail}
                    </p>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="rteStatus" className="text-sm font-medium text-gray-700">RTE Status</Label>
                <Select value={formData.rteStatus} onValueChange={(value) => handleInputChange('rteStatus', value)}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary transition-colors">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Yes">Yes</SelectItem>
                    <SelectItem value="No">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="caste" className="text-sm font-medium text-gray-700">Caste/Category</Label>
                <Input
                  id="caste"
                  value={formData.caste}
                  onChange={(e) => handleInputChange('caste', e.target.value)}
                  placeholder="e.g., General, OBC, SC, ST"
                  className="h-11 border-gray-200 focus:border-primary transition-colors"
                />
              </div>
            </div>

            <StudentGovCard value={gov} onChange={setGov} />

            <div className="space-y-2">
              <Label htmlFor="medicalConditions" className="text-sm font-medium text-gray-700">Medical Conditions/Allergies</Label>
              <Textarea
                id="medicalConditions"
                value={formData.medicalConditions}
                onChange={(e) => handleInputChange('medicalConditions', e.target.value)}
                placeholder="Any medical conditions, allergies, or special requirements"
                rows={4}
                className="border-gray-200 focus:border-primary transition-colors resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-sm font-medium text-gray-700">Additional Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => handleInputChange('notes', e.target.value)}
                placeholder="Any additional information about the student"
                rows={4}
                className="border-gray-200 focus:border-primary transition-colors resize-none"
              />
            </div>

            {/* Form Summary */}
            <Card className="bg-primary/5 border-primary/20 shadow-sm">
              <CardHeader className="bg-primary/10 border-b border-primary/20">
                <CardTitle className="flex items-center gap-3 text-primary">
                  <Check className="w-5 h-5" />
                  Review Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Student Name:</span>
                    <span className="font-semibold text-gray-900">{formData.firstName} {formData.lastName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Admission No:</span>
                    <span className="font-mono bg-gray-100 px-2 py-1 rounded-md text-sm">{formData.admissionNo}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Class & Section:</span>  
                    <div className="flex gap-2">
                      <Badge className="bg-blue-50 border-blue-200 text-blue-700">
                        {formData.class}
                      </Badge>
                      <Badge className="bg-purple-50 border-purple-200 text-purple-700">
                        {formData.section}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600 font-medium">Academic Year:</span>
                    <span className="font-semibold text-gray-900">{formData.academicYear}</span>
                  </div>
                  <div className="flex justify-between items-center md:col-span-2">
                    <span className="text-gray-600 font-medium">Parent Contact:</span>
                    <span className="font-semibold text-gray-900">{formData.parentEmail}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <UserPlus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                {mode === 'add' ? 'Add New Student' : 'Edit Student'}
              </h2>
              <p className="text-gray-600 font-normal text-sm">
                {mode === 'add' 
                  ? 'Fill in the student information across multiple steps' 
                  : 'Update the student information'
                }
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        {/* Progress Steps */}
        <div className="my-8">
          <div className="flex items-center justify-between mb-6">
            {steps.map((step, index) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className={`relative flex items-center justify-center w-12 h-12 rounded-xl border-2 transition-all duration-300 ${
                  currentStep === step.id 
                    ? 'bg-primary border-primary text-white shadow-lg' 
                    : currentStep > step.id
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-md'
                    : 'border-gray-300 text-gray-400 bg-white'
                }`}>
                  {currentStep > step.id ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-1 mx-4 rounded-full transition-all duration-500 ${
                    currentStep > step.id ? 'bg-emerald-400' : 'bg-gray-200'
                  }`} />
                )}
              </div>
            ))}
          </div>

          {/* Step Progress Bar */}
          <div className="mb-4">
            <div className="flex justify-between text-sm text-gray-600 mb-2">
              <span>Progress</span>
              <span>{Math.round((currentStep / steps.length) * 100)}% Complete</span>
            </div>
            <Progress value={(currentStep / steps.length) * 100} className="h-2" />
          </div>
        </div>

        {/* Current Step Info */}
        <div className="text-center mb-8 p-6 bg-gray-50 rounded-xl border border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {steps[currentStep - 1].title}
          </h3>
          <p className="text-gray-600 text-sm">
            {steps[currentStep - 1].description}
          </p>
        </div>

        {/* Step Content */}
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
          className="mb-8"
        >
          {matches ? (
            <ExistingPupilStep
              matches={matches}
              saving={saving}
              onLink={(m) => void linkExisting(m)}
              onCreateAnyway={(reason) => void handleSubmit(reason)}
              onBack={() => setMatches(null)}
            />
          ) : (
            renderStepContent()
          )}
        </motion.div>

        {/* Navigation Buttons */}
        {!matches && <div className="flex justify-between items-center pt-8 border-t border-gray-200">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            className="flex items-center gap-2 px-6 py-2 border-gray-200 hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full font-medium">
              Step {currentStep} of {steps.length}
            </span>
          </div>

          {currentStep === steps.length ? (
            <Button
              onClick={() => void handleSubmit()}
              className="flex items-center gap-2 px-6 py-2 bg-primary hover:bg-primary/90 transition-colors"
            >
              <Check className="w-4 h-4" />
              {mode === 'add' ? 'Add Student' : 'Update Student'}
            </Button>
          ) : (
            <Button
              onClick={handleNext}
              className="flex items-center gap-2 px-6 py-2 bg-primary hover:bg-primary/90 transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          )}
        </div>}
      </DialogContent>
    </Dialog>
  );
}