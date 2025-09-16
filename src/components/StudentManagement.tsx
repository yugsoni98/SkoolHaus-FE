import { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Plus, 
  Upload, 
  Search, 
  Filter,
  Eye,
  Edit,
  Trash2,
  MoreHorizontal,
  UserPlus,
  Download,
  X,
  ChevronDown,
  ChevronRight,
  Phone,
  Mail,
  GraduationCap,
  FileText,
  User,
  UserCheck,
  DollarSign,
  TrendingUp
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { Separator } from "./ui/separator";
import { Label } from "./ui/label";
import { Progress } from "./ui/progress";
import { toast } from "sonner@2.0.3";
import StudentForm from "./StudentForm";

// Mock data for students
const mockStudents = [
  {
    id: "STU001",
    admissionNo: "2024001",
    name: "Emma Rodriguez",
    class: "Class 10",
    section: "A",
    academicYear: "2024-25",
    dateOfBirth: "2009-03-15",
    gender: "Female",
    bloodGroup: "O+",
    address: "123 Oak Street, Springfield, IL 62701",
    father: "Carlos Rodriguez",
    mother: "Maria Rodriguez",
    guardian: "",
    parentEmail: "carlos.rodriguez@email.com",
    phone: "+1 (555) 123-4567",
    status: "Active",
    profileImage: "",
    subjects: ["Mathematics", "Physics", "Chemistry", "Biology", "English"],
    attendance: 92,
    fees: { total: 5000, paid: 3500, pending: 1500 }
  },
  {
    id: "STU002", 
    admissionNo: "2024002",
    name: "James Chen",
    class: "Class 10",
    section: "B",
    academicYear: "2024-25",
    dateOfBirth: "2009-07-22",
    gender: "Male",
    bloodGroup: "A+",
    address: "456 Pine Avenue, Springfield, IL 62702",
    father: "David Chen",
    mother: "Lisa Chen",
    guardian: "",
    parentEmail: "david.chen@email.com",
    phone: "+1 (555) 234-5678",
    status: "Active",
    profileImage: "",
    subjects: ["Mathematics", "Physics", "Chemistry", "Computer Science", "English"],
    attendance: 95,
    fees: { total: 5000, paid: 5000, pending: 0 }
  },
  {
    id: "STU003",
    admissionNo: "2023156",
    name: "Sophia Patel",
    class: "Class 12",
    section: "A",
    academicYear: "2024-25",
    dateOfBirth: "2007-11-08",
    gender: "Female",
    bloodGroup: "B+",
    address: "789 Elm Drive, Springfield, IL 62703",
    father: "Raj Patel",
    mother: "Priya Patel",
    guardian: "",
    parentEmail: "raj.patel@email.com",
    phone: "+1 (555) 345-6789",
    status: "Active",
    profileImage: "",
    subjects: ["Mathematics", "Physics", "Chemistry", "Biology", "English"],
    attendance: 88,
    fees: { total: 6000, paid: 4000, pending: 2000 }
  },
  {
    id: "STU004",
    admissionNo: "2023089",
    name: "Marcus Johnson",
    class: "Class 11",
    section: "B",
    academicYear: "2024-25",
    dateOfBirth: "2008-05-14",
    gender: "Male",
    bloodGroup: "O-",
    address: "321 Maple Street, Springfield, IL 62704",
    father: "Michael Johnson",
    mother: "Angela Johnson",
    guardian: "",
    parentEmail: "michael.johnson@email.com",
    phone: "+1 (555) 456-7890",
    status: "Alumni",
    profileImage: "",
    subjects: ["Mathematics", "Physics", "Chemistry", "Economics", "English"],
    attendance: 91,
    fees: { total: 5500, paid: 5500, pending: 0 }
  }
];

interface StudentManagementProps {
  onBack?: () => void;
}

export default function StudentManagement({ onBack }: StudentManagementProps) {
  const [students, setStudents] = useState(mockStudents);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSection, setSelectedSection] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedYear, setSelectedYear] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [uploadStep, setUploadStep] = useState(1);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Calculate statistics
  const totalStudents = students.length;
  const activeStudents = students.filter(s => s.status === "Active").length;
  const alumniStudents = students.filter(s => s.status === "Alumni").length;
  const pendingFees = students.reduce((total, s) => total + s.fees.pending, 0);

  // Filter students based on search and filters
  const filteredStudents = students.filter(student => {
    const matchesSearch = 
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.admissionNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.phone.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesClass = selectedClass === "all" || student.class === selectedClass;
    const matchesSection = selectedSection === "all" || student.section === selectedSection;
    const matchesStatus = selectedStatus === "all" || student.status === selectedStatus;
    const matchesYear = selectedYear === "all" || student.academicYear === selectedYear;

    return matchesSearch && matchesClass && matchesSection && matchesStatus && matchesYear;
  });

  // Pagination
  const itemsPerPage = 10;
  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleDelete = (studentId: string) => {
    setStudents(students.filter(s => s.id !== studentId));
    toast.success("Student deleted successfully");
  };

  const toggleCardExpansion = (studentId: string) => {
    const newExpanded = new Set(expandedCards);
    if (newExpanded.has(studentId)) {
      newExpanded.delete(studentId);
    } else {
      newExpanded.add(studentId);
    }
    setExpandedCards(newExpanded);
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Alumni: "bg-slate-50 text-slate-700 border-slate-200",
      Transferred: "bg-amber-50 text-amber-700 border-amber-200"
    };
    return variants[status as keyof typeof variants] || "bg-gray-50 text-gray-700 border-gray-200";
  };

  const handleBulkUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadStep(2);
      setUploadProgress(0);
      
      // Simulate file processing
      const interval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            setUploadStep(3);
            setTimeout(() => {
              toast.success(`File "${file.name}" uploaded successfully!`);
              setShowBulkUpload(false);
              setUploadStep(1);
              setUploadProgress(0);
            }, 1000);
            return 100;
          }
          return prev + 10;
        });
      }, 200);
    }
  };

  const resetFilters = () => {
    setSelectedClass("all");
    setSelectedSection("all");
    setSelectedStatus("all");
    setSelectedYear("all");
    setFilterOpen(false);
  };

  const applyFilters = () => {
    setFilterOpen(false);
    setCurrentPage(1);
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      {/* Professional Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center shadow-sm">
            <Users className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Student Management</h1>
            <p className="text-gray-600 mt-1">Manage student records and information</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            onClick={() => setShowBulkUpload(true)}
            variant="outline" 
            className="flex items-center gap-2 border-gray-200 hover:border-primary hover:text-primary transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Bulk Upload</span>
          </Button>
          <Button 
            onClick={() => setShowAddStudent(true)}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Student</span>
          </Button>
        </div>
      </motion.div>

      {/* Summary Statistics Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
      >
        <Card className="border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Students</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">{totalStudents}</p>
              </div>
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Students</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">{activeStudents}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Alumni</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">{alumniStudents}</p>
              </div>
              <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center">
                <GraduationCap className="w-6 h-6 text-slate-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pending Fees</p>
                <p className="text-2xl font-semibold text-gray-900 mt-2">${pendingFees.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Search and Filter Bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6"
      >
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <Input
              placeholder="Search by name, admission number, or phone"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 border-gray-200 focus:border-primary focus:ring-primary/20 h-11"
            />
          </div>
          
          <Button 
            onClick={() => setFilterOpen(true)}
            variant="outline" 
            className="flex items-center gap-2 h-11 px-6 border-gray-200 hover:border-primary hover:text-primary transition-colors"
          >
            <Filter className="w-4 h-4" />
            Filters
            {(selectedClass !== "all" || selectedSection !== "all" || selectedStatus !== "all" || selectedYear !== "all") && (
              <div className="w-2 h-2 bg-primary rounded-full ml-1"></div>
            )}
          </Button>
        </div>
      </motion.div>

      {/* Filter Popup Modal */}
      <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Filter className="w-5 h-5 text-primary" />
              </div>
              Filter Students
            </DialogTitle>
            <DialogDescription>
              Apply filters to refine the student list
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6 mt-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Academic Year</Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Years</SelectItem>
                    <SelectItem value="2024-25">2024-25</SelectItem>
                    <SelectItem value="2023-24">2023-24</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Class</Label>
                <Select value={selectedClass} onValueChange={setSelectedClass}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Classes</SelectItem>
                    <SelectItem value="Class 10">Class 10</SelectItem>
                    <SelectItem value="Class 11">Class 11</SelectItem>
                    <SelectItem value="Class 12">Class 12</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Section</Label>
                <Select value={selectedSection} onValueChange={setSelectedSection}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sections</SelectItem>
                    <SelectItem value="A">Section A</SelectItem>
                    <SelectItem value="B">Section B</SelectItem>
                    <SelectItem value="C">Section C</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Status</Label>
                <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                  <SelectTrigger className="h-11 border-gray-200 focus:border-primary">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Alumni">Alumni</SelectItem>
                    <SelectItem value="Transferred">Transferred</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button 
                onClick={resetFilters}
                variant="outline"
                className="flex-1 h-11 border-gray-200"
              >
                Reset
              </Button>
              <Button 
                className="flex-1 h-11 bg-primary hover:bg-primary/90"
                onClick={applyFilters}
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Desktop Table View */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hidden lg:block"
      >
        <Table>
          <TableHeader>
            <TableRow className="border-b border-gray-100 bg-gray-50/50">
              <TableHead className="font-semibold text-gray-900 py-4">Student</TableHead>
              <TableHead className="font-semibold text-gray-900">Admission No</TableHead>
              <TableHead className="font-semibold text-gray-900">Class & Section</TableHead>  
              <TableHead className="font-semibold text-gray-900">Academic Year</TableHead>
              <TableHead className="font-semibold text-gray-900">Parent Contact</TableHead>
              <TableHead className="font-semibold text-gray-900">Status</TableHead>
              <TableHead className="font-semibold text-gray-900">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedStudents.map((student) => (
              <TableRow 
                key={student.id} 
                className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors"
              >
                <TableCell className="py-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="w-10 h-10 border-2 border-white shadow-sm">
                      <AvatarImage src={student.profileImage} />
                      <AvatarFallback className="bg-primary/10 text-primary font-medium">
                        {student.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-semibold text-gray-900">{student.name}</div>
                      <div className="text-sm text-gray-500">{student.gender}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded-md">
                    {student.admissionNo}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">
                      {student.class}
                    </Badge>
                    <Badge variant="outline" className="bg-purple-50 border-purple-200 text-purple-700">
                      {student.section}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell className="font-medium text-gray-900">{student.academicYear}</TableCell>
                <TableCell>
                  <div>
                    <div className="font-medium text-gray-900">{student.father}</div>
                    <div className="text-sm text-gray-500 flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {student.phone}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge className={`${getStatusBadge(student.status)} border font-medium`}>
                    {student.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                      <DropdownMenuItem onClick={() => setSelectedStudent(student)} className="flex items-center gap-2">
                        <Eye className="w-4 h-4" />
                        View Details
                      </DropdownMenuItem>
                      <DropdownMenuItem className="flex items-center gap-2">
                        <Edit className="w-4 h-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem 
                        onClick={() => handleDelete(student.id)}
                        className="text-red-600 flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {/* Pagination */}
        <div className="flex items-center justify-between p-6 border-t border-gray-100 bg-gray-50/30">
          <div className="text-sm text-gray-600">
            Showing <span className="font-medium">{((currentPage - 1) * itemsPerPage) + 1}</span> to{" "}
            <span className="font-medium">{Math.min(currentPage * itemsPerPage, filteredStudents.length)}</span> of{" "}
            <span className="font-medium">{filteredStudents.length}</span> students
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="border-gray-200"
            >
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const page = i + 1;
                return (
                  <Button
                    key={page}
                    variant={currentPage === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(page)}
                    className={currentPage === page ? "bg-primary" : "border-gray-200"}
                  >
                    {page}
                  </Button>
                );
              })}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="border-gray-200"
            >
              Next
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {paginatedStudents.map((student, index) => (
          <motion.div
            key={student.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Card className="border-gray-200 hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <Avatar className="w-12 h-12 border-2 border-white shadow-sm">
                      <AvatarImage src={student.profileImage} />
                      <AvatarFallback className="bg-primary/10 text-primary font-medium">
                        {student.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{student.name}</h3>
                      <p className="text-sm text-gray-500">{student.admissionNo} • {student.class}-{student.section}</p>
                      <Badge className={`${getStatusBadge(student.status)} border text-xs mt-1`}>
                        {student.status}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleCardExpansion(student.id)}
                    className="hover:bg-gray-100"
                  >
                    {expandedCards.has(student.id) ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </Button>
                </div>

                <AnimatePresence>
                  {expandedCards.has(student.id) && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 pt-4 border-t border-gray-100"
                    >
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500 font-medium">Academic Year</p>
                          <p className="font-semibold text-gray-900">{student.academicYear}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Parent</p>
                          <p className="font-semibold text-gray-900">{student.father}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Phone</p>
                          <p className="font-mono text-sm">{student.phone}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 font-medium">Attendance</p>
                          <div className="flex items-center gap-2">
                            <Progress value={student.attendance} className="flex-1 h-2" />
                            <span className="text-sm font-medium">{student.attendance}%</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 mt-4">
                        <Button 
                          size="sm" 
                          onClick={() => setSelectedStudent(student)}
                          className="flex-1 bg-primary hover:bg-primary/90"
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1 border-gray-200">
                          <Edit className="w-4 h-4 mr-2" />
                          Edit
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleDelete(student.id)}
                          className="text-red-600 hover:text-red-700 hover:border-red-200"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          </motion.div>
        ))}

        {/* Mobile Pagination */}
        <div className="flex items-center justify-between p-4">
          <div className="text-sm text-gray-600">
            Page <span className="font-medium">{currentPage}</span> of{" "}
            <span className="font-medium">{totalPages}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="border-gray-200"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className="border-gray-200"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Student Profile Dialog */}
      <Dialog open={!!selectedStudent} onOpenChange={() => setSelectedStudent(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-4">
              <Avatar className="w-16 h-16 border-4 border-primary/20 shadow-lg">
                <AvatarImage src={selectedStudent?.profileImage} />
                <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                  {selectedStudent?.name.split(' ').map((n: string) => n[0]).join('')}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-semibold text-gray-900">{selectedStudent?.name}</h2>
                <p className="text-sm text-gray-500 font-mono">{selectedStudent?.admissionNo}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge className={`${getStatusBadge(selectedStudent?.status)} border`}>
                    {selectedStudent?.status}
                  </Badge>
                  <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">
                    {selectedStudent?.class}-{selectedStudent?.section}
                  </Badge>
                </div>
              </div>
            </DialogTitle>
            <DialogDescription>
              Complete student profile and academic information
            </DialogDescription>
          </DialogHeader>

          {selectedStudent && (
            <div className="space-y-6">
              {/* Attendance Progress */}
              <Card className="bg-gradient-to-r from-emerald-50 to-blue-50 border-emerald-200">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-emerald-700 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5" />
                      Attendance Progress
                    </h3>
                    <span className="text-2xl font-semibold text-emerald-700">{selectedStudent.attendance}%</span>
                  </div>
                  <Progress value={selectedStudent.attendance} className="h-3" />
                </CardContent>
              </Card>

              {/* Profile Info */}
              <Card className="border-gray-200">
                <CardHeader className="bg-gray-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <User className="w-5 h-5" />
                    Profile Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Full Name</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.name}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Admission Number</p>
                    <p className="font-mono bg-gray-100 px-2 py-1 rounded-md inline-block mt-1">{selectedStudent.admissionNo}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Date of Birth</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.dateOfBirth}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Gender</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.gender}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Blood Group</p>
                    <Badge variant="outline" className="bg-red-50 border-red-200 text-red-700 mt-1">
                      {selectedStudent.bloodGroup}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Status</p>
                    <Badge className={`${getStatusBadge(selectedStudent.status)} border mt-1`}>
                      {selectedStudent.status}
                    </Badge>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-sm font-medium text-gray-500">Address</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.address}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Parent/Guardian Info */}
              <Card className="border-gray-200">
                <CardHeader className="bg-gray-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <Phone className="w-5 h-5" />
                    Parent/Guardian Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Father's Name</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.father}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Mother's Name</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.mother}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Email</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Mail className="w-4 h-4 text-gray-400" />
                      <p className="font-semibold text-gray-900">{selectedStudent.parentEmail}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Phone</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <p className="font-mono text-gray-900">{selectedStudent.phone}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Academic Info */}
              <Card className="border-gray-200">
                <CardHeader className="bg-gray-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <GraduationCap className="w-5 h-5" />
                    Academic Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Class</p>
                    <Badge className="bg-blue-50 border-blue-200 text-blue-700 mt-1">
                      {selectedStudent.class}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Section</p>
                    <Badge className="bg-purple-50 border-purple-200 text-purple-700 mt-1">
                      {selectedStudent.section}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Academic Year</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedStudent.academicYear}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Attendance</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Progress value={selectedStudent.attendance} className="flex-1 h-2" />
                      <span className="font-semibold text-emerald-600">{selectedStudent.attendance}%</span>
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-sm font-medium text-gray-500">Subjects</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {selectedStudent.subjects.map((subject: string, index: number) => (
                        <Badge key={subject} variant="outline" className="text-xs bg-gray-50 border-gray-200">
                          {subject}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Fee Summary */}
              <Card className="border-gray-200">
                <CardHeader className="bg-gray-50 border-b border-gray-200">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <DollarSign className="w-5 h-5" />
                    Fee Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6">
                  <div className="text-center">
                    <p className="text-sm font-medium text-gray-500">Total Fees</p>
                    <p className="text-2xl font-semibold text-gray-900 mt-2">${selectedStudent.fees.total.toLocaleString()}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-gray-500">Paid</p>
                    <p className="text-2xl font-semibold text-emerald-600 mt-2">${selectedStudent.fees.paid.toLocaleString()}</p>
                    <Progress value={(selectedStudent.fees.paid / selectedStudent.fees.total) * 100} className="mt-2 h-2" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-gray-500">Pending</p>
                    <p className="text-2xl font-semibold text-amber-600 mt-2">${selectedStudent.fees.pending.toLocaleString()}</p>
                    {selectedStudent.fees.pending > 0 && (
                      <p className="text-xs text-amber-600 mt-1">Payment Due</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <Dialog open={showBulkUpload} onOpenChange={setShowBulkUpload}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Upload className="w-5 h-5 text-primary" />
              </div>
              Bulk Upload Students
            </DialogTitle>
            <DialogDescription>
              Upload multiple student records using CSV or Excel file
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {uploadStep === 1 && (
              <>
                <div 
                  className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-primary transition-colors cursor-pointer bg-gray-50/50"
                  onClick={handleBulkUpload}
                >
                  <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-700 font-medium mb-2">Click to upload or drag and drop</p>
                  <p className="text-sm text-gray-500">CSV, Excel files supported • Max 10MB</p>
                </div>
                
                <Button 
                  variant="outline" 
                  className="w-full border-gray-200 hover:border-primary hover:text-primary"
                  onClick={() => toast.info("Sample file downloaded!")}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Sample File
                </Button>
              </>
            )}

            {uploadStep === 2 && (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                  <Upload className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Processing File</h3>
                  <p className="text-sm text-gray-500 mt-1">Validating and importing student data...</p>
                </div>
                <div className="space-y-2">
                  <Progress value={uploadProgress} className="h-2" />
                  <p className="text-sm text-gray-600">{uploadProgress}% Complete</p>
                </div>
              </div>
            )}

            {uploadStep === 3 && (
              <div className="text-center space-y-4">
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                  <UserPlus className="w-8 h-8 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Upload Complete!</h3>
                  <p className="text-sm text-gray-500 mt-1">Students have been successfully imported.</p>
                </div>
              </div>
            )}
          </div>
          
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
        </DialogContent>
      </Dialog>

      {/* Add/Edit Student Form */}
      <StudentForm
        open={showAddStudent}
        onOpenChange={setShowAddStudent}
        mode="add"
      />
    </div>
  );
}