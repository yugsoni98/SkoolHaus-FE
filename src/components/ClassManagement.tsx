import React, { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  BookOpenCheck,
  Plus,
  Search,
  Edit,
  Trash2,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Label } from "./ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import Pagination from "./Pagination";
import FilterDrawer, { FilterButton, FilterOption, FilterValues } from "./FilterDrawer";
import { toast } from "sonner";
import { apiFetch } from "../utils/api";

// Types
interface ClassData {
  id: string;
  name: string;
  code: string;
  status: "Active" | "Inactive";
  studentCount: number;
  sectionCount: number;
  createdAt: string;
  updatedAt: string;
}

const filterOptions: FilterOption[] = [
  { key: "name", label: "Class Name", type: "text", placeholder: "Search by name..." },
  { key: "status", label: "Status", type: "select", options: [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" },
  ]},
  { key: "dateRange", label: "Created Date Range", type: "dateRange" },
];

interface ClassManagementProps {
  sub_modules?: any[];
}

export default function ClassManagement({ sub_modules }: ClassManagementProps) {
  const BASE_URL = (import.meta as any).env.VITE_API_BASE_URL || "";

  // Permissions: 18 Add Course, 19 View Course, 20 Edit Course, 21 Delete Course
  const canAdd = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 18 || m.name === "Add Course");
  const canView = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 19 || m.name === "View Course");
  const canEdit = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 20 || m.name === "Edit Course");
  const canDelete = Array.isArray(sub_modules) && sub_modules.some((m) => m.id === 21 || m.name === "Delete Course");

  // State
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);
  const [loading, setLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassData | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [totalItems, setTotalItems] = useState(0);
  const [totalPagesApi, setTotalPagesApi] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 500);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Helpers
  const statusToLabel = (s: number | string | undefined): "Active" | "Inactive" => {
    if (typeof s === "number") return s === 1 ? "Active" : "Inactive";
    return s === "Active" ? "Active" : "Inactive";
  };
  const labelToStatus = (label: "Active" | "Inactive"): 1 | 2 => (label === "Active" ? 1 : 2);

  const totalPages = useMemo(() => {
    if (typeof totalPagesApi === "number" && totalPagesApi > 0) return totalPagesApi;
    return Math.max(1, Math.ceil(totalItems / itemsPerPage));
  }, [totalItems, itemsPerPage, totalPagesApi]);

  useEffect(() => { setCurrentPage(1); }, [debouncedSearch, filters, itemsPerPage]);

  useEffect(() => {
    if (!canView) {
      setLoading(false);
      setClasses([]);
      setTotalItems(0);
      return;
    }
    void loadClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, itemsPerPage, debouncedSearch, filters, canView]);

  async function loadClasses() {
    try {
      setLoading(true);
      const body: any = {
        page: currentPage,
        limit: itemsPerPage,
        search: debouncedSearch || undefined,
        subtag: debouncedSearch ? debouncedSearch : null, // always send, null when empty
      };
      if (filters?.status) body.status = filters.status === "Active" ? 1 : 2;
      if (filters?.name) body.name = filters.name;
      if (filters?.code) body.code = filters.code;
      if (filters?.dateRange?.start) body.start_date = filters.dateRange.start;
      if (filters?.dateRange?.end) body.end_date = filters.dateRange.end;

      const res = await apiFetch(`${BASE_URL}/course/get_course`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.detail || "Failed to load classes");

      const items: any[] = data?.courses || data?.data || data?.items || data?.results || [];
      const totalPagesFromApi: number | undefined = (
        data?.total_pages ?? data?.totalPages ?? data?.pagination?.total_pages ?? data?.pagination?.totalPages ??
        (typeof data?.total === "number" ? data.total : undefined)
      );
      const totalFromApi: number | undefined = (
        data?.count ?? data?.totalCount ?? data?.total_items ?? data?.total_records ?? data?.pagination?.total ?? data?.pagination?.count ?? data?.pagination?.total_items
      );

      const mapped: ClassData[] = items.map((it: any) => ({
        id: String(it.id ?? it._id ?? it.course_id ?? crypto.randomUUID()),
        name: String(it.name ?? it.course_name ?? it.title ?? "Untitled"),
        code: String(it.code ?? it.short_code ?? it.course_code ?? ""),
        status: statusToLabel(it.status),
        studentCount: Number(it.studentCount ?? it.students_count ?? 0),
        sectionCount: Number(it.sectionCount ?? it.sections_count ?? 0),
        createdAt: String(it.createdAt ?? it.created_at ?? new Date().toISOString()),
        updatedAt: String(it.updatedAt ?? it.updated_at ?? it.modified_at ?? new Date().toISOString()),
      }));

      setClasses(mapped);
      if (typeof totalPagesFromApi === "number" && totalPagesFromApi > 0) {
        setTotalPagesApi(totalPagesFromApi);
        setTotalItems(typeof totalFromApi === "number" ? totalFromApi : totalPagesFromApi * itemsPerPage);
      } else {
        setTotalPagesApi(null);
        setTotalItems(typeof totalFromApi === "number" ? totalFromApi : items.length);
      }
    } catch (e: any) {
      console.error("loadClasses error", e);
      toast.error(e?.message || "Failed to load classes");
      setClasses([]);
      setTotalItems(0);
    } finally {
      setLoading(false);
    }
  }

  function handleAddClass() {
    if (!canAdd) { toast.error("You don't have permission to add courses"); return; }
    setEditingClass(null);
    setIsDialogOpen(true);
  }

  function handleEditClass(classData: ClassData, e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (!canEdit) { toast.error("You don't have permission to edit courses"); return; }
    setEditingClass(classData);
    setIsDialogOpen(true);
  }

  function handleDeleteClick(id: string, e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (!canDelete) { toast.error("You don't have permission to delete courses"); return; }
    setDeleteConfirmId(id);
  }

  async function handleDeleteConfirm() {
    if (!deleteConfirmId) return;
    try {
      if (!canDelete) { toast.error("You don't have permission to delete courses"); return; }
      const toDelete = classes.find((c) => c.id === deleteConfirmId);
      const payload: any = { id: deleteConfirmId, status: 0, name: toDelete?.name ?? "" };
      const res = await apiFetch(`${BASE_URL}/course/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.detail || "Delete failed");
      toast.success(data?.message || "Class deleted successfully");
      setDeleteConfirmId(null);
      await loadClasses();
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete class");
    }
  }

  async function handleSaveClass(classData: Partial<ClassData>) {
    try {
      if (editingClass) {
        if (!canEdit) { toast.error("You don't have permission to edit courses"); return; }
      } else {
        if (!canAdd) { toast.error("You don't have permission to add courses"); return; }
      }
      const payload: any = {
        id: editingClass?.id ?? null, // ensure id exists; null on create
        name: classData.name,
        code: classData.code,
        status: labelToStatus((classData.status as any) || "Active"),
      };
      const res = await apiFetch(`${BASE_URL}/course/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.detail || "Save failed");
      toast.success(data?.message || (editingClass ? "Class updated successfully" : "Class created successfully"));
      setIsDialogOpen(false);
      setEditingClass(null);
      await loadClasses();
    } catch (e: any) {
      toast.error(e?.message || "Failed to save class");
    }
  }

  const getActiveFilterCount = () => {
    return (
      Object.values(filters).filter((v) => v !== null && v !== undefined && v !== "" && v !== false).length +
      (debouncedSearch ? 1 : 0)
    );
  };

  const handleApplyFilters = (newFilters: FilterValues) => setFilters(newFilters);
  const handleResetFilters = () => setFilters({});

  return (
    <div className="p-4 lg:p-8 space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-2xl bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center">
              <BookOpenCheck className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
            </div>
            Class Management
          </h1>
          <p className="text-gray-600">
            Manage your school's classes and academic levels
          </p>
        </div>

        {/* Search and Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search classes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white"
            />
          </div>
          
          <FilterButton 
            onClick={() => setIsFilterOpen(true)}
            activeFilterCount={getActiveFilterCount()}
          />
        </div>
      </div>

      {/* Permission notice */}
      {!canView && (
        <div className="bg-yellow-50 text-yellow-800 border border-yellow-200 rounded-xl p-4">
          You don't have permission to view courses.
        </div>
      )}

      {/* Loader */}
      {canView && loading && (
        <div className="flex items-center justify-center py-10">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-classhive-blue"></div>
        </div>
      )}

      {/* Classes Grid */}
      {canView && !loading && classes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
          {classes.map((classData) => (
            <React.Fragment key={classData.id}>
              <ClassCard
                classData={classData}
                onEdit={(e) => handleEditClass(classData, e)}
                onDelete={(e) => handleDeleteClick(classData.id, e)}
                formatDate={(d) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                canEdit={canEdit}
                canDelete={canDelete}
              />
            </React.Fragment>
          ))}
        </div>
      )}

    {/* Empty State */}
    {canView && !loading && classes.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <BookOpenCheck className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No classes found</h3>
          <p className="text-gray-500 mb-6">
      {searchTerm || getActiveFilterCount() > 0 
              ? "Try adjusting your search or filter criteria" 
              : "Get started by adding your first class"}
          </p>
      {!searchTerm && getActiveFilterCount() === 0 && canAdd && (
            <Button
              onClick={handleAddClass}
              className="bg-gradient-to-r from-classhive-orange to-classhive-blue text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Class
            </Button>
          )}
        </div>
      )}

      {/* Pagination */}
      {canView && totalItems > 0 && (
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

      {/* Floating Action Button */}
      {canAdd && (
        <motion.div
          className="fixed bottom-6 right-6 z-50"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
        >
          <Button
            onClick={handleAddClass}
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
        title="Filter Classes"
      />

      {/* Class Form Dialog */}
      <ClassDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        classData={editingClass}
        onSave={handleSaveClass}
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
              Are you sure you want to delete this class? This action cannot be undone and may affect associated sections and students.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} className="bg-red-500 hover:bg-red-600 text-white">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
// Class Card Component
interface ClassCardProps {
  classData: ClassData;
  onEdit: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDelete: (e: React.MouseEvent<HTMLButtonElement>) => void;
  formatDate: (date: string) => string;
  canEdit: boolean;
  canDelete: boolean;
}

function ClassCard({ classData, onEdit, onDelete, formatDate, canEdit, canDelete }: ClassCardProps) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="w-full">
      <Card className="hover:shadow-lg transition-all duration-300 overflow-hidden bg-white border border-gray-200 hover:border-gray-300">
        <CardContent className="p-4 lg:p-6">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-lg mb-2">{classData.name}</h3>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge
                  variant={classData.status === "Active" ? "default" : "secondary"}
                  className={`text-xs ${classData.status === "Active" ? "bg-green-100 text-green-700 hover:bg-green-100" : "bg-gray-100 text-gray-600 hover:bg-gray-100"}`}
                >
                  {classData.status}
                </Badge>
                {classData.code && (
                  <Badge className="text-xs bg-classhive-light-blue text-classhive-blue hover:bg-classhive-light-blue">
                    {classData.code}
                  </Badge>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-1">
              <button
                onClick={onEdit}
                disabled={!canEdit}
                className={`w-8 h-8 rounded-lg transition-colors flex items-center justify-center ${canEdit ? "bg-classhive-light-blue text-classhive-blue hover:bg-classhive-blue hover:text-white" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}
                title={canEdit ? "Edit" : "No permission"}
              >
                <Edit className="w-4 h-4" />
              </button>
              <button
                onClick={onDelete}
                disabled={!canDelete}
                className={`w-8 h-8 rounded-lg transition-colors flex items-center justify-center ${canDelete ? "bg-red-50 text-red-500 hover:bg-red-500 hover:text-white" : "bg-gray-100 text-gray-400 cursor-not-allowed"}`}
                title={canDelete ? "Delete" : "No permission"}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Class Stats */}
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="text-center p-3 bg-classhive-light-green rounded-lg">
              <p className="text-lg font-semibold text-classhive-green">{classData.studentCount}</p>
              <p className="text-xs text-gray-600">Students</p>
            </div>
            <div className="text-center p-3 bg-classhive-light-orange rounded-lg">
              <p className="text-lg font-semibold text-classhive-orange">{classData.sectionCount}</p>
              <p className="text-xs text-gray-600">Sections</p>
            </div>
          </div>

          {/* Timestamps */}
          <div className="text-xs text-gray-500 pt-3 border-t border-gray-200">
            <div className="flex justify-between">
              <span>Created: {formatDate(classData.createdAt)}</span>
              <span>Updated: {formatDate(classData.updatedAt)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Class Dialog Component
interface ClassDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classData: ClassData | null;
  onSave: (data: Partial<ClassData>) => void;
}

function ClassDialog({ open, onOpenChange, classData, onSave }: ClassDialogProps) {
  const [formData, setFormData] = useState({ name: "", code: "", status: "Active" as const });

  useEffect(() => {
    if (classData) {
      setFormData({ name: classData.name, code: classData.code, status: classData.status });
    } else {
      setFormData({ name: "", code: "", status: "Active" });
    }
  }, [classData]);

  const handleSubmit = () => {
    if (!formData.name.trim()) { toast.error("Class name is required"); return; }
    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5" />
            {classData ? "Edit Class" : "Add New Class"}
          </DialogTitle>
          <DialogDescription>
            {classData ? "Update the class information" : "Create a new class for your school"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Class Name *</Label>
            <Input id="name" value={formData.name} onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))} placeholder="e.g., Class 5" />
          </div>

          {/** Class Code temporarily hidden per request
          <div className="space-y-2">
            <Label htmlFor="code">Class Code</Label>
            <Input id="code" value={formData.code} onChange={(e) => setFormData((p) => ({ ...p, code: e.target.value }))} placeholder="e.g., C5" />
          </div>
          **/}

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <div className="flex items-center space-x-3">
              <Switch checked={formData.status === "Active"} onCheckedChange={(checked) => setFormData((p) => ({ ...p, status: checked ? "Active" : "Inactive" }))} />
              <span className="text-sm text-gray-600">{formData.status === "Active" ? "Active" : "Inactive"}</span>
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
            {classData ? "Update" : "Create"} Class
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}