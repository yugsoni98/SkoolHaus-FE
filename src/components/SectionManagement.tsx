import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Grid3x3, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Save,
  X,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Users,
  BookOpenCheck
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Checkbox } from "./ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { toast } from "sonner";
import { apiFetch } from "../utils/api";
import Pagination from "./Pagination";
import FilterDrawer, { FilterButton, FilterOption, FilterValues } from "./FilterDrawer";

interface ClassData {
  id: string;
  name: string;
  code: string;
  status: 'Active' | 'Inactive';
}

interface SectionData {
  id: string;
  name: string;
  classId: string; // primary course/class ID used in current UI
  className: string;
  courseIds?: string[]; // multi-select courses to support new API
  status: 'Active' | 'Inactive';
  studentCount: number;
  capacity: number;
  teacherId?: string;
  teacherName?: string;
  createdAt: string;
  updatedAt: string;
}

// All data is loaded from the server; no local mocks

const filterOptions: FilterOption[] = [
  {
    key: 'name',
    label: 'Section Name',
    type: 'text',
    placeholder: 'Search by section name...'
  },
  {
    key: 'className',
    label: 'Class Name',
    type: 'text',
    placeholder: 'Search by class name...'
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
    key: 'teacherName',
    label: 'Teacher Name',
    type: 'text',
    placeholder: 'Search by teacher name...'
  }
];

interface SectionManagementProps { sub_modules?: any[] }

export default function SectionManagement({ sub_modules }: SectionManagementProps) {
  const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [sections, setSections] = useState<SectionData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPagesApi, setTotalPagesApi] = useState<number | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionData | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<'grouped' | 'list'>('grouped');

  // Debug: log sub_modules prop
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log('SectionManagement sub_modules:', sub_modules);
  }, [sub_modules]);

  // Permissions: 22 Add Section, 23 View Section, 24 Edit Section, 25 Delete Section
  const canAdd = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 22 || m.name === 'Add Section');
  const canView = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 23 || m.name === 'View Section');
  const canEdit = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 24 || m.name === 'Edit Section');
  const canDelete = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 25 || m.name === 'Delete Section');

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 500);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Load sections depending on view: grouped (all, limit -1) vs list (paginated)
  useEffect(() => {
    if (!canView) {
      setLoading(false);
      setSections([]);
      setTotalItems(0);
      return;
    }
    void loadSections({ grouped: viewMode === 'grouped' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, currentPage, itemsPerPage, debouncedSearch, canView]);

  const statusToLabel = (s: number | string | undefined): 'Active' | 'Inactive' => {
    if (typeof s === 'number') return s === 1 ? 'Active' : 'Inactive';
    return s === 'Active' ? 'Active' : 'Inactive';
  };

  async function loadSections(opts?: { grouped?: boolean }) {
    try {
      setLoading(true);
      const grouped = Boolean(opts?.grouped);
      const body: any = {
        page: grouped ? 1 : currentPage,
        limit: grouped ? -1 : itemsPerPage,
        subtag: grouped ? null : (debouncedSearch ? debouncedSearch : null),
      };
      const res = await apiFetch(`${BASE_URL}/course/get_section`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.detail || 'Failed to load sections');
      const items: any[] = Array.isArray(data?.sections)
        ? data.sections
        : Array.isArray(data?.data)
          ? data.data
          : [];
      const mapped: SectionData[] = items.map((it: any) => ({
        id: String(it.id ?? it._id ?? crypto.randomUUID()),
        name: String(it.name ?? 'Untitled'),
        classId: String(it.course_id ?? ''),
        className: String(it.course_name ?? ''),
        status: statusToLabel(it.status),
        studentCount: Number(it.student_count ?? 0),
        capacity: Number(it.capacity ?? 0),
        createdAt: String(it.created_at ?? new Date().toISOString()),
        updatedAt: String(it.updated_at ?? new Date().toISOString()),
        courseIds: it.course_id != null ? [String(it.course_id)] : [],
      }));
      setSections(mapped);

      // Derive classes for grouped view
      const uniqueClasses = new Map<string, ClassData>();
      for (const s of mapped) {
        if (!uniqueClasses.has(s.classId)) {
          uniqueClasses.set(s.classId, {
            id: s.classId,
            name: s.className || `Class ${s.classId}`,
            code: '',
            status: 'Active',
          } as any);
        }
      }
      setClasses(Array.from(uniqueClasses.values()));

      if (grouped) {
        // No pagination in grouped view
        setTotalPagesApi(null);
        setTotalItems(items.length);
      } else {
        const pagesRaw: any = (data?.total ?? data?.total_pages ?? data?.totalPages);
        const totalPagesFromApi: number | undefined = typeof pagesRaw === 'number' ? Math.abs(pagesRaw) : undefined;
        if (typeof totalPagesFromApi === 'number' && totalPagesFromApi > 0) {
          setTotalPagesApi(totalPagesFromApi);
          setTotalItems(totalPagesFromApi * itemsPerPage);
        } else {
          setTotalPagesApi(null);
          setTotalItems(items.length);
        }
      }
    } catch (e: any) {
      toast.error(e?.message || 'Failed to load sections');
      setSections([]);
      setClasses([]);
      setTotalPagesApi(null);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }

  // Apply filters and search (client-side refinement on the current page)
  const getFilteredSections = () => {
    return sections.filter(section => {
      // Apply additional filters
      if (filters.name && !section.name.toLowerCase().includes(filters.name.toLowerCase())) {
        return false;
      }
      if (filters.className && !section.className.toLowerCase().includes(filters.className.toLowerCase())) {
        return false;
      }
      if (filters.status && section.status !== filters.status) {
        return false;
      }
      if (filters.teacherName && !section.teacherName?.toLowerCase().includes(filters.teacherName.toLowerCase())) {
        return false;
      }

      return true;
    });
  };

  const filteredSections = getFilteredSections();
  
  // Group sections by class for grouped view
  const groupedSource = viewMode === 'grouped' ? filteredSections : filteredSections;
  const groupedSections = groupedSource.reduce((acc, section) => {
    if (!acc[section.classId]) {
      acc[section.classId] = {
        class: classes.find(c => c.id === section.classId)!,
        sections: []
      };
    }
    acc[section.classId].sections.push(section);
    return acc;
  }, {} as Record<string, { class: ClassData; sections: SectionData[] }>);

  // Pagination for list view (server-driven when available)
  const safeTotalPagesApi = typeof totalPagesApi === 'number' && totalPagesApi > 0 ? totalPagesApi : null;
  const totalPages = safeTotalPagesApi ?? Math.ceil(filteredSections.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedSections = safeTotalPagesApi ? filteredSections : filteredSections.slice(startIndex, startIndex + itemsPerPage);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters, itemsPerPage]);

  const handleAddSection = () => {
  if (!canAdd) { toast.error("You don't have permission to add sections"); return; }
  setEditingSection(null);
  setIsDialogOpen(true);
  };

  const handleEditSection = (section: SectionData, e: React.MouseEvent) => {
    e.stopPropagation();
  if (!canEdit) { toast.error("You don't have permission to edit sections"); return; }
  setEditingSection(section);
  setIsDialogOpen(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
  if (!canDelete) { toast.error("You don't have permission to delete sections"); return; }
  setDeleteConfirmId(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    try {
  const section = sections.find(s => s.id === deleteConfirmId);
      const coursesIds: number[] = (section?.courseIds && section.courseIds.length > 0
        ? section.courseIds
        : section?.classId ? [section.classId] : [])
        .map((x) => Number(x))
        .filter((n) => !Number.isNaN(n));
      const payload = {
        id: Number(deleteConfirmId),
        name: section?.name ?? "",
        capacity: section?.capacity ?? 0,
        status: 0,
        courses: coursesIds,
      };
      const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";
      const res = await apiFetch(`${BASE_URL}/course/add_section`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || data?.detail || 'Delete failed');
  toast.success(data?.message || "Section deleted successfully");
  await loadSections({ grouped: viewMode === 'grouped' });
      setDeleteConfirmId(null);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to delete section');
    }
  };

  const handleSaveSection = async (sectionData: Partial<SectionData>) => {
    try {
      const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";
      const isUpdate = Boolean(editingSection?.id);
      const effectiveCourseIds = isUpdate
        ? (editingSection?.courseIds && editingSection.courseIds.length > 0
            ? editingSection.courseIds
            : editingSection?.classId
              ? [editingSection.classId]
              : [])
        : ((sectionData as any).courseIds || []);
      const coursesIds: number[] = (Array.isArray(effectiveCourseIds) ? effectiveCourseIds : [])
        .map((x: string) => Number(x))
        .filter((n: number) => !Number.isNaN(n));
      const statusValue = sectionData.status === 'Inactive' ? 2 : 1;
      const payload = {
        id: isUpdate ? Number(editingSection!.id) : null,
        name: sectionData.name || "",
        capacity: sectionData.capacity ?? 25,
        status: statusValue,
        courses: coursesIds,
      };
      const res = await apiFetch(`${BASE_URL}/course/add_section`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.detail || 'Save failed');
      if (isUpdate) {
        toast.success(data?.message || "Section updated successfully");
      } else {
        toast.success(data?.message || "Section created successfully");
      }
      await loadSections({ grouped: viewMode === 'grouped' });
      setIsDialogOpen(false);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save section');
    }
  };

  const toggleClassExpansion = (classId: string) => {
    setExpandedClasses(prev => {
      const newSet = new Set(prev);
      if (newSet.has(classId)) {
        newSet.delete(classId);
      } else {
        newSet.add(classId);
      }
      return newSet;
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getActiveFilterCount = () => {
    return Object.values(filters).filter(value => 
      value !== null && value !== undefined && value !== '' && value !== false
    ).length;
  };

  const handleApplyFilters = (newFilters: FilterValues) => {
    setFilters(newFilters);
  };

  const handleResetFilters = () => {
    setFilters({});
  };

  return (
    <div className="p-4 lg:p-8 space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-2xl bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center">
              <Grid3x3 className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
            </div>
            Section Management
          </h1>
          <p className="text-gray-600">
            Manage sections within each class
          </p>
        </div>

        {/* Search, Filter and View Controls */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search sections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          
          <div className="flex gap-2">
            <Button
              variant={viewMode === 'grouped' ? 'default' : 'outline'}
              onClick={() => setViewMode('grouped')}
              className={viewMode === 'grouped' ? 'bg-gradient-to-r from-classhive-orange to-classhive-blue text-white' : ''}
            >
              Grouped
            </Button>
            <Button
              variant={viewMode === 'list' ? 'default' : 'outline'}
              onClick={() => setViewMode('list')}
              className={viewMode === 'list' ? 'bg-gradient-to-r from-classhive-orange to-classhive-blue text-white' : ''}
            >
              List
            </Button>
            <FilterButton 
              onClick={() => setIsFilterOpen(true)}
              activeFilterCount={getActiveFilterCount()}
            />
          </div>
        </div>
      </div>

      {/* Content */}
      {!canView && (
        <div className="bg-yellow-50 text-yellow-800 border border-yellow-200 rounded-xl p-4 mb-4">
          You don't have permission to view sections.
        </div>
      )}
      {canView && loading && (
        <div className="flex items-center justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-classhive-blue"></div>
        </div>
      )}
      {canView && viewMode === 'grouped' ? (
        <GroupedView 
          groupedSections={groupedSections}
          expandedClasses={expandedClasses}
          onToggleClass={toggleClassExpansion}
          onEditSection={handleEditSection}
          onDeleteSection={handleDeleteClick}
          formatDate={formatDate}
          canEdit={canEdit}
          canDelete={canDelete}
        />
      ) : (
        <>
          {canView && (
          <ListView 
            sections={paginatedSections}
            onEditSection={handleEditSection}
            onDeleteSection={handleDeleteClick}
            formatDate={formatDate}
            canEdit={canEdit}
            canDelete={canDelete}
          />
          )}
          
          {/* Pagination */}
      {totalItems > 0 && (
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
        totalItems={totalItems}
              itemsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onItemsPerPageChange={setItemsPerPage}
              className="mt-6"
            />
          )}
        </>
      )}

      {/* Empty State */}
  {canView && !loading && filteredSections.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Grid3x3 className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No sections found</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm || getActiveFilterCount() > 0 
              ? "Try adjusting your search or filter criteria" 
              : "Get started by adding your first section"}
          </p>
          {!searchTerm && getActiveFilterCount() === 0 && canAdd && (
            <Button
              onClick={handleAddSection}
              className="bg-gradient-to-r from-classhive-orange to-classhive-blue text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Section
            </Button>
          )}
        </div>
      )}

      {/* Floating Action Button */}
  {canAdd && (
  <motion.div
        className="fixed bottom-6 right-6 z-50"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
      >
        <Button
          onClick={handleAddSection}
          size="lg"
          className="w-14 h-14 rounded-full bg-gradient-to-r from-classhive-orange to-classhive-blue hover:from-classhive-orange/90 hover:to-classhive-blue/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110"
        >
          <Plus className="w-6 h-6" />
        </Button>
      </motion.div>
  )}

      {/* Filter Drawer */}
      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        filterOptions={filterOptions}
        currentFilters={filters}
        title="Filter Sections"
      />

      {/* Section Form Dialog */}
      <SectionDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        sectionData={editingSection}
        classes={classes}
        onSave={handleSaveSection}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500" />
              Confirm Deletion
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this section? This action cannot be undone and may affect associated students.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteConfirm}
              className="bg-red-500 hover:bg-red-600 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Grouped View Component
interface GroupedViewProps {
  groupedSections: Record<string, { class: ClassData; sections: SectionData[] }>;
  expandedClasses: Set<string>;
  onToggleClass: (classId: string) => void;
  onEditSection: (section: SectionData, e: React.MouseEvent) => void;
  onDeleteSection: (id: string, e: React.MouseEvent) => void;
  formatDate: (date: string) => string;
  canEdit: boolean;
  canDelete: boolean;
}

function GroupedView({ 
  groupedSections, 
  expandedClasses, 
  onToggleClass, 
  onEditSection, 
  onDeleteSection, 
  formatDate,
  canEdit,
  canDelete,
}: GroupedViewProps) {
  return (
    <div className="space-y-4">
      {Object.entries(groupedSections).map(([classId, { class: classData, sections }]) => (
        <motion.div
          key={classId}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card className="overflow-hidden">
            <div 
              className="flex items-center justify-between p-4 bg-gradient-to-r from-classhive-light-blue to-classhive-light-green cursor-pointer hover:from-classhive-light-blue/80 hover:to-classhive-light-green/80 transition-colors"
              onClick={() => onToggleClass(classId)}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center">
                  <BookOpenCheck className="w-5 h-5 text-classhive-blue" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">{classData.name}</h3>
                  <p className="text-sm text-gray-600">{sections.length} sections</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-white text-classhive-blue">
                  {classData.code}
                </Badge>
                <motion.div
                  animate={{ rotate: expandedClasses.has(classId) ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <ChevronDown className="w-5 h-5 text-gray-600" />
                </motion.div>
              </div>
            </div>

            <AnimatePresence>
              {expandedClasses.has(classId) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <div className="p-4 pt-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {sections.map((section) => (
                        <React.Fragment key={section.id}>
                          <SectionCard
                            section={section}
                            onEdit={onEditSection}
                            onDelete={onDeleteSection}
                            formatDate={formatDate}
                            canEdit={/* injected below via closure */ canEdit}
                            canDelete={/* injected below via closure */ canDelete}
                          />
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}

// List View Component
interface ListViewProps {
  sections: SectionData[];
  onEditSection: (section: SectionData, e: React.MouseEvent) => void;
  onDeleteSection: (id: string, e: React.MouseEvent) => void;
  formatDate: (date: string) => string;
  canEdit: boolean;
  canDelete: boolean;
}

function ListView({ sections, onEditSection, onDeleteSection, formatDate, canEdit, canDelete }: ListViewProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
      {sections.map((section) => (
        <React.Fragment key={section.id}>
          <SectionCard
            section={section}
            onEdit={onEditSection}
            onDelete={onDeleteSection}
            formatDate={formatDate}
            showClassName={true}
            canEdit={canEdit}
            canDelete={canDelete}
          />
        </React.Fragment>
      ))}
    </div>
  );
}

// Section Card Component
interface SectionCardProps {
  section: SectionData;
  onEdit: (section: SectionData, e: React.MouseEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  formatDate: (date: string) => string;
  showClassName?: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

function SectionCard({ section, onEdit, onDelete, formatDate, showClassName = false, canEdit, canDelete }: SectionCardProps) {
  const occupancyPercentage = (section.studentCount / section.capacity) * 100;
  const occupancyColor = occupancyPercentage >= 90 ? 'text-red-600' : 
                        occupancyPercentage >= 75 ? 'text-yellow-600' : 'text-green-600';

  return (
    <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden bg-white border border-gray-200 hover:border-gray-300">
      <CardContent className="p-4">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-gray-900 mb-1">
              {section.name}
            </h4>
            {showClassName && (
              <p className="text-sm text-gray-600 mb-2">{section.className}</p>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <Badge 
                variant={section.status === 'Active' ? 'default' : 'secondary'}
                className={`text-xs ${
                  section.status === 'Active' 
                    ? 'bg-green-100 text-green-700 hover:bg-green-100' 
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {section.status}
              </Badge>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex gap-1">
            <button
              onClick={(e) => onEdit(section, e)}
              disabled={!canEdit}
              className={`w-6 h-6 rounded transition-colors flex items-center justify-center ${canEdit ? 'bg-classhive-light-blue text-classhive-blue hover:bg-classhive-blue hover:text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
              title={canEdit ? 'Edit' : 'No permission'}
            >
              <Edit className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => onDelete(section.id, e)}
              disabled={!canDelete}
              className={`w-6 h-6 rounded transition-colors flex items-center justify-center ${canDelete ? 'bg-red-50 text-red-500 hover:bg-red-500 hover:text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
              title={canDelete ? 'Delete' : 'No permission'}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Section Stats */}
        <div className="space-y-2 mb-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Capacity</span>
            <span className={`font-semibold ${occupancyColor}`}>
              {section.studentCount}/{section.capacity}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${
                occupancyPercentage >= 90 ? 'bg-red-500' : 
                occupancyPercentage >= 75 ? 'bg-yellow-500' : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(occupancyPercentage, 100)}%` }}
            />
          </div>
        </div>

        {/* Teacher Info */}
        {section.teacherName && (
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
            <Users className="w-4 h-4" />
            <span>{section.teacherName}</span>
          </div>
        )}

        {/* Timestamps */}
        <div className="text-xs text-gray-500 pt-2 border-t border-gray-200">
          <div className="flex justify-between">
            <span>Created: {formatDate(section.createdAt)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Section Dialog Component
interface SectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sectionData: SectionData | null;
  classes: ClassData[];
  onSave: (data: Partial<SectionData>) => void;
}

function SectionDialog({ open, onOpenChange, sectionData, classes, onSave }: SectionDialogProps) {
  const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";
  const isEdit = Boolean(sectionData?.id);
  const [formData, setFormData] = useState({
    name: "",
    classId: "",
    status: "Active" as const,
    capacity: 25,
    teacherName: "",
    courseIds: [] as string[]
  });
  const [courseOptions, setCourseOptions] = useState<{ id: string; name: string }[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);

  useEffect(() => {
    if (sectionData) {
      setFormData({
        name: sectionData.name,
        classId: sectionData.classId,
        status: sectionData.status,
        capacity: sectionData.capacity,
        teacherName: sectionData.teacherName || "",
        courseIds: sectionData.courseIds || (sectionData.classId ? [sectionData.classId] : [])
      });
    } else {
      setFormData({
        name: "",
        classId: "",
        status: "Active",
        capacity: 25,
        teacherName: "",
        courseIds: []
      });
    }
  }, [sectionData]);

  // Fetch course dropdown on dialog open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const fetchCourses = async () => {
      try {
        setLoadingCourses(true);
        const res = await apiFetch(`${BASE_URL}/course/course_dd`, {
          method: 'GET',
          headers: { accept: 'application/json' },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.message || data?.detail || 'Failed to load courses');
        const list: any[] = Array.isArray(data)
          ? data
          : Array.isArray(data?.courses)
            ? data.courses
            : Array.isArray(data?.data)
              ? data.data
              : [];
        const mapped = list.map((it: any) => ({ id: String(it.id ?? it.value ?? it.course_id), name: String(it.name ?? it.label ?? it.course_name ?? 'Untitled') }))
          .filter((it: any) => it.id && it.name);
        if (!cancelled) setCourseOptions(mapped);
      } catch (e: any) {
        toast.error(e?.message || 'Unable to load courses');
        if (!cancelled) setCourseOptions([]);
      } finally {
        if (!cancelled) setLoadingCourses(false);
      }
    };
    fetchCourses();
    return () => { cancelled = true; };
  }, [open, BASE_URL]);

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast.error("Section name is required");
      return;
    }
    if (!formData.courseIds || formData.courseIds.length === 0) {
      toast.error("Please select at least one class");
      return;
    }

    // For backward compatibility until backend accepts array, pick first as classId/className
    const firstId = formData.courseIds[0];
    const firstCourse = courseOptions.find((c) => c.id === firstId);
    const payload = {
      ...formData,
      classId: firstId,
      className: firstCourse?.name || '',
    } as any;

    onSave(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Grid3x3 className="w-5 h-5" />
            {sectionData ? "Edit Section" : "Add New Section"}
          </DialogTitle>
          <DialogDescription>
            {sectionData ? "Update the section information" : "Create a new section for a class"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Classes *</Label>
            {isEdit ? (
              <div className="space-y-2">
                <div className="text-sm text-gray-600">Classes cannot be changed during update.</div>
                {formData.courseIds.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {formData.courseIds.map((id) => {
                      const c = courseOptions.find((x) => x.id === id);
                      return (
                        <Badge key={id} className="bg-classhive-light-blue text-classhive-blue">
                          {c?.name || id}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-between">
                      {formData.courseIds.length > 0
                        ? `${formData.courseIds.length} selected`
                        : loadingCourses ? 'Loading...' : 'Select classes'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-80">
                    <Command>
                      <CommandInput placeholder="Search classes..." />
                      <CommandList>
                        <CommandEmpty>No classes found.</CommandEmpty>
                        <CommandGroup>
                          {courseOptions.map((course) => {
                            const checked = formData.courseIds.includes(course.id);
                            return (
                              <CommandItem
                                key={course.id}
                                onSelect={() => {
                                  setFormData((prev) => {
                                    const exists = prev.courseIds.includes(course.id);
                                    return {
                                      ...prev,
                                      courseIds: exists
                                        ? prev.courseIds.filter((id) => id !== course.id)
                                        : [...prev.courseIds, course.id],
                                    };
                                  });
                                }}
                              >
                                <div className="flex items-center gap-2 w-full">
                                  <Checkbox checked={checked} aria-label={course.name} />
                                  <span className="truncate">{course.name}</span>
                                </div>
                              </CommandItem>
                            );
                          })}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                {formData.courseIds.length > 0 && !isEdit && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.courseIds.map((id) => {
                      const c = courseOptions.find((x) => x.id === id);
                      return (
                        <Badge key={id} className="bg-classhive-light-blue text-classhive-blue">
                          {c?.name || id}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Section Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Section A"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="capacity">Capacity</Label>
            <Input
              id="capacity"
              type="number"
              min="1"
              max="100"
              value={formData.capacity}
              onChange={(e) => setFormData(prev => ({ ...prev, capacity: parseInt(e.target.value) || 25 }))}
            />
          </div>

          {/*
          <div className="space-y-2">
            <Label htmlFor="teacherName">Assigned Teacher</Label>
            <Input
              id="teacherName"
              value={formData.teacherName}
              onChange={(e) => setFormData(prev => ({ ...prev, teacherName: e.target.value }))}
              placeholder="e.g., Mrs. Smith"
            />
          </div>
          */}

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <div className="flex items-center space-x-3">
              <Switch
                checked={formData.status === "Active"}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, status: checked ? "Active" : "Inactive" }))}
              />
              <span className="text-sm text-gray-600">
                {formData.status === "Active" ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSubmit} className="bg-gradient-to-r from-classhive-orange to-classhive-blue text-white">
            <Save className="w-4 h-4 mr-2" />
            {sectionData ? "Update" : "Create"} Section
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}