import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  CalendarDays, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Calendar,
  Save,
  X,
  AlertCircle,
  MoreVertical,
  Archive,
  Copy,
  Eye,
  ArrowRight
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { toast } from "sonner@2.0.3";
import Pagination from "./Pagination";
import FilterDrawer, { FilterButton, FilterOption, FilterValues } from "./FilterDrawer";
import MigrationWizard from "./MigrationWizard";

interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Archived' | 'Planned';
  createdAt: string;
  updatedAt: string;
}

const mockAcademicYears: AcademicYear[] = [
  {
    id: "1",
    name: "2024-25",
    startDate: "2024-04-01",
    endDate: "2025-03-31",
    status: "Active",
    createdAt: "2024-01-15",
    updatedAt: "2024-03-10"
  },
  {
    id: "2",
    name: "2023-24",
    startDate: "2023-04-01",
    endDate: "2024-03-31",
    status: "Archived",
    createdAt: "2023-01-15",
    updatedAt: "2024-04-01"
  },
  {
    id: "3",
    name: "2025-26",
    startDate: "2025-04-01",
    endDate: "2026-03-31",
    status: "Planned",
    createdAt: "2024-03-01",
    updatedAt: "2024-03-01"
  }
];

const filterOptions: FilterOption[] = [
  {
    key: 'name',
    label: 'Academic Year Name',
    type: 'text',
    placeholder: 'Search by year name...'
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'Active', label: 'Active' },
      { value: 'Archived', label: 'Archived' },
      { value: 'Planned', label: 'Planned' }
    ]
  },
  {
    key: 'dateRange',
    label: 'Created Date Range',
    type: 'dateRange'
  }
];

export default function AcademicYearManagement() {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(mockAcademicYears);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [migrationWizardOpen, setMigrationWizardOpen] = useState(false);
  const [baseYearForMigration, setBaseYearForMigration] = useState<string | null>(null);

  // Apply filters and search
  const getFilteredYears = () => {
    return academicYears.filter(year => {
      // Search filter
      if (searchTerm && !year.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }

      // Name filter
      if (filters.name && !year.name.toLowerCase().includes(filters.name.toLowerCase())) {
        return false;
      }

      // Status filter
      if (filters.status && year.status !== filters.status) {
        return false;
      }

      // Date range filter
      if (filters.dateRange?.start && filters.dateRange?.end) {
        const createdDate = new Date(year.createdAt);
        const startDate = new Date(filters.dateRange.start);
        const endDate = new Date(filters.dateRange.end);
        if (createdDate < startDate || createdDate > endDate) {
          return false;
        }
      }

      return true;
    });
  };

  const filteredYears = getFilteredYears();
  
  // Pagination
  const totalPages = Math.ceil(filteredYears.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedYears = filteredYears.slice(startIndex, startIndex + itemsPerPage);

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filters, itemsPerPage]);

  const handleAddYear = () => {
    setEditingYear(null);
    setIsDialogOpen(true);
  };

  const handleEditYear = (year: AcademicYear, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingYear(year);
    setIsDialogOpen(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Check if this is the last academic year
    if (academicYears.length <= 1) {
      toast.error("Cannot delete the last academic year. At least one academic year must exist.");
      return;
    }

    // Check if this is the active academic year
    const year = academicYears.find(y => y.id === id);
    if (year?.status === 'Active') {
      toast.error("Cannot delete an active academic year. Please archive it first.");
      return;
    }

    setDeleteConfirmId(id);
  };

  const handleArchiveYear = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    const year = academicYears.find(y => y.id === id);
    if (!year) return;

    if (year.status === 'Archived') {
      toast.error("Academic year is already archived.");
      return;
    }

    // Archive the year
    setAcademicYears(prev => prev.map(y => 
      y.id === id 
        ? { ...y, status: 'Archived' as const, updatedAt: new Date().toISOString().split('T')[0] }
        : y
    ));
    toast.success("Academic year archived successfully");
  };

  const handleStartMigrationWizard = (baseYearId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBaseYearForMigration(baseYearId);
    setMigrationWizardOpen(true);
  };

  const handleViewYear = (year: AcademicYear, e: React.MouseEvent) => {
    e.stopPropagation();
    // For now, just show a toast. In a real app, this would navigate to a detailed view
    toast.info(`Viewing details for ${year.name}`);
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmId) {
      setAcademicYears(prev => prev.filter(year => year.id !== deleteConfirmId));
      toast.success("Academic year deleted successfully");
      setDeleteConfirmId(null);
    }
  };

  const handleSaveYear = (yearData: Partial<AcademicYear>) => {
    // Validate dates
    if (yearData.startDate && yearData.endDate) {
      const startDate = new Date(yearData.startDate);
      const endDate = new Date(yearData.endDate);
      
      if (endDate <= startDate) {
        toast.error("End date must be after start date");
        return;
      }
    }

    if (editingYear) {
      // Update existing year
      setAcademicYears(prev => prev.map(year => 
        year.id === editingYear.id 
          ? { ...year, ...yearData, updatedAt: new Date().toISOString().split('T')[0] }
          : year
      ));
      toast.success("Academic year updated successfully");
    } else {
      // Add new year
      const newYear: AcademicYear = {
        id: Date.now().toString(),
        name: yearData.name || "",
        startDate: yearData.startDate || "",
        endDate: yearData.endDate || "",
        status: yearData.status || "Planned",
        createdAt: new Date().toISOString().split('T')[0],
        updatedAt: new Date().toISOString().split('T')[0]
      };
      setAcademicYears(prev => [...prev, newYear]);
      toast.success("Academic year created successfully");
    }
    setIsDialogOpen(false);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getYearDuration = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const months = Math.floor(diffDays / 30);
    return `${months} months`;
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
              <CalendarDays className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
            </div>
            Academic Year Management
          </h1>
          <p className="text-gray-600">
            Manage academic years and session periods
          </p>
        </div>

        {/* Search and Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search academic years..."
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

      {/* Quick Actions Card - Mobile First with Glassmorphism */}
      {academicYears.length > 0 && (
        <div className="lg:hidden mb-6">
          <Card className="glassmorphism border-white/30 shadow-lg hover:shadow-xl transition-all duration-300">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">Quick Actions</h3>
                  <p className="text-sm text-gray-600/80">Create new year with data migration</p>
                </div>
                <Button
                  onClick={() => setMigrationWizardOpen(true)}
                  size="sm"
                  className="modern-button bg-gradient-to-r from-classhive-orange to-classhive-blue text-white shadow-lg hover:shadow-xl"
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Start Migration
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Academic Years Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        {paginatedYears.map((year) => (
          <AcademicYearCard
            key={year.id}
            academicYear={year}
            onEdit={(e) => handleEditYear(year, e)}
            onDelete={(e) => handleDeleteClick(year.id, e)}
            onArchive={(e) => handleArchiveYear(year.id, e)}
            onStartMigration={(e) => handleStartMigrationWizard(year.id, e)}
            onView={(e) => handleViewYear(year, e)}
            formatDate={formatDate}
            getYearDuration={getYearDuration}
          />
        ))}
      </div>

      {/* Empty State */}
      {filteredYears.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CalendarDays className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No academic years found</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm || getActiveFilterCount() > 0 
              ? "Try adjusting your search or filter criteria" 
              : "Get started by adding your first academic year"}
          </p>
          {!searchTerm && getActiveFilterCount() === 0 && (
            <Button
              onClick={handleAddYear}
              className="modern-button bg-gradient-to-r from-classhive-orange to-classhive-blue text-white shadow-lg hover:shadow-xl"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Academic Year
            </Button>
          )}
        </div>
      )}

      {/* Pagination */}
      {filteredYears.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredYears.length}
          itemsPerPage={itemsPerPage}
          onPageChange={setCurrentPage}
          onItemsPerPageChange={setItemsPerPage}
          className="mt-6"
        />
      )}

      {/* Filter Drawer */}
      <FilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        filterOptions={filterOptions}
        currentFilters={filters}
        title="Filter Academic Years"
      />

      {/* Migration Wizard */}
      {migrationWizardOpen && (
        <MigrationWizard
          baseYearId={baseYearForMigration}
          academicYears={academicYears}
          onClose={() => {
            setMigrationWizardOpen(false);
            setBaseYearForMigration(null);
          }}
          onYearCreated={(newYear) => {
            setAcademicYears(prev => [...prev, newYear]);
            setMigrationWizardOpen(false);
            setBaseYearForMigration(null);
            toast.success("Academic year created successfully through migration!");
          }}
        />
      )}

      {/* Floating Action Button with Enhanced Effects */}
      <motion.div
        className="fixed bottom-6 right-6 z-50"
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <Button
          onClick={handleAddYear}
          size="lg"
          className="modern-button w-14 h-14 rounded-full bg-gradient-to-r from-classhive-orange to-classhive-blue hover:from-classhive-orange/90 hover:to-classhive-blue/90 text-white shadow-lg hover:shadow-2xl transition-all duration-300 animate-pulse-glow"
        >
          <Plus className="w-6 h-6" />
        </Button>
      </motion.div>

      {/* Academic Year Form Dialog */}
      <AcademicYearDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        academicYear={editingYear}
        onSave={handleSaveYear}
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
              Are you sure you want to delete this academic year? This action cannot be undone and may affect associated data.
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

// Academic Year Card Component
interface AcademicYearCardProps {
  academicYear: AcademicYear;
  onEdit: (e: React.MouseEvent) => void;
  onDelete: (e: React.MouseEvent) => void;
  onArchive: (e: React.MouseEvent) => void;
  onStartMigration: (e: React.MouseEvent) => void;
  onView: (e: React.MouseEvent) => void;
  formatDate: (date: string) => string;
  getYearDuration: (startDate: string, endDate: string) => string;
}

function AcademicYearCard({ academicYear, onEdit, onDelete, onArchive, onStartMigration, onView, formatDate, getYearDuration }: AcademicYearCardProps) {
  const isCurrentYear = () => {
    const now = new Date();
    const start = new Date(academicYear.startDate);
    const end = new Date(academicYear.endDate);
    return now >= start && now <= end;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      whileHover={{ y: -2 }}
      className="w-full"
    >
      <Card className="hover:shadow-xl transition-all duration-300 overflow-hidden bg-white/80 backdrop-blur-sm border border-gray-200/50 hover:border-classhive-blue/20 hover:shadow-classhive-blue/5 animate-card-glow">
        <CardContent className="p-4 lg:p-6">
          {/* Card Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 text-lg mb-2">
                {academicYear.name}
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge 
                  variant={academicYear.status === 'Active' ? 'default' : 'secondary'}
                  className={`text-xs ${
                    academicYear.status === 'Active' 
                      ? 'bg-green-100 text-green-700 hover:bg-green-100' 
                      : academicYear.status === 'Archived'
                      ? 'bg-orange-100 text-orange-700 hover:bg-orange-100'
                      : 'bg-blue-100 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  {academicYear.status}
                </Badge>
                {isCurrentYear() && (
                  <Badge className="text-xs bg-classhive-light-blue text-classhive-blue hover:bg-classhive-light-blue">
                    Current
                  </Badge>
                )}
              </div>
            </div>
            
            {/* Action Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground w-8 h-8 p-0 hover:bg-gray-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={onView} className="text-classhive-blue">
                  <Eye className="w-4 h-4 mr-2" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit} className="text-classhive-green">
                  <Edit className="w-4 h-4 mr-2" />
                  Edit
                </DropdownMenuItem>
                {academicYear.status !== 'Archived' && (
                  <DropdownMenuItem onClick={onStartMigration} className="text-classhive-purple">
                    <Copy className="w-4 h-4 mr-2" />
                    Start Migration
                  </DropdownMenuItem>
                )}
                {academicYear.status === 'Active' && (
                  <DropdownMenuItem onClick={onArchive} className="text-orange-600">
                    <Archive className="w-4 h-4 mr-2" />
                    Archive
                  </DropdownMenuItem>
                )}
                {academicYear.status !== 'Active' && (
                  <DropdownMenuItem onClick={onDelete} className="text-red-600">
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Academic Year Details */}
          <div className="space-y-3">
            {/* Duration */}
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-gray-500 text-xs">Duration</p>
                <p className="font-medium">{getYearDuration(academicYear.startDate, academicYear.endDate)}</p>
              </div>
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-gray-500 text-xs">Start Date</p>
                <p className="font-medium text-gray-700">{formatDate(academicYear.startDate)}</p>
              </div>
              <div>
                <p className="text-gray-500 text-xs">End Date</p>
                <p className="font-medium text-gray-700">{formatDate(academicYear.endDate)}</p>
              </div>
            </div>

            {/* Timestamps */}
            <div className="grid grid-cols-2 gap-3 text-xs text-gray-500 pt-2 border-t border-gray-200">
              <div>
                <p>Created: {formatDate(academicYear.createdAt)}</p>
              </div>
              <div>
                <p>Updated: {formatDate(academicYear.updatedAt)}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Academic Year Dialog Component
interface AcademicYearDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  academicYear: AcademicYear | null;
  onSave: (data: Partial<AcademicYear>) => void;
}

function AcademicYearDialog({ open, onOpenChange, academicYear, onSave }: AcademicYearDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
    startDate: "",
    endDate: "",
    status: "Planned" as const
  });

  useEffect(() => {
    if (academicYear) {
      setFormData({
        name: academicYear.name,
        startDate: academicYear.startDate,
        endDate: academicYear.endDate,
        status: academicYear.status
      });
    } else {
      // Auto-generate year name based on current year
      const currentYear = new Date().getFullYear();
      const nextYear = currentYear + 1;
      setFormData({
        name: `${currentYear}-${nextYear.toString().slice(-2)}`,
        startDate: `${currentYear}-04-01`,
        endDate: `${nextYear}-03-31`,
        status: "Planned"
      });
    }
  }, [academicYear]);

  const handleSubmit = () => {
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

    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5" />
            {academicYear ? "Edit Academic Year" : "Add New Academic Year"}
          </DialogTitle>
          <DialogDescription>
            {academicYear ? "Update the academic year details" : "Create a new academic year for your institution"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Academic Year Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., 2024-25"
            />
          </div>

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

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-3">
                <input
                  type="radio"
                  id="status-active"
                  name="status"
                  value="Active"
                  checked={formData.status === "Active"}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as AcademicYear['status'] }))}
                  className="w-4 h-4 text-classhive-blue"
                />
                <Label htmlFor="status-active" className="text-sm font-normal">Active</Label>
              </div>
              <div className="flex items-center space-x-3">
                <input
                  type="radio"
                  id="status-planned"
                  name="status"
                  value="Planned"
                  checked={formData.status === "Planned"}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as AcademicYear['status'] }))}
                  className="w-4 h-4 text-classhive-blue"
                />
                <Label htmlFor="status-planned" className="text-sm font-normal">Planned</Label>
              </div>
              <div className="flex items-center space-x-3">
                <input
                  type="radio"
                  id="status-archived"
                  name="status"
                  value="Archived"
                  checked={formData.status === "Archived"}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as AcademicYear['status'] }))}
                  className="w-4 h-4 text-classhive-blue"
                />
                <Label htmlFor="status-archived" className="text-sm font-normal">Archived</Label>
              </div>
              {formData.status === "Archived" && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mt-2">
                  <p className="text-sm text-orange-700">
                    ⚠️ Archived years become read-only and cannot be modified.
                  </p>
                </div>
              )}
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
            {academicYear ? "Update" : "Create"} Academic Year
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}