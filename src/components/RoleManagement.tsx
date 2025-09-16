import { useState, useEffect } from "react";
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
  AlertCircle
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

// Static permission modules removed; will be populated when backend permissions API is integrated.
const mockRoles: Role[] = [];

export default function RoleManagement() {
  const baseUrl = (import.meta as any).env.VITE_API_BASE_URL;
  const [roles, setRoles] = useState<Role[]>(mockRoles);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [permissionModules, setPermissionModules] = useState<Permission[]>([]); // future fetch placeholder
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  // Fetch roles from backend on mount
  useEffect(() => {
    const fetchRoles = async () => {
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
    fetchRoles();
  }, [baseUrl]);

  // Filter roles based on search
  const filteredRoles = roles.filter(role =>
    role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    role.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddRole = () => {
    setEditingRole(null);
    setSelectedPermissions([]);
    setIsDialogOpen(true);
  };

  const handleEditRole = (role: Role) => {
    if (role.isSystem) {
      toast.error("System roles cannot be edited");
      return;
    }
    setEditingRole(role);
    setSelectedPermissions(role.permissions);
    setIsDialogOpen(true);
  };

  const handleDeleteClick = (id: string) => {
    const role = roles.find(r => r.id === id);
    if (role?.isSystem) {
      toast.error("Cannot delete system roles");
      return;
    }
    setDeleteConfirmId(id);
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmId) {
      setRoles(prev => prev.filter(role => role.id !== deleteConfirmId));
      toast.success("Role deleted successfully");
      setDeleteConfirmId(null);
    }
  };

  const handleSaveRole = (roleData: Partial<Role>) => {
    if (editingRole) {
      // Update existing role
      setRoles(prev => prev.map(role => 
        role.id === editingRole.id 
          ? { ...role, ...roleData, permissions: selectedPermissions }
          : role
      ));
      toast.success("Role updated successfully");
    } else {
      // Add new role
      const newRole: Role = {
        id: Date.now().toString(),
        name: roleData.name || "",
        description: roleData.description || "",
        permissions: selectedPermissions,
        assignedUsers: 0,
        isSystem: false,
        createdAt: new Date().toISOString().split('T')[0]
      };
      setRoles(prev => [...prev, newRole]);
      toast.success("Role created successfully");
    }
    setIsDialogOpen(false);
  };

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev => 
      prev.includes(moduleId) 
        ? prev.filter(id => id !== moduleId)
        : [...prev, moduleId]
    );
  };

  const togglePermission = (permissionId: string) => {
    setSelectedPermissions(prev => {
      if (prev.includes(permissionId)) {
        return prev.filter(id => id !== permissionId);
      } else {
        return [...prev, permissionId];
      }
    });
  };

  const toggleModulePermissions = (module: Permission, checked: boolean) => {
    const modulePermissions = [module.id];
    if (module.children) {
      modulePermissions.push(...module.children.map(child => child.id));
    }

    setSelectedPermissions(prev => {
      if (checked) {
        // Add all module permissions
        return [...new Set([...prev, ...modulePermissions])];
      } else {
        // Remove all module permissions
        return prev.filter(id => !modulePermissions.includes(id));
      }
    });
  };

  const isModuleChecked = (module: Permission) => {
    const modulePermissions = [module.id];
    if (module.children) {
      modulePermissions.push(...module.children.map(child => child.id));
    }
    return modulePermissions.some(id => selectedPermissions.includes(id));
  };

  const isModulePartiallyChecked = (module: Permission) => {
    if (!module.children) return false;
    const childPermissions = module.children.map(child => child.id);
    const checkedChildren = childPermissions.filter(id => selectedPermissions.includes(id));
    return checkedChildren.length > 0 && checkedChildren.length < childPermissions.length;
  };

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
        <div className="text-center py-10 text-gray-500">Loading roles...</div>
      )}
      {!loading && loadError && roles.length === 0 && (
        <div className="text-center py-10 text-red-500 text-sm">{loadError}</div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        {!loading && filteredRoles.map((role) => (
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

                 {!role.isSystem && (
                   <div className="flex gap-2">
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleEditRole(role)}
                       className="flex-1"
                     >
                       <Edit className="w-4 h-4 mr-1" />
                       Edit
                     </Button>
                     <Button
                       variant="outline"
                       size="sm"
                       onClick={() => handleDeleteClick(role.id)}
                       className="text-red-500 hover:text-red-600"
                     >
                       <Trash2 className="w-4 h-4" />
                     </Button>
                   </div>
                 )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Empty State */}
      {filteredRoles.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-gray-900 mb-2">No roles found</h3>
          <p className="text-gray-500 mb-6">
            {searchTerm ? "Try adjusting your search terms" : "Get started by creating your first role"}
          </p>
          {!searchTerm && (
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

      {/* Role Form Dialog */}
  <RoleDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        role={editingRole}
        selectedPermissions={selectedPermissions}
        permissionModules={permissionModules}
        expandedModules={expandedModules}
        onToggleModule={toggleModule}
        onTogglePermission={togglePermission}
        onToggleModulePermissions={toggleModulePermissions}
        isModuleChecked={isModuleChecked}
        isModulePartiallyChecked={isModulePartiallyChecked}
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
  selectedPermissions: string[];
  permissionModules: Permission[];
  expandedModules: string[];
  onToggleModule: (moduleId: string) => void;
  onTogglePermission: (permissionId: string) => void;
  onToggleModulePermissions: (module: Permission, checked: boolean) => void;
  isModuleChecked: (module: Permission) => boolean;
  isModulePartiallyChecked: (module: Permission) => boolean;
  onSave: (data: Partial<Role>) => void;
}

function RoleDialog({
  open,
  onOpenChange,
  role,
  selectedPermissions,
  permissionModules,
  expandedModules,
  onToggleModule,
  onTogglePermission,
  onToggleModulePermissions,
  isModuleChecked,
  isModulePartiallyChecked,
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
    if (permissionModules.length > 0 && selectedPermissions.length === 0) {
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
                {permissionModules.length === 0 && (
                  <div className="text-sm text-gray-500 italic">No permissions available yet.</div>
                )}
                {permissionModules.map((module) => (
                  <div key={module.id} className="space-y-2">
                    {/* Module Header */}
                    <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
                      <Checkbox
                        checked={isModuleChecked(module)}
                        onCheckedChange={(checked) => onToggleModulePermissions(module, checked as boolean)}
                        className={isModulePartiallyChecked(module) ? "data-[state=checked]:bg-yellow-500" : ""}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onToggleModule(module.id)}
                        className="flex items-center gap-2 flex-1 justify-start p-0 h-auto"
                      >
                        {expandedModules.includes(module.id) ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                        <span className="font-medium">{module.name}</span>
                      </Button>
                    </div>

                    {/* Module Children */}
                    <AnimatePresence>
                      {expandedModules.includes(module.id) && module.children && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                          className="ml-8 space-y-2"
                        >
                          {module.children.map((permission) => (
                            <div key={permission.id} className="flex items-center gap-3 p-2 rounded hover:bg-gray-50">
                              <Checkbox
                                checked={selectedPermissions.includes(permission.id)}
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
          <Button onClick={handleSubmit} className="bg-gradient-to-r from-classhive-purple to-classhive-blue text-white">
            <Save className="w-4 h-4 mr-2" />
            {role ? "Update" : "Create"} Role
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}