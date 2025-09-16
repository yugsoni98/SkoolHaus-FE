import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  BookOpen, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Save,
  X,
  AlertCircle,
  MoreVertical,
  Eye,
  Filter,
  Calendar,
  BookOpenCheck,
  Grid3x3,
  Users
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { Checkbox } from "./ui/checkbox";
import { toast } from "sonner@2.0.3";
import Pagination from "./Pagination";
import FilterDrawer, { FilterButton, FilterOption, FilterValues } from "./FilterDrawer";

interface Subject {
  id: string;
  subjectName: string;
  subjectType: 'Mandatory Theory' | 'Mandatory Practical' | 'Optional Theory' | 'Optional Practical';
  course: string;
  sections: string[];
  academicYear: string;
  status: 'Active' | 'Inactive';
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface Course {
  id: string;
  name: string;
}

interface Section {
  id: string;
  name: string;
  courseId: string;
}

const mockCourses: Course[] = [
  { id: "1", name: "Computer Science" },
  { id: "2", name: "Mathematics" },
  { id: "3", name: "Physics" },
  { id: "4", name: "Chemistry" },
  { id: "5", name: "Biology" },
  { id: "6", name: "English Literature" },
];

const mockSections: Section[] = [
  { id: "1", name: "Section A", courseId: "1" },
  { id: "2", name: "Section B", courseId: "1" },
  { id: "3", name: "Section A", courseId: "2" },
  { id: "4", name: "Section B", courseId: "2" },
  { id: "5", name: "Section A", courseId: "3" },
  { id: "6", name: "Section B", courseId: "3" },
];

const mockSubjects: Subject[] = [
  {
    id: "1",
    subjectName: "Data Structures and Algorithms",
    subjectType: "Mandatory Theory",
    course: "Computer Science",
    sections: [],
    academicYear: "2024-25",
    status: "Active",
    createdBy: "Dr. Sarah Johnson",
    updatedBy: "Dr. Sarah Johnson",
    createdAt: "2024-01-15",
    updatedAt: "2024-03-10"
  },
  {
    id: "2",
    subjectName: "Database Lab",
    subjectType: "Mandatory Practical",
    course: "Computer Science",
    sections: [],
    academicYear: "2024-25",
    status: "Active",
    createdBy: "Prof. Michael Chen",
    updatedBy: "Prof. Michael Chen",
    createdAt: "2024-01-20",
    updatedAt: "2024-02-15"
  },
  {
    id: "3",
    subjectName: "Advanced Machine Learning",
    subjectType: "Optional Theory",
    course: "Computer Science",
    sections: ["Section A", "Section B"],
    academicYear: "2024-25",
    status: "Active",
    createdBy: "Dr. Emily Watson",
    updatedBy: "Dr. Emily Watson",
    createdAt: "2024-02-01",
    updatedAt: "2024-02-01"
  },
  {
    id: "4",
    subjectName: "Calculus I",
    subjectType: "Mandatory Theory",
    course: "Mathematics",
    sections: [],
    academicYear: "2024-25",
    status: "Active",
    createdBy: "Prof. Robert Brown",
    updatedBy: "Prof. Robert Brown",
    createdAt: "2024-01-10",
    updatedAt: "2024-01-10"
  },
  {
    id: "5",
    subjectName: "Web Development Workshop",
    subjectType: "Optional Practical",
    course: "Computer Science",
    sections: ["Section A"],
    academicYear: "2024-25",
    status: "Inactive",
    createdBy: "Ms. Lisa Anderson",
    updatedBy: "Ms. Lisa Anderson",
    createdAt: "2024-03-01",
    updatedAt: "2024-03-15"
  }
];

const filterOptions: FilterOption[] = [
  {
    key: 'subjectName',
    label: 'Subject Name',
    type: 'text',
    placeholder: 'Search by subject name...'
  },
  {
    key: 'subjectType',
    label: 'Subject Type',
    type: 'select',
    options: [
      { value: 'Mandatory Theory', label: 'Mandatory Theory' },
      { value: 'Mandatory Practical', label: 'Mandatory Practical' },
      { value: 'Optional Theory', label: 'Optional Theory' },
      { value: 'Optional Practical', label: 'Optional Practical' }
    ]
  },
  {
    key: 'course',
    label: 'Course/Class',
    type: 'select',
    options: mockCourses.map(course => ({ value: course.name, label: course.name }))
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'Active', label: 'Active' },
      { value: 'Inactive', label: 'Inactive' }
    ]
  },
  {
    key: 'academicYear',
    label: 'Academic Year',
    type: 'select',
    options: [
      { value: '2024-25', label: '2024-25' },
      { value: '2023-24', label: '2023-24' },
      { value: '2025-26', label: '2025-26' }
    ]
  }
];

const getSubjectTypeColor = (type: string) => {
  switch (type) {
    case 'Mandatory Theory':
      return 'bg-classhive-blue text-white';
    case 'Mandatory Practical':
      return 'bg-classhive-green text-white';
    case 'Optional Theory':
      return 'bg-classhive-orange text-white';
    case 'Optional Practical':
      return 'bg-classhive-purple text-white';
    default:
      return 'bg-gray-500 text-white';
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Active':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'Inactive':
      return 'bg-red-100 text-red-800 border-red-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

export default function SubjectManagement() {
  const [subjects, setSubjects] = useState<Subject[]>(mockSubjects);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteAlert, setShowDeleteAlert] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [isMobile, setIsMobile] = useState(false);

  // New subject form state
  const [newSubject, setNewSubject] = useState({
    subjectName: "",
    subjectType: "" as Subject['subjectType'] | "",
    course: "",
    sections: [] as string[],
    academicYear: "2024-25",
    status: "Active" as Subject['status']
  });

  // Check if mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Filter and search logic
  const filteredSubjects = subjects.filter(subject => {
    const matchesSearch = subject.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         subject.course.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilters = Object.entries(filters).every(([key, value]) => {
      if (!value || value === '') return true;
      
      switch (key) {
        case 'subjectName':
          return subject.subjectName.toLowerCase().includes(value.toLowerCase());
        case 'subjectType':
          return subject.subjectType === value;
        case 'course':
          return subject.course === value;
        case 'status':
          return subject.status === value;
        case 'academicYear':
          return subject.academicYear === value;
        default:
          return true;
      }
    });

    return matchesSearch && matchesFilters;
  });

  // Pagination logic
  const totalPages = Math.ceil(filteredSubjects.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedSubjects = filteredSubjects.slice(startIndex, startIndex + itemsPerPage);

  const resetForm = () => {
    setNewSubject({
      subjectName: "",
      subjectType: "",
      course: "",
      sections: [],
      academicYear: "2024-25",
      status: "Active"
    });
  };

  const handleAddSubject = () => {
    if (!newSubject.subjectName || !newSubject.subjectType || !newSubject.course) {
      toast.error("Please fill in all required fields");
      return;
    }

    const subject: Subject = {
      id: Date.now().toString(),
      subjectName: newSubject.subjectName,
      subjectType: newSubject.subjectType,
      course: newSubject.course,
      sections: newSubject.sections,
      academicYear: newSubject.academicYear,
      status: newSubject.status,
      createdBy: "Current User",
      updatedBy: "Current User",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setSubjects([subject, ...subjects]);
    setShowAddModal(false);
    resetForm();
    toast.success("Subject added successfully!");
  };

  const handleEditSubject = () => {
    if (!selectedSubject || !newSubject.subjectName || !newSubject.subjectType || !newSubject.course) {
      toast.error("Please fill in all required fields");
      return;
    }

    const updatedSubjects = subjects.map(subject =>
      subject.id === selectedSubject.id
        ? {
            ...subject,
            subjectName: newSubject.subjectName,
            subjectType: newSubject.subjectType,
            course: newSubject.course,
            sections: newSubject.sections,
            academicYear: newSubject.academicYear,
            status: newSubject.status,
            updatedBy: "Current User",
            updatedAt: new Date().toISOString()
          }
        : subject
    );

    setSubjects(updatedSubjects);
    setShowEditModal(false);
    setSelectedSubject(null);
    resetForm();
    toast.success("Subject updated successfully!");
  };

  const handleDeleteSubject = () => {
    if (!selectedSubject) return;

    setSubjects(subjects.filter(subject => subject.id !== selectedSubject.id));
    setShowDeleteAlert(false);
    setSelectedSubject(null);
    toast.success("Subject deleted successfully!");
  };

  const openEditModal = (subject: Subject) => {
    setSelectedSubject(subject);
    setNewSubject({
      subjectName: subject.subjectName,
      subjectType: subject.subjectType,
      course: subject.course,
      sections: subject.sections,
      academicYear: subject.academicYear,
      status: subject.status
    });
    setShowEditModal(true);
  };

  const openDeleteAlert = (subject: Subject) => {
    setSelectedSubject(subject);
    setShowDeleteAlert(true);
  };

  const handleSectionChange = (sectionName: string, checked: boolean) => {
    if (checked) {
      setNewSubject(prev => ({
        ...prev,
        sections: [...prev.sections, sectionName]
      }));
    } else {
      setNewSubject(prev => ({
        ...prev,
        sections: prev.sections.filter(s => s !== sectionName)
      }));
    }
  };

  const getAvailableSections = () => {
    return mockSections.filter(section => {
      const course = mockCourses.find(c => c.name === newSubject.course);
      return course && section.courseId === course.id;
    });
  };

  const isOptionalSubject = newSubject.subjectType?.includes('Optional');

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-classhive-blue to-classhive-green flex items-center justify-center animate-logo-gentle-glow">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Subject Management</h1>
              <p className="text-gray-600 mt-1">Manage subjects, courses, and academic assignments</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm text-gray-500">Academic Year</p>
              <p className="font-semibold text-gray-900">2024-25</p>
            </div>
            <div className="w-px h-8 bg-gray-300"></div>
            <div className="text-right">
              <p className="text-sm text-gray-500">Total Subjects</p>
              <p className="font-semibold text-gray-900">{subjects.length}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Action Bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6"
      >
        <Card className="border-0 shadow-lg bg-white/80 backdrop-blur-sm">
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Search subjects..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-white border-gray-200 focus:border-classhive-blue"
                  />
                </div>
                
                <FilterButton
                  onClick={() => setFilterDrawerOpen(true)}
                  hasActiveFilters={Object.values(filters).some(value => value && value !== '')}
                />
              </div>

              <Button
                onClick={() => {
                  resetForm();
                  setShowAddModal(true);
                }}
                className="bg-gradient-to-r from-classhive-blue to-classhive-green hover:from-classhive-blue/90 hover:to-classhive-green/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Subject
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Desktop Table View */}
      {!isMobile ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-0 shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50/80 border-b border-gray-200">
                  <tr>
                    <th className="text-left p-4 font-semibold text-gray-900">Subject Details</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Type</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Course/Class</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Sections</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Academic Year</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Status</th>
                    <th className="text-left p-4 font-semibold text-gray-900">Created By</th>
                    <th className="text-right p-4 font-semibold text-gray-900">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  <AnimatePresence>
                    {paginatedSubjects.map((subject, index) => (
                      <motion.tr
                        key={subject.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ delay: index * 0.05 }}
                        className="border-b border-gray-100 hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="p-4">
                          <div>
                            <p className="font-medium text-gray-900">{subject.subjectName}</p>
                            <p className="text-sm text-gray-500">ID: {subject.id}</p>
                          </div>
                        </td>
                        <td className="p-4">
                          <Badge className={`${getSubjectTypeColor(subject.subjectType)} border-0`}>
                            {subject.subjectType}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <BookOpenCheck className="w-4 h-4 text-classhive-blue" />
                            <span className="text-gray-900">{subject.course}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          {subject.sections.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {subject.sections.map((section, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {section}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-500 text-sm">All Sections</span>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-classhive-orange" />
                            <span className="text-gray-900">{subject.academicYear}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <Badge className={`${getStatusColor(subject.status)} border`}>
                            {subject.status}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <div>
                            <p className="text-sm text-gray-900">{subject.createdBy}</p>
                            <p className="text-xs text-gray-500">{new Date(subject.createdAt).toLocaleDateString()}</p>
                          </div>
                        </td>
                        <td className="p-4">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEditModal(subject)}>
                                <Edit className="w-4 h-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => openDeleteAlert(subject)}
                                className="text-red-600 focus:text-red-600"
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      ) : (
        /* Mobile Card View */
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-4"
        >
          <AnimatePresence>
            {paginatedSubjects.map((subject, index) => (
              <motion.div
                key={subject.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="border-0 shadow-lg hover:shadow-xl transition-all duration-300">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 mb-1">{subject.subjectName}</h3>
                        <p className="text-sm text-gray-500">ID: {subject.id}</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEditModal(subject)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => openDeleteAlert(subject)}
                            className="text-red-600 focus:text-red-600"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Type:</span>
                        <Badge className={`${getSubjectTypeColor(subject.subjectType)} border-0 text-xs`}>
                          {subject.subjectType}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Course:</span>
                        <span className="text-sm font-medium">{subject.course}</span>
                      </div>
                      
                      {subject.sections.length > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Sections:</span>
                          <div className="flex flex-wrap gap-1">
                            {subject.sections.map((section, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {section}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Status:</span>
                        <Badge className={`${getStatusColor(subject.status)} border text-xs`}>
                          {subject.status}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Academic Year:</span>
                        <span className="text-sm font-medium">{subject.academicYear}</span>
                      </div>
                      
                      <div className="pt-2 border-t border-gray-100">
                        <p className="text-xs text-gray-500">
                          Created by {subject.createdBy} on {new Date(subject.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-6"
        >
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredSubjects.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
          />
        </motion.div>
      )}

      {/* Add/Edit Subject Modal */}
      <Dialog open={showAddModal || showEditModal} onOpenChange={(open) => {
        if (!open) {
          setShowAddModal(false);
          setShowEditModal(false);
          setSelectedSubject(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-classhive-blue" />
              {showAddModal ? "Add New Subject" : "Edit Subject"}
            </DialogTitle>
            <DialogDescription>
              {showAddModal 
                ? "Create a new subject and assign it to courses and sections." 
                : "Update the subject information and assignments."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Subject Name */}
              <div className="md:col-span-2">
                <Label htmlFor="subjectName" className="text-sm font-medium text-gray-700">
                  Subject Name *
                </Label>
                <Input
                  id="subjectName"
                  value={newSubject.subjectName}
                  onChange={(e) => setNewSubject(prev => ({ ...prev, subjectName: e.target.value }))}
                  placeholder="Enter subject name"
                  className="mt-1"
                />
              </div>

              {/* Subject Type */}
              <div>
                <Label htmlFor="subjectType" className="text-sm font-medium text-gray-700">
                  Subject Type *
                </Label>
                <Select
                  value={newSubject.subjectType}
                  onValueChange={(value: Subject['subjectType']) => 
                    setNewSubject(prev => ({ ...prev, subjectType: value, sections: [] }))
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select subject type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Mandatory Theory">Mandatory Theory</SelectItem>
                    <SelectItem value="Mandatory Practical">Mandatory Practical</SelectItem>
                    <SelectItem value="Optional Theory">Optional Theory</SelectItem>
                    <SelectItem value="Optional Practical">Optional Practical</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Course */}
              <div>
                <Label htmlFor="course" className="text-sm font-medium text-gray-700">
                  Course/Class *
                </Label>
                <Select
                  value={newSubject.course}
                  onValueChange={(value) => setNewSubject(prev => ({ ...prev, course: value, sections: [] }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {mockCourses.map((course) => (
                      <SelectItem key={course.id} value={course.name}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sections - Only show for Optional subjects */}
              {isOptionalSubject && newSubject.course && (
                <div className="md:col-span-2">
                  <Label className="text-sm font-medium text-gray-700">
                    Sections {isOptionalSubject && "(Optional subjects only)"}
                  </Label>
                  <div className="mt-2 space-y-2 p-3 border border-gray-200 rounded-md bg-gray-50">
                    {getAvailableSections().map((section) => (
                      <div key={section.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`section-${section.id}`}
                          checked={newSubject.sections.includes(section.name)}
                          onCheckedChange={(checked) => handleSectionChange(section.name, checked as boolean)}
                        />
                        <Label htmlFor={`section-${section.id}`} className="text-sm">
                          {section.name}
                        </Label>
                      </div>
                    ))}
                    {getAvailableSections().length === 0 && (
                      <p className="text-sm text-gray-500">No sections available for this course</p>
                    )}
                  </div>
                </div>
              )}

              {/* Academic Year */}
              <div>
                <Label htmlFor="academicYear" className="text-sm font-medium text-gray-700">
                  Academic Year
                </Label>
                <Select
                  value={newSubject.academicYear}
                  onValueChange={(value) => setNewSubject(prev => ({ ...prev, academicYear: value }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2024-25">2024-25</SelectItem>
                    <SelectItem value="2023-24">2023-24</SelectItem>
                    <SelectItem value="2025-26">2025-26</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Status */}
              <div>
                <Label htmlFor="status" className="text-sm font-medium text-gray-700">
                  Status
                </Label>
                <div className="flex items-center space-x-2 mt-1">
                  <Switch
                    checked={newSubject.status === 'Active'}
                    onCheckedChange={(checked) => setNewSubject(prev => ({ 
                      ...prev, 
                      status: checked ? 'Active' : 'Inactive' 
                    }))}
                  />
                  <Label className="text-sm text-gray-600">
                    {newSubject.status}
                  </Label>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => {
                setShowAddModal(false);
                setShowEditModal(false);
                setSelectedSubject(null);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={showAddModal ? handleAddSubject : handleEditSubject}
              className="bg-gradient-to-r from-classhive-blue to-classhive-green hover:from-classhive-blue/90 hover:to-classhive-green/90"
            >
              <Save className="w-4 h-4 mr-2" />
              {showAddModal ? "Add Subject" : "Update Subject"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteAlert} onOpenChange={setShowDeleteAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              Delete Subject
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedSubject?.subjectName}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSubject}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Filter Drawer */}
      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        options={filterOptions}
        values={filters}
        onValuesChange={setFilters}
        onClearAll={() => setFilters({})}
      />
    </div>
  );
}