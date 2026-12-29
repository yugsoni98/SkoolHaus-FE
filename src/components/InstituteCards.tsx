import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Building2,
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  MapPin,
  Phone,
  Mail,
  Calendar as CalendarIcon,
  Code,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  Save,
  X,
  AlertCircle
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
// Removed Calendar import; using a year-only list instead
import { Checkbox } from "./ui/checkbox";
import { Skeleton } from "./ui/skeleton";
import { errorMessage } from "../lib/api/client";
import { schoolName } from "../lib/api/session";
import { logoUrl, mySchools, removeSchoolLogo, uploadSchoolLogo } from "../lib/api/branding";
import { brandChanged } from "./brand/SchoolBrand";

/** A logo value as an image address: a data or blob address, or older bare base64. */
const imageSrc = (v: string) => (/^(data:|blob:)/.test(v) ? v : `data:image/png;base64,${v}`);
import { ModuleInfo, addressText, allModules, createSchool, ensureSchoolContactFields, getSchool, listSchools, schoolModules, switchModule, updateSchool, updateSchoolCustom } from "../lib/api/platform";


// {
//     "message": "Institutes retrieved successfully",
//     "data": [
//         {
//             "id": 1,
//             "name": "sunrise public school",
//             "logo": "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",
//             "address": "kolkata",
//             "modules": [
//                 "1",
//                 "2"
//             ],
//             "phone_number": "9828923098",
//             "email": "sunrise@mail",
//             "type": 0,
//             "created_at": "2025-09-07 06:44:43.931735",
//             "updated_at": "2025-09-07 06:44:43.931742",
//             "prefix": null,
//             "website": "www.sunrise.com",
//             "established_year": 2025,
//             "status": 1,
//             "created_by": null,
//             "updated_by": null,
//             "created_by_name": "Unknown",
//             "updated_by_name": "Unknown"
//         }
//     ]
// }

interface Institute {
  id: string;
  code?: string;
  name: string;
  logo: string;
  type: number; // 0: School, 1: College/University
  address: string;
  phone_number: string;
  email: string;
  status: number; // 1: Active, 0: Inactive
  created_at: string;
  updated_at: string;
  created_by_name?: string;
  updated_by_name?: string;
  website?: string;
  established_year?: number;
  modules?: string[];
}




interface InstituteCardsProps {
  sub_modules?: any;
}

export default function InstituteCards({ sub_modules }: InstituteCardsProps) {
  // Derive permissions from sub_modules (ids or names). Defaults: allow all if not provided
  const permissions = useMemo(() => {
    const defaults = { canAdd: true, canEdit: true, canDelete: true, canView: true };
    if (!Array.isArray(sub_modules) || sub_modules.length === 0) return defaults;
    const names = sub_modules
      .map((m: any) => (m?.name ?? m?.title ?? "").toString().toLowerCase())
      .filter(Boolean);
    const ids: number[] = sub_modules
      .map((m: any) => Number(m?.id))
      .filter((n: any) => Number.isFinite(n));
    const hasAdd = names.some((n) => n.includes("add")) || ids.includes(1);
    const hasView = names.some((n) => n.includes("view") || n.includes("list") || n.includes("get")) || ids.includes(2);
    const hasEdit = names.some((n) => n.includes("edit") || n.includes("update")) || ids.includes(3);
    const hasDelete = names.some((n) => n.includes("delete") || n.includes("remove")) || ids.includes(4);
    return { canAdd: hasAdd, canEdit: hasEdit, canDelete: hasDelete, canView: hasView };
  }, [sub_modules]);

  useEffect(() => {
    if (sub_modules) {
      console.log(sub_modules, 'sub_modules → permissions', permissions);
    }
  }, [sub_modules, permissions]);
  const [institutes, setInstitutes] = useState<Institute[]>([]);
  const [loadingInstitutes, setLoadingInstitutes] = useState<boolean>(false);

  // Log sub-modules for each institute
  useEffect(() => {
    if (institutes.length > 0) {
      institutes.forEach(inst => {
        if ((inst as any).modules) {
        }
      });
    }
  }, [institutes]);
  const loadInstitutes = async () => {
    try {
      setLoadingInstitutes(true);
      const [schools, brands] = await Promise.all([listSchools(), mySchools().catch(() => [])]);
      // Each school's details and the switchable modules it has on
      const institutesData: Institute[] = await Promise.all(schools.map(async (sch) => {
        const brand = brands.find((b) => b.id === String(sch.id));
        const [d, mods, logo] = await Promise.all([
          getSchool(sch.id).catch(() => null),
          schoolModules(sch.id).catch(() => [] as ModuleInfo[]),
          brand ? logoUrl(brand) : Promise.resolve(null),
        ]);
        const custom = (d?.custom || {}) as Record<string, any>;
        return {
          id: String(sch.id),
          code: sch.code,
          name: schoolName(sch),
          logo: logo || '',
          type: 0,
          address: addressText(d?.address),
          phone_number: String(custom.phone ?? ''),
          email: String(custom.email ?? ''),
          status: sch.status === 'active' ? 1 : 0,
          created_at: '',
          updated_at: '',
          website: custom.website ? String(custom.website) : undefined,
          established_year: custom.established_year ? Number(custom.established_year) : undefined,
          modules: mods.filter((m) => m.kind === 'switchable').map((m) => m.key),
        };
      }));
      setInstitutes(institutesData);
    } catch (error) {
      console.error('Error fetching institutes:', error);
      toast.error(errorMessage(error, 'Failed to load institutes'));
    } finally {
      setLoadingInstitutes(false);
    }
  };

  useEffect(() => {
    loadInstitutes();
  }, []);

  const [searchTerm, setSearchTerm] = useState("");
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingInstitute, setEditingInstitute] = useState<Institute | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Filter institutes based on search
  const filteredInstitutes = institutes.filter(institute => {
    const typeLabel = institute.type === 0 ? "School" : "College/University";
    return (
      institute.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      typeLabel.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const handleCardClick = (id: string) => {
    setExpandedCard(expandedCard === id ? null : id);
  };

  const handleAddInstitute = () => {
    if (!permissions.canAdd) {
      toast.error("You don't have permission to add institutes");
      return;
    }
    setEditingInstitute(null);
    setIsDialogOpen(true);
  };

  const handleEditInstitute = (institute: Institute, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!permissions.canEdit) {
      toast.error("You don't have permission to edit institutes");
      return;
    }
    setEditingInstitute(institute);
    setIsDialogOpen(true);
  };

  const handleDeleteClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!permissions.canDelete) {
      toast.error("You don't have permission to delete institutes");
      return;
    }
    setDeleteConfirmId(id);
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmId !== null) {
      // A school keeps its records, so it can't be deleted from here.
      toast.error("Institutes can't be deleted, so their records stay complete");
      setDeleteConfirmId(null);
    }
  };

  // Turn the picked switchable modules on and the rest off
  const syncModules = async (schoolId: string, wanted: string[], had: string[]) => {
    const keys = new Set([...wanted, ...had]);
    for (const key of keys) {
      const on = wanted.includes(key);
      if (on !== had.includes(key)) await switchModule(schoolId, key, on);
    }
  };

  const handleSaveInstitute = async (instituteData: Partial<Institute>) => {
    const name = String(instituteData.name || '').trim();
    const wanted: string[] = ((instituteData as any).modules || []).map(String);
    const addressLine = String(instituteData.address || '').trim();
    try {
      let id: string;
      if (editingInstitute) {
        id = editingInstitute.id;
        await updateSchool(id, {
          name: { en: name },
          address: addressLine ? { lines: [addressLine] } : {},
        });
        await syncModules(id, wanted, editingInstitute.modules || []);
      } else {
        // A short code from the name's initials, such as SVM for Saraswati Vidya Mandir
        const code = (name.split(/\s+/).map((w) => w[0]).join('').replace(/[^A-Za-z0-9]/g, '').toUpperCase() || 'SCH').slice(0, 8);
        const created = await createSchool({ name: { en: name }, code });
        id = String(created.id);
        if (addressLine) await updateSchool(id, { address: { lines: [addressLine] } });
        await syncModules(id, wanted, []);
      }
      // Phone, email, website and year founded go in the school's own fields
      const values: Record<string, unknown> = {
        phone: instituteData.phone_number || null,
        email: instituteData.email || null,
        website: instituteData.website || null,
        established_year: instituteData.established_year ?? null,
      };
      if (Object.values(values).some((v) => v !== null && v !== '')) {
        const keys = await ensureSchoolContactFields().catch(() => [] as string[]);
        const custom = Object.fromEntries(Object.entries(values).filter(([k, v]) => keys.includes(k) && v !== null && v !== ''));
        if (Object.keys(custom).length) await updateSchoolCustom(id, custom);
        if (keys.length < 4) toast.info("Some contact details couldn't be saved, because adding school fields needs organisation-wide access");
      }
      // The school's own logo, shown in the app and on receipts and report cards
      const logoFile = (instituteData as any).logoFile as File | undefined;
      if (logoFile) {
        try {
          await uploadSchoolLogo(id, logoFile);
          brandChanged();
        } catch (e) {
          toast.error(errorMessage(e, "The school was saved, but the logo couldn't be uploaded"));
        }
      } else if ((instituteData as any).removeLogo && editingInstitute?.logo) {
        await removeSchoolLogo(id).catch(() => undefined);
        brandChanged();
      }
      toast.success(editingInstitute ? 'Institute updated successfully' : 'Institute added successfully');
      setIsDialogOpen(false);
      await loadInstitutes();
    } catch (error) {
      console.error('Error saving institute:', error);
      toast.error(errorMessage(error, editingInstitute ? 'Failed to update institute' : 'Failed to add institute'));
    }
  };

  // Only return JSX here, after all hooks
  return (
    <div>
      <div>
        <h1 className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-2xl bg-gradient-to-br from-skoolhaus-blue to-skoolhaus-green flex items-center justify-center">
            <Building2 className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
          </div>
          Institute Management
        </h1>
        <p className="text-gray-600">
          Manage and organize your educational institutes
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
        <Input
          placeholder="Search institutes..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 bg-white"
        />
      </div>

      {/* Institute Cards Grid or Loader */}
      {loadingInstitutes ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="overflow-hidden bg-white border border-gray-200">
              <CardContent className="p-0">
                <div className="p-4 lg:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <Skeleton className="w-8 h-8 rounded-full" />
                        <Skeleton className="h-5 w-40" />
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <Skeleton className="h-8 w-8 rounded-md" />
                  </div>
                  <div className="flex items-center justify-center mt-4 pt-2 border-t border-gray-100">
                    <Skeleton className="h-5 w-5 rounded-full" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !permissions.canView ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No permission to view institutes</h3>
          <p className="text-gray-500">Please contact your administrator to request access.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {filteredInstitutes.map((institute) => (
            <div key={institute.id}>
              <InstituteCard
                institute={institute}
                isExpanded={expandedCard === institute.id}
                onClick={() => handleCardClick(institute.id)}
                onEdit={(e) => handleEditInstitute(institute, e)}
                onDelete={(e) => handleDeleteClick(institute.id, e)}
                showEdit={permissions.canEdit}
                showDelete={permissions.canDelete}
              />
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loadingInstitutes && filteredInstitutes.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Building2 className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No institutes found</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm ? "Try adjusting your search terms" : "Get started by adding your first institute"}
          </p>
          {!searchTerm && permissions.canAdd && (
            <Button
              onClick={handleAddInstitute}
              className="bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Institute
            </Button>
          )}
        </div>
      )}

      {/* Floating Action Button */}
      {permissions.canAdd && (
        <motion.div
          className="fixed bottom-6 right-6 z-50"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
        >
          <Button
            onClick={handleAddInstitute}
            size="lg"
            className="w-14 h-14 rounded-full bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green hover:from-skoolhaus-blue/90 hover:to-skoolhaus-green/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110"
          >
            <Plus className="w-6 h-6" />
          </Button>
        </motion.div>
      )}

      {/* Institute Form Dialog */}
      <InstituteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        institute={editingInstitute}
        onSave={handleSaveInstitute}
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
              Are you sure you want to delete this institute? This action cannot be undone.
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

// Institute Card Component
interface InstituteCardProps {
  institute: Institute;
  isExpanded: boolean;
  onClick: () => void;
  onEdit: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDelete: (e: React.MouseEvent<HTMLButtonElement>) => void;
  showEdit?: boolean;
  showDelete?: boolean;
}

function InstituteCard({ institute, isExpanded, onClick, onEdit, onDelete, showEdit = true, showDelete = true }: InstituteCardProps) {
  const [logoError, setLogoError] = React.useState(false);

  const showLogo = institute.logo && !logoError;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      <Card
        className="cursor-pointer hover:shadow-lg transition-all duration-300 overflow-hidden bg-white border border-gray-200 hover:border-gray-300"
        onClick={onClick}
      >
        <CardContent className="p-0">
          {/* Card Header - Always Visible */}
          <div className="p-4 lg:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  {showLogo ? (
                    <img
                      src={imageSrc(institute.logo)}
                      alt="Institute Logo"
                      className="w-8 h-8 rounded-full object-cover border border-gray-200"
                      onError={() => setLogoError(true)}
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center border border-gray-200">
                      <Building2 className="w-5 h-5 text-gray-400" />
                    </div>
                  )}
                  <h3 className="font-semibold text-gray-900 truncate">
                    {institute.name}
                  </h3>
                </div>
                <Badge
                  variant={institute.status === 1 ? 'default' : 'secondary'}
                  className={`text-xs ${institute.status === 1
                      ? 'bg-green-100 text-green-700 hover:bg-green-100'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-100'
                    }`}
                >
                  {institute.status === 1 ? 'Active' : 'Inactive'}
                </Badge>
                {institute.website && (
                  <div className="mt-2 text-xs text-skoolhaus-blue break-all">
                    <a href={institute.website.startsWith('http') ? institute.website : `https://${institute.website}`} target="_blank" rel="noopener noreferrer">
                      {institute.website}
                    </a>
                  </div>
                )}
              </div>
              {/* Action Menu (hidden if no actions allowed) */}
              {(showEdit || showDelete) && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground w-8 h-8 p-0 hover:bg-gray-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    {showEdit && (
                      <DropdownMenuItem onClick={onEdit} className="text-skoolhaus-blue">
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                    )}
                    {showDelete && (
                      <DropdownMenuItem onClick={onDelete} className="text-red-600">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>

            {/* Expand/Collapse Indicator */}
            <div className="flex items-center justify-center mt-4 pt-2 border-t border-gray-100">
              <motion.div
                animate={{ rotate: isExpanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <ChevronDown className="w-5 h-5 text-gray-400" />
              </motion.div>
            </div>
          </div>

          {/* Expandable Details */}
          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="border-t border-gray-100 bg-gray-50/50"
              >
                <div className="p-4 lg:p-6 space-y-4">
                  {/* Institute Details Grid */}
                  <div className="grid grid-cols-1 gap-4">
                    {/* Type */}
                    <div className="flex items-center gap-2 text-sm">
                      <GraduationCap className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <div>
                        <p className="text-gray-500 text-xs">Type</p>
                        <p className="font-medium">{institute.type === 0 ? 'School' : 'College/University'}</p>
                      </div>
                    </div>

                    {/* Established Year */}
                    {typeof institute.established_year === 'number' && (
                      <div className="flex items-center gap-2 text-sm">
                        <CalendarIcon className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <div>
                          <p className="text-gray-500 text-xs">Established Year</p>
                          <p className="font-medium">{institute.established_year}</p>
                        </div>
                      </div>
                    )}

                    {/* Address */}
                    <div className="flex items-start gap-2 text-sm">
                      <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-gray-500 text-xs">Address</p>
                        <p className="text-gray-700 break-words">{institute.address}</p>
                      </div>
                    </div>

                    {/* Contact Info */}
                    <div className="grid grid-cols-1 gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-gray-500 text-xs">Phone</p>
                          <p className="font-medium">{institute.phone_number}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Mail className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-gray-500 text-xs">Email</p>
                          <p className="text-skoolhaus-blue break-all">{institute.email}</p>
                        </div>
                      </div>
                    </div>

                    {/* Website */}
                    {institute.website && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-gray-400">🌐</span>
                        <div>
                          <p className="text-gray-500 text-xs">Website</p>
                          <a href={institute.website.startsWith('http') ? institute.website : `https://${institute.website}`} target="_blank" rel="noopener noreferrer" className="text-skoolhaus-blue break-all">
                            {institute.website}
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Created/Updated By */}
                    <div className="grid grid-cols-2 gap-4 text-xs text-gray-500 pt-2 border-t border-gray-200">
                      <div>
                        <p>Created: {new Date(institute.created_at).toLocaleDateString()}</p>
                        {institute.created_by_name && (
                          <p>By: {institute.created_by_name}</p>
                        )}
                      </div>
                      <div>
                        <p>Updated: {new Date(institute.updated_at).toLocaleDateString()}</p>
                        {institute.updated_by_name && (
                          <p>By: {institute.updated_by_name}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Institute Dialog Component
interface InstituteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  institute: Institute | null;
  onSave: (data: Partial<Institute>) => void;
}

function InstituteDialog({ open, onOpenChange, institute, onSave }: InstituteDialogProps) {

  // All hooks must be at the top level
  const [formData, setFormData] = useState({
    name: "",
    type: 0,
    address: "",
    phone_number: "",
    email: "",
    status: 1,
    website: "",
    established_year: new Date().getFullYear(),
    logo: "",
    logoFile: undefined as File | undefined,
    removeLogo: false,
    modules: [] as string[]
  });
  const [yearPickerOpen, setYearPickerOpen] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; phone_number?: string }>({});
  // Modules list (starts with dummy; will update from API when dialog opens)
  const [availableModules, setAvailableModules] = useState<{ id: string; name: string }[]>([
    { id: "1", name: "Institute Management" },
    { id: "2", name: "Role Management" },
    { id: "3", name: "Academic Year" },
    { id: "4", name: "Students" },
    { id: "5", name: "Teachers" },
    { id: "6", name: "Classes" },
    { id: "7", name: "Sections" },
    { id: "8", name: "Subjects" },
  ]);

  // Year options for year-only picker
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 200 }, (_, i) => currentYear - i); // last 200 years

  // Fetch modules when dialog opens; log the response for now
  useEffect(() => {
    if (!open) return;
    const fetchModules = async () => {
      try {
        const list = await allModules();
        const mapped = list
          .filter((m) => m.kind === 'switchable')
          .map((m) => ({ id: m.key, name: m.name?.en || m.key }));
        if (mapped.length) setAvailableModules(mapped);
      } catch (err) {
        console.error('Failed to fetch modules:', err);
      }
    };
    fetchModules();
  }, [open]);

  useEffect(() => {
    if (institute) {
      setFormData({
        name: institute.name,
        type: institute.type,
        address: institute.address,
        phone_number: institute.phone_number,
        email: institute.email,
        status: institute.status,
        website: institute.website || "",
        established_year: institute.established_year || new Date().getFullYear(),
        logo: institute.logo || "",
        logoFile: undefined,
        removeLogo: false,
        modules: institute.modules || []
      });
    } else {
      setFormData({
        name: "",
        type: 0,
        address: "",
        phone_number: "",
        email: "",
        status: 1,
        website: "",
        established_year: new Date().getFullYear(),
        logo: "",
        logoFile: undefined,
        removeLogo: false,
        modules: []
      });
    }
  }, [institute]);

  // Convert uploaded image to base64 and set in formData.logo
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      toast.error("Choose a PNG or JPEG image for the logo");
      e.target.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      toast.error("The logo can be up to 1 MB");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData(prev => ({ ...prev, logo: reader.result as string, logoFile: file, removeLogo: false }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    const newErrors: { email?: string; phone_number?: string } = {};
    if (!formData.name.trim()) {
      toast.error("Institute name is required");
      return;
    }
    // Required validations
    const email = formData.email?.trim() || "";
    const phone = formData.phone_number?.trim() || "";
    if (!email) {
      newErrors.email = "Email is required";
      toast.error("Email is required");
    }
    if (!phone) {
      newErrors.phone_number = "Phone is required";
      toast.error("Phone is required");
    }
    // Email format (basic RFC5322-friendly)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
    if (email && !emailRegex.test(email)) newErrors.email = "Enter a valid email address";
    // Phone: 10-15 digits, allow +, spaces, hyphens, parentheses
    const digits = phone.replace(/[^0-9]/g, "");
    if (phone && (digits.length < 10 || digits.length > 15)) {
      newErrors.phone_number = "Enter a valid phone number (10-15 digits)";
    }
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;
    // Prepare modules as comma-separated IDs string for backend
    const modulesCsv = (formData.modules || []).join(',');
    console.log('Submitting modules CSV:', modulesCsv);
    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="w-5 h-5" />
            {institute ? "Edit Institute" : "Add New Institute"}
          </DialogTitle>
          <DialogDescription>
            {institute ? "Update the institute information" : "Add a new educational institute to your system"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Institute Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter institute name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="type">Institute Type</Label>
              <Select value={formData.type.toString()} onValueChange={(value) => setFormData(prev => ({ ...prev, type: value === "1" ? 1 : 0 }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">School</SelectItem>
                  <SelectItem value="1">College/University</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="established_year">Established Year</Label>
              <div className="space-y-2">
                <Popover open={yearPickerOpen} onOpenChange={setYearPickerOpen}>
                  <PopoverTrigger asChild>
                    <Button id="established_year" variant="outline" className="w-full justify-start">
                      <CalendarIcon className="w-4 h-4 mr-2" />
                      {formData.established_year || 'Select year'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-56">
                    <div className="max-h-64 overflow-auto">
                      <div className="p-2 grid grid-cols-3 gap-2">
                        {years.map((year) => (
                          <button
                            key={year}
                            type="button"
                            className={`text-sm px-2 py-1 rounded border ${formData.established_year === year
                                ? 'bg-skoolhaus-blue text-white border-skoolhaus-blue'
                                : 'bg-white hover:bg-gray-50 border-gray-200'
                              }`}
                            onClick={() => {
                              setFormData(prev => ({ ...prev, established_year: year }));
                              setYearPickerOpen(false);
                            }}
                          >
                            {year}
                          </button>
                        ))}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              value={formData.address}
              onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
              placeholder="Enter complete address"
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label htmlFor="phone_number">Phone *</Label>
              <Input
                id="phone_number"
                value={formData.phone_number}
                onChange={(e) => setFormData(prev => ({ ...prev, phone_number: e.target.value }))}
                placeholder="+1 (555) 123-4567"
                aria-invalid={!!errors.phone_number}
              />
              {errors.phone_number && (
                <p className="text-xs text-red-600">{errors.phone_number}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                placeholder="info@institute.edu"
                aria-invalid={!!errors.email}
              />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              value={formData.website}
              onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
              placeholder="www.example.com"
            />

            <div className="space-y-2 mt-2">
              <Label>Modules</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableModules.map(m => {
                  const checked = formData.modules.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center gap-2 p-2 rounded border">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => {
                          setFormData(prev => ({
                            ...prev,
                            modules: val ? [...prev.modules, m.id] : prev.modules.filter(id => id !== m.id)
                          }));
                        }}
                      />
                      <span className="text-sm text-gray-700">{m.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <Label htmlFor="logo">School Logo</Label>
            <p className="text-xs text-gray-500 -mt-1">Shown in the app, on the sign-in page, receipts and report cards. PNG or JPEG, up to 1 MB.</p>
            <Input
              id="logo"
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleLogoUpload}
            />
            {formData.logo && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={imageSrc(formData.logo)}
                  alt="Logo preview"
                  className="w-16 h-16 rounded border object-contain bg-white"
                />
                <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={() => setFormData(prev => ({ ...prev, logo: "", logoFile: undefined, removeLogo: true }))}>
                  Remove logo
                </Button>
              </div>
            )}

            <Label htmlFor="status">Status</Label>
            <div className="flex items-center space-x-3">
              <Switch
                checked={formData.status === 1}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, status: checked ? 1 : 0 }))}
              />
              <span className="text-sm text-gray-600">
                {formData.status === 1 ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSubmit} className="bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green text-white">
            <Save className="w-4 h-4 mr-2" />
            {institute ? "Update" : "Create"} Institute
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}