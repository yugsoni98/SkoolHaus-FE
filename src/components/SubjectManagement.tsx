import React, { useState } from "react";
import { motion } from "motion/react";
import { 
  MoreHorizontal,
  Edit,
  Trash2,
  Users,
  Eye,
  BookOpen,
  GraduationCap
} from "lucide-react";
import { Plus } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Card, CardContent } from "./ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Switch } from "./ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Checkbox } from "./ui/checkbox";
// Types and helpers for Subject card
interface Subject {
  id: string;
  subjectName: string;
  subjectCode?: string;
  subjectType: 'Mandatory Theory' | 'Mandatory Practical' | 'Optional Theory' | 'Optional Practical';
  course: string;
  sections: string[];
  academicYear: string;
  status: 'Active' | 'Inactive';
  teachers?: Array<{ id: string; name: string; avatar?: string }>;
  enrolledCount?: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

interface SubjectCardProps {
  subject: Subject;
  onExpand: (subject: Subject) => void;
  onEdit: (subject: Subject) => void;
  onDelete: (subjectId: string) => void;
  onViewRoster: (subject: Subject) => void;
}

const getSubjectTypeColor = (type: string) => {
  switch (type) {
    case 'Mandatory Theory':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Mandatory Practical':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'Optional Theory':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'Optional Practical':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const getSubjectTypeIcon = (type: string) => {
  if (type.includes('Theory')) {
    return <BookOpen className="w-3 h-3" />;
  }
  return <GraduationCap className="w-3 h-3" />;
};

export function SubjectCard({ subject, onExpand, onEdit, onDelete, onViewRoster }: SubjectCardProps) {
  const [isHovered, setIsHovered] = useState(false);

  if (!subject) return null;

  const subjectType = subject?.subjectType ?? '';
  const subjectName = subject?.subjectName ?? 'Untitled';
  const subjectCode = subject?.subjectCode;
  const course = subject?.course ?? '';
  const sectionsArr = subject?.sections ?? [];
  const status = subject?.status ?? 'Active';
  const enrolled = subject?.enrolledCount || 0;

  const handleCardClick = (e: React.MouseEvent) => {
    // Don't trigger expand if clicking on action buttons
    if ((e.target as HTMLElement).closest('.action-button')) {
      return;
    }
  onExpand(subject);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ 
        scale: 1.02,
        y: -6,
        boxShadow: "0 20px 40px rgba(0, 0, 0, 0.1)"
      }}
      transition={{ duration: 0.2 }}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
    >
      <Card 
        className="cursor-pointer border-gray-200 hover:border-primary/30 transition-all duration-200 bg-white relative overflow-hidden"
        onClick={handleCardClick}
      >
        {/* Top accent stripe based on subject type */}
        <div className={`absolute top-0 left-0 right-0 h-1 ${
          subjectType.includes('Theory') ? 'bg-blue-500' : 'bg-green-500'
        }`} />
        
        <CardContent className="p-6">
          <div className="space-y-4">
            {/* Header with title and actions */}
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 text-lg leading-tight mb-1">
                  {subjectName}
                </h3>
                {subjectCode && (
                  <p className="text-sm text-gray-500 font-mono">
                    Code: {subjectCode}
                  </p>
                )}
              </div>

              {/* Quick actions - visible on hover */}
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: isHovered ? 1 : 0, x: isHovered ? 0 : 10 }}
                className="flex items-center gap-1 action-button"
              >
                <DropdownMenu>
                  <DropdownMenuTrigger asChild className="action-button">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 hover:bg-gray-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem onClick={() => onExpand(subject)}>
                      <Eye className="w-4 h-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onEdit(subject)}>
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onViewRoster(subject)}>
                      <Users className="w-4 h-4 mr-2" />
                      View Roster
                    </DropdownMenuItem>
                    <DropdownMenuItem 
                      onClick={() => onDelete(subject.id)}
                      className="text-red-600"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </motion.div>
            </div>

            {/* Subject type badge */}
            <div className="flex items-center gap-2">
              <Badge className={`${getSubjectTypeColor(subjectType)} border font-medium text-xs px-2 py-1 flex items-center gap-1`}>
                {getSubjectTypeIcon(subjectType)}
                {subjectType}
              </Badge>
              {subjectType.includes('Mandatory') && (
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              )}
            </div>

            {/* Course chip */}
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-gray-500" />
              <Badge variant="outline" className="text-sm px-3 py-1">
                {course}
              </Badge>
            </div>

            {/* Sections (if any) */}
      {sectionsArr.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-gray-500">Sections:</span>
        {sectionsArr.slice(0, 2).map((section, idx) => (
                  <Badge key={idx} variant="outline" className="text-xs px-2 py-1">
                    {section}
                  </Badge>
                ))}
        {sectionsArr.length > 2 && (
                  <Badge variant="outline" className="text-xs px-2 py-1">
          +{sectionsArr.length - 2} more
                  </Badge>
                )}
              </div>
            )}

            {/* Bottom stats */}
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <Badge 
                variant={status === 'Active' ? 'default' : 'secondary'}
                className="text-xs"
              >
                {status}
              </Badge>
              <div className="flex items-center gap-1">
                <Users className="w-4 h-4 text-gray-500" />
                <span className="text-sm text-gray-600">
                  {enrolled} students
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Minimal Subject Management page to render something visible and avoid null default export
export default function SubjectManagement({ sub_modules }: { sub_modules?: any[] }) {
  // Temporary dummy data to visualize cards
  const dummySubjects: Subject[] = [
    {
      id: "subj-101",
      subjectName: "Mathematics I",
      subjectCode: "MATH101",
      subjectType: "Mandatory Theory",
      course: "B.Tech CSE - 1st Year",
      sections: ["A", "B", "C"],
      academicYear: "2024-2025",
      status: "Active",
      teachers: [
        { id: "t1", name: "Dr. Rao" },
      ],
      enrolledCount: 180,
      createdBy: "Admin",
      updatedBy: "Admin",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "subj-202",
      subjectName: "Physics Lab",
      subjectCode: "PHYL102",
      subjectType: "Mandatory Practical",
      course: "B.Sc Physics - 1st Year",
      sections: ["A"],
      academicYear: "2024-2025",
      status: "Active",
      teachers: [
        { id: "t2", name: "Prof. Mehta" },
      ],
      enrolledCount: 36,
      createdBy: "Admin",
      updatedBy: "Admin",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: "subj-303",
      subjectName: "Creative Writing",
      subjectCode: "ENG203",
      subjectType: "Optional Theory",
      course: "BA English - 2nd Year",
      sections: ["B", "D"],
      academicYear: "2024-2025",
      status: "Inactive",
      teachers: [
        { id: "t3", name: "Ms. Kapoor" },
      ],
      enrolledCount: 42,
      createdBy: "Admin",
      updatedBy: "Admin",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const [subjects, setSubjects] = useState<Subject[]>(dummySubjects);

  // Dialog state
  const [selected, setSelected] = useState<Subject | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  // Local draft for editing
  const [editDraft, setEditDraft] = useState<Partial<Subject>>({});

  const handleExpand = (s: Subject) => {
    setSelected(s);
    setViewOpen(true);
  };
  const handleEdit = (s: Subject) => {
    setSelected(s);
    setEditDraft({
      subjectName: s.subjectName,
      subjectCode: s.subjectCode,
      subjectType: s.subjectType,
      status: s.status,
    });
    setEditOpen(true);
  };
  const handleDelete = (id: string) => {
    setDeleteId(id);
  };
  const handleRoster = (s: Subject) => {
    setSelected(s);
    setRosterOpen(true);
  };

  const saveEdit = () => {
    if (!selected) return;
    setSubjects((prev) =>
      prev.map((it) =>
        it.id === selected.id
          ? {
              ...it,
              subjectName: editDraft.subjectName ?? it.subjectName,
              subjectCode: editDraft.subjectCode ?? it.subjectCode,
              subjectType: (editDraft.subjectType as Subject["subjectType"]) ?? it.subjectType,
              status: (editDraft.status as Subject["status"]) ?? it.status,
            }
          : it
      )
    );
    setEditOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteId) return;
    setSubjects((prev) => prev.filter((s) => s.id !== deleteId));
    setDeleteId(null);
  };

  // Add Subject state and handler
  const [addDraft, setAddDraft] = useState<Partial<Subject>>({ status: 'Active', sections: [], course: '' });
  const [courseOptions, setCourseOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[]>([]);
  type SectionItem = { id: number; name: string; course_id: number; course_name: string };
  const [sectionOptions, setSectionOptions] = useState<SectionItem[]>([]);
  // Track selected sections per-course using composite keys
  const [selectedSectionKeys, setSelectedSectionKeys] = useState<string[]>([]);

  // Load courses from API
  React.useEffect(() => {
    const token = localStorage.getItem('token') || localStorage.getItem('authToken') || '';
    fetch('http://127.0.0.1:8003/course/course_dd', {
      headers: {
        'accept': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => res.json())
      .then((data) => {
        const courses = Array.isArray(data?.courses) ? data.courses : [];
        setCourseOptions(courses);
      })
      .catch(() => {
        // silent fail; keep empty options
      });
  }, []);

  // Load sections when selected courses change
  React.useEffect(() => {
    // Reset sections when no courses are selected
    if (selectedCourseIds.length === 0) {
      setSectionOptions([]);
      setSelectedSectionKeys([]);
      setAddDraft((d) => ({ ...d, sections: [] }));
      return;
    }
    const token = localStorage.getItem('token') || localStorage.getItem('authToken') || '';
    fetch('http://127.0.0.1:8003/course/section_dd', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ course_ids: selectedCourseIds }),
    })
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data?.all_sections) ? data.all_sections : [];
        setSectionOptions(
          list.map((s: any) => ({
            id: Number(s.id),
            name: String(s.name),
            course_id: Number(s.course_id),
            course_name: String(s.course_name),
          }))
        );
        // If non-optional, auto-select all
        const isOptional = (addDraft.subjectType === 'Optional Theory') || (addDraft.subjectType === 'Optional Practical');
        if (!isOptional) {
          // Auto-select all per course
          setSelectedSectionKeys(list.map((s: any) => `${s.course_id}:${String(s.name)}`));
          setAddDraft((d) => ({ ...d, sections: list.map((s: any) => String(s.name)) }));
        } else {
          // Clear selection when switching courses for optional to avoid stale items not in current options
          setSelectedSectionKeys((prev) => prev.filter((key) => {
            const [cid, name] = key.split(':');
            return list.some((s: any) => String(s.course_id) === cid && String(s.name) === name);
          }));
        }
      })
      .catch(() => {
        setSectionOptions([]);
      });
  }, [selectedCourseIds]);

  // Reset sections when type changes (hide for mandatory)
  React.useEffect(() => {
    const isOptional = (addDraft.subjectType === 'Optional Theory') || (addDraft.subjectType === 'Optional Practical');
    if (!isOptional) {
      // Mandatory: clear any manual selections; they will auto-select on create
      setSelectedSectionKeys([]);
      setAddDraft((d) => ({ ...d, sections: [] }));
    }
  }, [addDraft.subjectType]);
  const handleAdd = async () => {
    const name = (addDraft.subjectName || '').trim();
  const type = addDraft.subjectType as Subject['subjectType'];
  if (!name || !type || selectedCourseIds.length === 0) return;
  // Sections: if optional -> use selected, else select all
    const isOptional = type === 'Optional Theory' || type === 'Optional Practical';
    // Map type to numeric code: 0 MT, 1 MP, 2 OT, 3 OP
    const typeCode = (
      type === 'Mandatory Theory' ? 0 :
      type === 'Mandatory Practical' ? 1 :
      type === 'Optional Theory' ? 2 : 3
    );

    // Build per-course sections using IDs
    const coursesPayload = selectedCourseIds.map((cid) => {
      const sectionsForCourse = sectionOptions.filter((s) => s.course_id === cid);
      const selectedIds = isOptional
        ? selectedSectionKeys
            .filter((k) => Number(k.split(':')[0]) === cid)
            .map((k) => {
              const name = k.split(':')[1];
              const match = sectionsForCourse.find((s) => s.name === name);
              return match ? match.id : null;
            })
            .filter((id): id is number => id !== null)
        : sectionsForCourse.map((s) => s.id);
      // API expects sections as objects, not primitive IDs
      const sectionsObjects = selectedIds.map((sid) => ({ section_id: sid }));
      return { course_id: cid, sections: sectionsObjects };
    });

  const base = ((import.meta as any)?.env?.VITE_API_BASE_URL) || 'http://localhost:8003';
    const payload = {
      name,
      code: addDraft.subjectCode || '',
      subject_type: typeCode,
      course: coursesPayload,
    };

    try {
    // Include auth token like other APIs
    const token = localStorage.getItem('token') || localStorage.getItem('authToken') || '';
      const res = await fetch(`${base}/subject/add_subjects/`, {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      // Optimistically add to UI
      if (res.ok) {
        const courseNames = courseOptions
          .filter(c => selectedCourseIds.includes(c.id))
          .map(c => c.name)
          .join(', ');
        const finalSectionsNames = isOptional
          ? selectedSectionKeys.map((k) => k.split(':')[1])
          : sectionOptions.map((s) => s.name);
        const newItem: Subject = {
          id: `subj-${Math.floor(Math.random() * 10000)}`,
          subjectName: name,
          subjectCode: addDraft.subjectCode || undefined,
          subjectType: type,
          course: courseNames,
          sections: finalSectionsNames,
          academicYear: '2024-2025',
          status: 'Active',
          teachers: [],
          enrolledCount: 0,
          createdBy: 'Admin',
          updatedBy: 'Admin',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setSubjects((prev) => [newItem, ...prev]);
      }
    } finally {
      setAddOpen(false);
      setAddDraft({ status: 'Active', sections: [], course: '' });
      setSelectedCourseIds([]);
      setSelectedSectionKeys([]);
      setSectionOptions([]);
    }
  };

  return (
    <div className="p-4 lg:p-8 space-y-6 pb-24">
      <div className="flex flex-col gap-2">
        <h1 className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-2xl bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center">
            <BookOpen className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
          </div>
          Subject Management
        </h1>
  <p className="text-gray-600">Manage subjects, their types, and assignments</p>
      </div>

      {subjects.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No subjects found</h3>
          <p className="text-gray-500">Once you add subjects, they will appear here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {subjects.map((s) => (
            <div key={s.id}>
              <SubjectCard
                subject={s}
                onExpand={handleExpand}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onViewRoster={handleRoster}
              />
            </div>
          ))}

          {/* Floating Add (+) Button */}
          <Button
            onClick={() => setAddOpen(true)}
            className="fixed bottom-6 right-6 rounded-full w-12 h-12 shadow-lg bg-primary text-white hover:bg-primary/90"
            aria-label="Add Subject"
          >
            <Plus className="w-5 h-5" />
          </Button>

          {/* Add Subject Dialog */}
          <Dialog open={addOpen} onOpenChange={(o) => setAddOpen(o)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Subject</DialogTitle>
                <DialogDescription>Create a new subject</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-2">
                  <Label htmlFor="aname">Subject Name</Label>
                  <Input
                    id="aname"
                    value={addDraft.subjectName ?? ''}
                    onChange={(e) => setAddDraft((d) => ({ ...d, subjectName: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <Label htmlFor="acode">Subject Code</Label>
                  <Input
                    id="acode"
                    value={addDraft.subjectCode ?? ''}
                    onChange={(e) => setAddDraft((d) => ({ ...d, subjectCode: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <Label>Subject Type</Label>
                  <Select
                    value={(addDraft.subjectType as string) ?? ''}
                    onValueChange={(val) => setAddDraft((d) => ({ ...d, subjectType: val as Subject['subjectType'] }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Mandatory Theory">Mandatory Theory</SelectItem>
                      <SelectItem value="Mandatory Practical">Mandatory Practical</SelectItem>
                      <SelectItem value="Optional Theory">Optional Theory</SelectItem>
                      <SelectItem value="Optional Practical">Optional Practical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {/* Show dependent dropdowns only after type is chosen */}
                {(!!addDraft.subjectType) && (
                  <>
                    {/* Course multi-select dropdown */}
                    <div className="grid grid-cols-1 gap-2">
                      <Label>Courses</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="justify-between">
                            {selectedCourseIds.length > 0
                              ? `${selectedCourseIds.length} selected`
                              : 'Select courses'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-64 p-2">
                          <div className="space-y-2 max-h-56 overflow-auto">
                            {courseOptions.length === 0 ? (
                              <div className="text-sm text-gray-500">No courses</div>
                            ) : (
                              courseOptions.map((c) => (
                                <label key={c.id} className="flex items-center gap-2">
                                  <Checkbox
                                    checked={selectedCourseIds.includes(c.id)}
                                    onCheckedChange={(val) => {
                                      setSelectedCourseIds((prev) => {
                                        if (val) return [...prev, c.id];
                                        return prev.filter((id) => id !== c.id);
                                      });
                                    }}
                                  />
                                  <span className="text-sm">{c.name}</span>
                                </label>
                              ))
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                      {selectedCourseIds.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {courseOptions
                            .filter((c) => selectedCourseIds.includes(c.id))
                            .map((c) => (
                              <Badge key={c.id} variant="outline" className="text-xs px-2 py-1">
                                {c.name}
                              </Badge>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Section multi-select; only after course selection and for Optional types */}
                    {((addDraft.subjectType === 'Optional Theory') || (addDraft.subjectType === 'Optional Practical')) && selectedCourseIds.length > 0 && (
                      <div className="grid grid-cols-1 gap-2">
                        <Label>Sections</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className="justify-between"
                            >
                              {selectedSectionKeys.length > 0
                                ? `${selectedSectionKeys.length} selected`
                                : 'Select sections'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-72 p-2">
                            <div className="space-y-3 max-h-64 overflow-auto">
                              {(() => {
                                // Group sections by course_name
                                const groups = sectionOptions.reduce<Record<string, SectionItem[]>>((acc, item) => {
                                  acc[item.course_name] = acc[item.course_name] || [];
                                  acc[item.course_name].push(item);
                                  return acc;
                                }, {});
                                const courseNames = Object.keys(groups);
                                if (courseNames.length === 0) {
                                  return <div className="text-sm text-gray-500">No sections</div>;
                                }
                                return courseNames.map((cn) => (
                                  <div key={cn}>
                                    <div className="text-xs font-medium text-gray-700 mb-2">{cn}</div>
                                    <div className="space-y-2">
                                      {groups[cn].map((sec) => (
                                        <label key={`${sec.course_id}-${sec.id}`} className="flex items-center gap-2">
                                          <Checkbox
                                            checked={selectedSectionKeys.includes(`${sec.course_id}:${sec.name}`)}
                                            onCheckedChange={(val) => {
                                              const key = `${sec.course_id}:${sec.name}`;
                                              setSelectedSectionKeys((prev) => {
                                                if (val) return [...prev, key];
                                                return prev.filter((k) => k !== key);
                                              });
                                            }}
                                          />
                                          <span className="text-sm">{sec.name}</span>
                                        </label>
                                      ))}
                                    </div>
                                  </div>
                                ));
                              })()}
                            </div>
                          </PopoverContent>
                        </Popover>
                        {selectedSectionKeys.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {selectedSectionKeys.map((k) => {
                              const [cid, name] = k.split(':');
                              const courseName = sectionOptions.find((s) => String(s.course_id) === cid && s.name === name)?.course_name || `Course ${cid}`;
                              return (
                                <Badge key={k} variant="outline" className="text-xs px-2 py-1">
                                  {courseName}: {name}
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                        <p className="text-xs text-gray-500">
                          Sections are selectable only for Optional subjects; Mandatory subjects auto-select all sections.
                        </p>
                      </div>
                    )}
                  </>
                )}

                
                {/* Active toggle removed per requirements */}
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button onClick={handleAdd}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* View Details Dialog */}
      <Dialog open={viewOpen} onOpenChange={(o) => setViewOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.subjectName}</DialogTitle>
            <DialogDescription>
              {selected?.subjectCode ? `Code: ${selected.subjectCode}` : "Subject details"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge className={`${getSubjectTypeColor(selected?.subjectType || "")} border font-medium text-xs px-2 py-1 flex items-center gap-1`}>
                {selected ? getSubjectTypeIcon(selected.subjectType) : null}
                {selected?.subjectType}
              </Badge>
              <Badge variant={selected?.status === 'Active' ? 'default' : 'secondary'} className="text-xs">
                {selected?.status}
              </Badge>
            </div>
            <div className="text-sm text-gray-700">Course: {selected?.course}</div>
            {selected?.sections?.length ? (
              <div className="text-sm text-gray-700">Sections: {selected.sections.join(', ')}</div>
            ) : null}
            <div className="text-sm text-gray-500">Academic Year: {selected?.academicYear}</div>
            <div className="text-sm text-gray-500">Enrolled: {selected?.enrolledCount ?? 0}</div>
          </div>
          <DialogFooter>
            <Button onClick={() => setViewOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={(o) => setEditOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Subject</DialogTitle>
            <DialogDescription>Update basic subject details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2">
              <Label htmlFor="sname">Subject Name</Label>
              <Input
                id="sname"
                value={editDraft.subjectName ?? ''}
                onChange={(e) => setEditDraft((d) => ({ ...d, subjectName: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-2">
              <Label htmlFor="scode">Subject Code</Label>
              <Input
                id="scode"
                value={editDraft.subjectCode ?? ''}
                onChange={(e) => setEditDraft((d) => ({ ...d, subjectCode: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 gap-2">
              <Label>Subject Type</Label>
              <Select
                value={(editDraft.subjectType as string) ?? ''}
                onValueChange={(val) => setEditDraft((d) => ({ ...d, subjectType: val as Subject['subjectType'] }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Mandatory Theory">Mandatory Theory</SelectItem>
                  <SelectItem value="Mandatory Practical">Mandatory Practical</SelectItem>
                  <SelectItem value="Optional Theory">Optional Theory</SelectItem>
                  <SelectItem value="Optional Practical">Optional Practical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between">
              <Label className="mr-2">Active</Label>
              <Switch
                checked={(editDraft.status ?? selected?.status) === 'Active'}
                onCheckedChange={(val) => setEditDraft((d) => ({ ...d, status: val ? 'Active' : 'Inactive' }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Roster Dialog (simple) */}
      <Dialog open={rosterOpen} onOpenChange={(o) => setRosterOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Roster: {selected?.subjectName}</DialogTitle>
            <DialogDescription>Quick overview</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm text-gray-700">
            <div>Enrolled: {selected?.enrolledCount ?? 0}</div>
            <div>Sections: {selected?.sections?.join(', ') || '—'}</div>
            <div>Teachers: {selected?.teachers?.map(t => t.name).join(', ') || '—'}</div>
          </div>
          <DialogFooter>
            <Button onClick={() => setRosterOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteId} onOpenChange={(o) => { if (!o) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete subject?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. The subject will be removed from the list.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteId(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}