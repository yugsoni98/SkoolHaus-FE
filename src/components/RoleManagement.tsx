import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Shield, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Users,
  ChevronDown,
  ChevronRight,
  Save,
  X,
  Check,
  AlertCircle,
  Loader2
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Label } from "./ui/label";
import { Checkbox } from "./ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { toast } from "sonner";
import { Skeleton } from "./ui/skeleton";

interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  permissionCount?: number; // from API
  assignedUsers: number;
  isSystem: boolean;
  createdAt: string;
}

interface Permission {
  id: string;
  name: string;
  module: string;
  children?: Permission[];
}

// API-driven permission shapes
interface ApiSubModule { id: number; name: string; selected: boolean }
interface ApiModule { module_id: number; module_name: string; sub_modules: ApiSubModule[] }
interface PermissionModule { moduleId: number; moduleName: string; subModules: { id: number; name: string }[] }

// Static permission modules removed; will be populated when backend permissions API is integrated.
const mockRoles: Role[] = [];

interface RoleManagementProps {
  sub_modules?: any;
}

export default function RoleManagement({ sub_modules }: RoleManagementProps) {
  const baseUrl = (import.meta as any).env.VITE_API_BASE_URL;
  const [roles, setRoles] = useState<Role[]>(mockRoles);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [permissionModules, setPermissionModules] = useState<PermissionModule[]>([]);
  const [selectedSubmoduleIds, setSelectedSubmoduleIds] = useState<number[]>([]);
  const [permissionsLoading, setPermissionsLoading] = useState<boolean>(false);
  const [savingRole, setSavingRole] = useState<boolean>(false);

  // Derive role-level permissions from sub_modules
  const rolePerms = useMemo(() => {
    // Only trust specific role action IDs to avoid false positives (e.g., 'Add Role Permission')
    const defaults = { canAddRole: true, canViewRole: true, canEditRole: true, canDeleteRole: true };
    if (!Array.isArray(sub_modules) || sub_modules.length === 0) return defaults;
    const ids: number[] = sub_modules.map((m: any) => Number(m?.id)).filter((n: any) => Number.isFinite(n));
    return {
      canAddRole: ids.includes(5),
      canViewRole: ids.includes(6),
      canEditRole: ids.includes(7),
      canDeleteRole: ids.includes(8),
    };
  }, [sub_modules]);

  // Log sub-modules received from parent (Dashboard) for debugging
  useEffect(() => {
    if (sub_modules) {
      console.log('RoleManagement sub_modules from Dashboard:', sub_modules);
    }
  }, [sub_modules]);

  // Loader reusable to refresh list
  const loadRoles = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const token = localStorage.getItem("authToken");
      const res = await fetch(`${baseUrl}/institute/get_roles`, {
        headers: {
          accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || data?.message || "Failed to load roles");
      }
      if (Array.isArray(data?.roles)) {
        const mapped: Role[] = data.roles.map((r: any) => ({
          id: String(r.id),
          name: r.name || "Unnamed Role",
          description: r.description || "",
          permissions: [], // Permissions not provided in this endpoint
          permissionCount: r.permission_count ?? 0,
          assignedUsers: r.user_count ?? 0,
          isSystem: !!r.system_role,
          createdAt: new Date().toISOString().split('T')[0]
        }));
        setRoles(mapped);
      } else {
        setRoles([]);
      }
    } catch (err: any) {
      const msg = err?.message || "Error fetching roles";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Fetch roles from backend on mount
  useEffect(() => {
    loadRoles();
  }, [baseUrl]);

  // Filter roles based on search
  const filteredRoles = roles.filter(role =>
    role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    role.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddRole = () => {
    if (!rolePerms.canAddRole) {
      toast.error("You don't have permission to create roles");
      return;
    }
    setEditingRole(null);
    setIsDialogOpen(true);
    loadRolePermissions(null);
  };

  const handleEditRole = (role: Role) => {
    if (!rolePerms.canEditRole) {
      toast.error("You don't have permission to edit roles");
      return;
    }
    // System roles are editable (but not deletable)
    setEditingRole(role);
    setIsDialogOpen(true);
    loadRolePermissions(Number(role.id));
  };

  const handleDeleteClick = (id: string) => {
    if (!rolePerms.canDeleteRole) {
      toast.error("You don't have permission to delete roles");
      return;
    }
    const role = roles.find(r => r.id === id);
    if (role?.isSystem) {
      toast.error("Cannot delete system roles");
      return;
    }
    setDeleteConfirmId(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmId) return;
    const role = roles.find(r => r.id === deleteConfirmId);
    if (!role) {
      setDeleteConfirmId(null);
      return;
    }
    try {
      const token = localStorage.getItem("authToken");
      const res = await fetch(`${baseUrl}/institute/add_role`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          id: Number(role.id),
          name: role.name,
          description: role.description,
          permission: [],
          status: 0
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || data?.message || "Failed to delete role");
      toast.success(data?.message || "Role deleted successfully");
      await loadRoles();
    } catch (err: any) {
      toast.error(err?.message || "Error deleting role");
    } finally {
      setDeleteConfirmId(null);
    }
  };

  const handleSaveRole = async (roleData: Partial<Role>) => {
    if (savingRole) return;
    // Build permission payload grouped by module
    const permission = permissionModules.map(m => ({
      module_id: m.moduleId,
      sub_module_ids: m.subModules
        .filter(sm => selectedSubmoduleIds.includes(sm.id))
        .map(sm => sm.id)
    }));
    const payload = {
      id: editingRole ? Number(editingRole.id) : null,
      name: roleData.name || "",
      description: roleData.description || "",
      permission,
      status: 1
    };
    try {
      setSavingRole(true);
      const token = localStorage.getItem("authToken");
      const res = await fetch(`${baseUrl}/institute/add_role`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || data?.message || (editingRole ? "Failed to update role" : "Failed to create role"));
      toast.success(data?.message || (editingRole ? "Role updated successfully" : "Role created successfully"));
      setIsDialogOpen(false);
      await loadRoles();
    } catch (err: any) {
      toast.error(err?.message || "Error saving role");
    } finally {
      setSavingRole(false);
    }
  };

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev => 
      prev.includes(moduleId) 
        ? prev.filter(id => id !== moduleId)
        : [...prev, moduleId]
    );
  };

  const togglePermission = (subId: number) => {
    setSelectedSubmoduleIds(prev => prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]);
  };

  const toggleModulePermissions = (moduleId: number, checked: boolean) => {
    const mod = permissionModules.find(m => m.moduleId === moduleId);
    if (!mod) return;
    const subIds = mod.subModules.map(s => s.id);
    setSelectedSubmoduleIds(prev => checked ? [...new Set([...prev, ...subIds])] : prev.filter(id => !subIds.includes(id)));
  };

  const isModuleChecked = (moduleId: number) => {
    const mod = permissionModules.find(m => m.moduleId === moduleId);
    if (!mod) return false;
    return mod.subModules.some(s => selectedSubmoduleIds.includes(s.id));
  };

  const isModulePartiallyChecked = (moduleId: number) => {
    const mod = permissionModules.find(m => m.moduleId === moduleId);
    if (!mod) return false;
    const checked = mod.subModules.filter(s => selectedSubmoduleIds.includes(s.id)).length;
    return checked > 0 && checked < mod.subModules.length;
  };

  async function loadRolePermissions(roleId: number | null) {
    try {
      setPermissionsLoading(true);
      setPermissionModules([]);
      setSelectedSubmoduleIds([]);
      const token = localStorage.getItem("authToken");
      const res = await fetch(`${baseUrl}/institute/get_role_permissions`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ role_id: roleId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || data?.message || "Failed to load permissions");
      }
      const mods: PermissionModule[] = (data.all_modules || []).map((m: ApiModule) => ({
        moduleId: m.module_id,
        moduleName: m.module_name,
        subModules: (m.sub_modules || []).map(sm => ({ id: sm.id, name: sm.name }))
      }));
      const preselected: number[] = (data.all_modules || []).flatMap((m: ApiModule) => (m.sub_modules || []).filter(sm => sm.selected).map(sm => sm.id));
      setPermissionModules(mods);
      setSelectedSubmoduleIds(preselected);
    } catch (err: any) {
      toast.error(err?.message || "Error fetching permissions");
    } finally {
      setPermissionsLoading(false);
    }
  }

  return (
    <div className="p-4 lg:p-8 space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-2xl bg-gradient-to-br from-classhive-purple to-classhive-blue flex items-center justify-center">
              <Shield className="w-4 h-4 lg:w-6 lg:h-6 text-white" />
            </div>
            Role Management
          </h1>
          <p className="text-gray-600">
            Create and manage user roles with permissions
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <Input
            placeholder="Search roles..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-white"
          />
        </div>
      </div>

      {/* Roles Grid */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="hover:shadow-lg transition-all duration-300 bg-white">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 w-full">
                    <Skeleton className="w-10 h-10 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-40" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-10" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {!loading && loadError && roles.length === 0 && (
        <div className="text-center py-10 text-red-500 text-sm">{loadError}</div>
      )}
      {!loading && !rolePerms.canViewRole && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No permission to view roles</h3>
          <p className="text-gray-500">Please contact your administrator to request access.</p>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
  {!loading && rolePerms.canViewRole && filteredRoles.map((role) => (
          <motion.div
            key={role.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1 bg-white">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      role.isSystem 
                        ? 'bg-gradient-to-br from-red-500 to-red-600' 
                        : 'bg-gradient-to-br from-classhive-purple to-classhive-blue'
                    }`}>
                      <Shield className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{role.name}</CardTitle>
                      {role.isSystem && (
                        <Badge variant="secondary" className="text-xs mt-1">
                          System Role
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600 line-clamp-2">{role.description}</p>
                
                 <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-1 text-gray-500">
                    <Users className="w-4 h-4" />
                    {role.assignedUsers} users
                  </div>
                  <div className="flex items-center gap-1 text-gray-500">
                    <Shield className="w-4 h-4" />
                     {typeof role.permissionCount === 'number' ? role.permissionCount : (role.permissions.includes('*') ? 'All' : role.permissions.length)} permissions
                  </div>
                </div>

                 <div className="flex gap-2">
                   {rolePerms.canEditRole && (
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleEditRole(role)}
                       className="flex-1"
                     >
                       <Edit className="w-4 h-4 mr-1" />
                       Edit
                     </Button>
                   )}
                   {rolePerms.canDeleteRole && !role.isSystem && (
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleDeleteClick(role.id)}
                       className="text-red-500 hover:text-red-600"
                     >
                       <Trash2 className="w-4 h-4" />
                     </Button>
                   )}
                 </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Empty State */}
      {rolePerms.canViewRole && filteredRoles.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No roles found</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm ? "Try adjusting your search terms" : "Get started by creating your first role"}
          </p>
          {!searchTerm && rolePerms.canAddRole && (
            <Button
              onClick={handleAddRole}
              className="bg-gradient-to-r from-classhive-purple to-classhive-blue text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Role
            </Button>
          )}
        </div>
      )}

      {/* Floating Action Button */}
  {rolePerms.canAddRole && (
  <motion.div
        className="fixed bottom-6 right-6 z-50"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 20 }}
      >
        <Button
          onClick={handleAddRole}
          size="lg"
          className="w-14 h-14 rounded-full bg-gradient-to-r from-classhive-purple to-classhive-blue hover:from-classhive-purple/90 hover:to-classhive-blue/90 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110"
        >
          <Plus className="w-6 h-6" />
        </Button>
  </motion.div>
  )}

      {/* Role Form Dialog */}
      <RoleDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        role={editingRole}
        selectedSubmoduleIds={selectedSubmoduleIds}
        permissionModules={permissionModules}
        expandedModules={expandedModules}
        onToggleModule={toggleModule}
        onTogglePermission={togglePermission}
        onToggleModulePermissions={toggleModulePermissions}
        isModuleChecked={isModuleChecked}
        isModulePartiallyChecked={isModulePartiallyChecked}
        loadingPermissions={permissionsLoading}
  savingRole={savingRole}
        onSave={handleSaveRole}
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
              Are you sure you want to delete this role? This action cannot be undone and may affect users with this role.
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

// Role Dialog Component
interface RoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role | null;
  selectedSubmoduleIds: number[];
  permissionModules: PermissionModule[];
  expandedModules: string[];
  onToggleModule: (moduleId: string) => void;
  onTogglePermission: (subId: number) => void;
  onToggleModulePermissions: (moduleId: number, checked: boolean) => void;
  isModuleChecked: (moduleId: number) => boolean;
  isModulePartiallyChecked: (moduleId: number) => boolean;
  loadingPermissions: boolean;
  savingRole: boolean;
  onSave: (data: Partial<Role>) => void;
}

function RoleDialog({
  open,
  onOpenChange,
  role,
  selectedSubmoduleIds,
  permissionModules,
  expandedModules,
  onToggleModule,
  onTogglePermission,
  onToggleModulePermissions,
  isModuleChecked,
  isModulePartiallyChecked,
  loadingPermissions,
  savingRole,
  onSave
}: RoleDialogProps) {
  const [formData, setFormData] = useState({
    name: "",
    description: ""
  });

  useEffect(() => {
    if (role) {
      setFormData({
        name: role.name,
        description: role.description
      });
    } else {
      setFormData({
        name: "",
        description: ""
      });
    }
  }, [role]);

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast.error("Role name is required");
      return;
    }
  // Skip permission validation if no permission modules loaded
  if (permissionModules.length > 0 && selectedSubmoduleIds.length === 0) {
      toast.error("Please select at least one permission");
      return;
    }
    onSave(formData);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            {role ? "Edit Role" : "Create New Role"}
          </DialogTitle>
          <DialogDescription>
            {role ? "Modify role permissions and details" : "Create a new role with custom permissions for your users"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="roleName">Role Name *</Label>
              <Input
                id="roleName"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter role name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description *</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter role description"
              />
            </div>
          </div>

          {/* Permissions */}
          <div className="space-y-4">
            <Label>Permissions *</Label>
            <Card className="p-4 max-h-96 overflow-y-auto">
              <div className="space-y-3">
                {loadingPermissions && (
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="space-y-2">
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-4 w-4 rounded-sm" />
                          <Skeleton className="h-4 w-48" />
                        </div>
                        <div className="ml-8 space-y-2">
                          {Array.from({ length: 3 }).map((_, j) => (
                            <div key={j} className="flex items-center gap-3">
                              <Skeleton className="h-4 w-4 rounded-sm" />
                              <Skeleton className="h-4 w-40" />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!loadingPermissions && permissionModules.length === 0 && (
                  <div className="text-sm text-gray-500 italic">No permissions available.</div>
                )}
                {!loadingPermissions && permissionModules.map((module) => (
                  <div key={module.moduleId} className="space-y-2">
                    {/* Module Header */}
                    <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                      <Checkbox
                        checked={isModuleChecked(module.moduleId)}
                        onCheckedChange={(checked) => onToggleModulePermissions(module.moduleId, checked as boolean)}
                        className={isModulePartiallyChecked(module.moduleId) ? "data-[state=checked]:bg-yellow-500" : ""}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onToggleModule(String(module.moduleId))}
                        className="flex items-center gap-2 flex-1 justify-start p-0 h-auto"
                      >
                        {expandedModules.includes(String(module.moduleId)) ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                        <span className="font-medium">{module.moduleName}</span>
                      </Button>
                    </div>

                    {/* Module Children */}
                    <AnimatePresence>
                      {expandedModules.includes(String(module.moduleId)) && module.subModules && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="ml-8 space-y-2"
                        >
                          {module.subModules.map((permission) => (
                            <div key={permission.id} className="flex items-center gap-3 p-2 rounded hover:bg-gray-50">
                              <Checkbox
                                checked={selectedSubmoduleIds.includes(permission.id)}
                                onCheckedChange={() => onTogglePermission(permission.id)}
                              />
                              <span className="text-sm">{permission.name}</span>
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        <div className="flex gap-3 justify-end border-t pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={savingRole} className="bg-gradient-to-r from-classhive-purple to-classhive-blue text-white disabled:opacity-70">
            {savingRole ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {role ? "Update" : "Create"} Role
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}