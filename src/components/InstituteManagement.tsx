import { getAccessToken } from "../lib/api/client";
import { useState, useEffect } from "react";
// ...existing code...
const BASE_URL = import.meta.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || "";
function getAuthToken() {
  return getAccessToken() || "";
}
import { motion, AnimatePresence } from "motion/react";
import { 
  Building2, 
  Plus, 
  Search, 
  Filter, 
  Edit, 
  Trash2, 
  Eye, 
  Users,
  Shield,
  ChevronDown,
  ChevronRight,
  Save,
  X,
  Check,
  AlertCircle,
  MapPin,
  Phone,
  Mail,
  Calendar
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Switch } from "./ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Checkbox } from "./ui/checkbox";
import { toast } from "sonner@2.0.3";

interface Institute {
  id: string;
  name: string;
  code: string;
  type: 'School' | 'College';
  address: string;
  phone: string;
  email: string;
  academicYear: string;
  status: 'Active' | 'Inactive';
  createdAt: string;
}

interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[];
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




export default function InstituteManagement() {
  const [activeTab, setActiveTab] = useState("institutes");
  const [institutes, setInstitutes] = useState<Institute[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [isInstituteDialogOpen, setIsInstituteDialogOpen] = useState(false);
  const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false);
  const [editingInstitute, setEditingInstitute] = useState<Institute | null>(null);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  // Filter institutes based on search and status
  const filteredInstitutes = institutes.filter(institute => {
    const matchesSearch = institute.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         institute.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === "all" || institute.status.toLowerCase() === filterStatus;
    return matchesSearch && matchesStatus;
  });

  // Filter roles based on search
  const filteredRoles = roles.filter(role =>
    role.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    role.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddInstitute = () => {
    setEditingInstitute(null);
    setIsInstituteDialogOpen(true);
  };

  const handleEditInstitute = (institute: Institute) => {
    setEditingInstitute(institute);
    setIsInstituteDialogOpen(true);
  };

  const handleDeleteInstitute = (id: string) => {
    setInstitutes(prev => prev.filter(inst => inst.id !== id));
    toast.success("Institute deleted successfully");
  };

  const handleSaveInstitute = (instituteData: Partial<Institute>) => {
    if (editingInstitute) {
      // Update existing institute
      setInstitutes(prev => prev.map(inst => 
        inst.id === editingInstitute.id 
          ? { ...inst, ...instituteData }
          : inst
      ));
      toast.success("Institute updated successfully");
    } else {
      // Add new institute
      const newInstitute: Institute = {
        id: Date.now().toString(),
        name: instituteData.name || "",
        code: instituteData.code || "",
        type: instituteData.type || "School",
        address: instituteData.address || "",
        phone: instituteData.phone || "",
        email: instituteData.email || "",
        academicYear: instituteData.academicYear || "2024-25",
        status: instituteData.status || "Active",
        createdAt: new Date().toISOString().split('T')[0]
      };
      setInstitutes(prev => [...prev, newInstitute]);
      toast.success("Institute added successfully");
    }
    setIsInstituteDialogOpen(false);
  };

  const handleAddRole = () => {
    setEditingRole(null);
    setSelectedPermissions([]);
    setIsRoleDialogOpen(true);
  };

  const handleEditRole = (role: Role) => {
    setEditingRole(role);
    setSelectedPermissions(role.permissions);
    setIsRoleDialogOpen(true);
  };

  const handleDeleteRole = (id: string) => {
    const role = roles.find(r => r.id === id);
    if (role?.isSystem) {
      toast.error("Cannot delete system roles");
      return;
    }
    setRoles(prev => prev.filter(role => role.id !== id));
    toast.success("Role deleted successfully");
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
    setIsRoleDialogOpen(false);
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
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-gray-900 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-skoolhaus-blue to-skoolhaus-green flex items-center justify-center">
              <Building2 className="w-6 h-6 text-white" />
            </div>
            Institute Management
          </h1>
          <p className="text-gray-600 mt-2">
            Manage institutes and role-based permissions
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 lg:w-96">
          <TabsTrigger value="institutes" className="flex items-center gap-2">
            <Building2 className="w-4 h-4" />
            Institute CRUD
          </TabsTrigger>
          <TabsTrigger value="roles" className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Role Management
          </TabsTrigger>
        </TabsList>

        {/* Institute Management Tab */}
        <TabsContent value="institutes" className="space-y-6">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              {/* Search */}
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search institutes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Filter */}
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-40">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Add Button */}
            <Button 
              onClick={handleAddInstitute}
              className="bg-gradient-to-r from-skoolhaus-blue to-skoolhaus-green hover:from-skoolhaus-blue/90 hover:to-skoolhaus-green/90 text-white px-6"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New Institute
            </Button>
          </div>

          {/* Institutes Table */}
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50/50 border-b border-gray-200/50">
                    <tr>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Institute</th>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Code</th>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Type</th>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Academic Year</th>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Status</th>
                      <th className="text-left py-4 px-6 font-medium text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200/50">
                    {filteredInstitutes.map((institute) => (
                      <motion.tr
                        key={institute.id}
                        className="hover:bg-gray-50/50 transition-colors"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <td className="py-4 px-6">
                          <div>
                            <div className="font-medium text-gray-900">{institute.name}</div>
                            <div className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                              <Mail className="w-3 h-3" />
                              {institute.email}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">
                            {institute.code}
                          </span>
                        </td>
                        <td className="py-4 px-6">
                          <Badge variant={institute.type === 'School' ? 'default' : 'secondary'}>
                            {institute.type}
                          </Badge>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-1 text-sm text-gray-600">
                            <Calendar className="w-3 h-3" />
                            {institute.academicYear}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <Badge variant={institute.status === 'Active' ? 'default' : 'secondary'}>
                            {institute.status}
                          </Badge>
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditInstitute(institute)}
                              className="text-skoolhaus-blue hover:text-skoolhaus-blue/80"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteInstitute(institute.id)}
                              className="text-red-500 hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Role Management Tab */}
        <TabsContent value="roles" className="space-y-6">
          {/* Controls */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              {/* Search */}
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search roles..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            {/* Add Button */}
            <Button 
              onClick={handleAddRole}
              className="bg-gradient-to-r from-skoolhaus-purple to-skoolhaus-blue hover:from-skoolhaus-purple/90 hover:to-skoolhaus-blue/90 text-white px-6"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Role
            </Button>
          </div>

          {/* Roles Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredRoles.map((role) => (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          role.isSystem 
                            ? 'bg-gradient-to-br from-red-500 to-red-600' 
                            : 'bg-gradient-to-br from-skoolhaus-purple to-skoolhaus-blue'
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
                    <p className="text-sm text-gray-600">{role.description}</p>
                    
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1 text-gray-500">
                        <Users className="w-4 h-4" />
                        {role.assignedUsers} users
                      </div>
                      <div className="flex items-center gap-1 text-gray-500">
                        <Shield className="w-4 h-4" />
                        {role.permissions.includes('*') ? 'All' : role.permissions.length} permissions
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditRole(role)}
                        disabled={role.isSystem}
                        className="flex-1"
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteRole(role.id)}
                        disabled={role.isSystem}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Institute Dialog */}
      <InstituteDialog
        open={isInstituteDialogOpen}
        onOpenChange={setIsInstituteDialogOpen}
        institute={editingInstitute}
        onSave={handleSaveInstitute}
      />

      {/* Role Dialog */}
      <RoleDialog
        open={isRoleDialogOpen}
        onOpenChange={setIsRoleDialogOpen}
        role={editingRole}
        selectedPermissions={selectedPermissions}
        onPermissionChange={setSelectedPermissions}
        permissionModules={permissionModules}
        expandedModules={expandedModules}
        onToggleModule={toggleModule}
        onTogglePermission={togglePermission}
        onToggleModulePermissions={toggleModulePermissions}
        isModuleChecked={isModuleChecked}
        isModulePartiallyChecked={isModulePartiallyChecked}
        onSave={handleSaveRole}
      />
    </div>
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
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    type: "School" as const,
    address: "",
    phone: "",
    email: "",
    academicYear: "2024-25",
    status: "Active" as const
  });

  useEffect(() => {
    if (institute) {
      setFormData({
        name: institute.name,
        code: institute.code,
        type: institute.type,
        address: institute.address,
        phone: institute.phone,
        email: institute.email,
        academicYear: institute.academicYear,
        status: institute.status
      });
    } else {
      setFormData({
        name: "",
        code: "",
        type: "School",
        address: "",
        phone: "",
        email: "",
        academicYear: "2024-25",
        status: "Active"
      });
    }
  }, [institute]);

  const handleSubmit = () => {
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
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="name">Institute Name</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Enter institute name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="code">Institute Code</Label>
            <Input
              id="code"
              value={formData.code}
              onChange={(e) => setFormData(prev => ({ ...prev, code: e.target.value }))}
              placeholder="e.g., GIS001"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Institute Type</Label>
            <Select value={formData.type} onValueChange={(value: "School" | "College") => setFormData(prev => ({ ...prev, type: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="School">School</SelectItem>
                <SelectItem value="College">College</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="academicYear">Academic Year</Label>
            <Select value={formData.academicYear} onValueChange={(value) => setFormData(prev => ({ ...prev, academicYear: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2024-25">2024-25</SelectItem>
                <SelectItem value="2025-26">2025-26</SelectItem>
                <SelectItem value="2026-27">2026-27</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2 space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              value={formData.address}
              onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
              placeholder="Enter complete address"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              placeholder="+1 (555) 123-4567"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              placeholder="info@institute.edu"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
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

        <div className="flex gap-3 justify-end">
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

// Role Dialog Component
interface RoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role | null;
  selectedPermissions: string[];
  onPermissionChange: (permissions: string[]) => void;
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
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="roleName">Role Name</Label>
              <Input
                id="roleName"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter role name"
                disabled={role?.isSystem}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Enter role description"
                disabled={role?.isSystem}
              />
            </div>
          </div>

          {/* Permissions */}
          {!role?.isSystem && (
            <div className="space-y-4">
              <Label>Permissions</Label>
              <Card className="p-4">
                <div className="space-y-3">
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
          )}

          {role?.isSystem && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-yellow-800">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">System Role</span>
              </div>
              <p className="text-sm text-yellow-700 mt-1">
                System roles cannot be modified. They have predefined permissions.
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-3 justify-end border-t pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          {!role?.isSystem && (
            <Button onClick={handleSubmit} className="bg-gradient-to-r from-skoolhaus-purple to-skoolhaus-blue text-white">
              <Save className="w-4 h-4 mr-2" />
              {role ? "Update" : "Create"} Role
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}