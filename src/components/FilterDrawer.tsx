import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Filter, X, Calendar, Search, RotateCcw, Check } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Switch } from "./ui/switch";
import { Badge } from "./ui/badge";
import { Separator } from "./ui/separator";

export interface FilterOption {
  key: string;
  label: string;
  type: 'text' | 'select' | 'date' | 'dateRange' | 'boolean';
  options?: { value: string; label: string }[];
  placeholder?: string;
}

export interface FilterValues {
  [key: string]: any;
}

interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (filters: FilterValues) => void;
  onReset: () => void;
  filterOptions: FilterOption[];
  currentFilters: FilterValues;
  title?: string;
}

export default function FilterDrawer({
  isOpen,
  onClose,
  onApply,
  onReset,
  filterOptions,
  currentFilters,
  title = "Filter Options"
}: FilterDrawerProps) {
  const [localFilters, setLocalFilters] = useState<FilterValues>(currentFilters);

  useEffect(() => {
    setLocalFilters(currentFilters);
  }, [currentFilters]);

  const handleFilterChange = (key: string, value: any) => {
    setLocalFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleApply = () => {
    onApply(localFilters);
    onClose();
  };

  const handleReset = () => {
    setLocalFilters({});
    onReset();
    onClose();
  };

  const getActiveFilterCount = () => {
    return Object.values(currentFilters).filter(value => 
      value !== null && value !== undefined && value !== '' && value !== false
    ).length;
  };

  const renderFilterField = (option: FilterOption) => {
    const value = localFilters[option.key];

    switch (option.type) {
      case 'text':
        return (
          <Input
            value={value || ''}
            onChange={(e) => handleFilterChange(option.key, e.target.value)}
            placeholder={option.placeholder || `Search ${option.label.toLowerCase()}...`}
            className="w-full"
          />
        );

      case 'select':
        return (
          <Select 
            value={value || 'all'} 
            onValueChange={(newValue) => handleFilterChange(option.key, newValue === 'all' ? '' : newValue)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={option.placeholder || `Select ${option.label.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {option.options?.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'date':
        return (
          <Input
            type="date"
            value={value || ''}
            onChange={(e) => handleFilterChange(option.key, e.target.value)}
            className="w-full"
          />
        );

      case 'dateRange':
        return (
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              value={value?.start || ''}
              onChange={(e) => handleFilterChange(option.key, { ...value, start: e.target.value })}
              placeholder="Start date"
              className="w-full"
            />
            <Input
              type="date"
              value={value?.end || ''}
              onChange={(e) => handleFilterChange(option.key, { ...value, end: e.target.value })}
              placeholder="End date"
              className="w-full"
            />
          </div>
        );

      case 'boolean':
        return (
          <div className="flex items-center space-x-2">
            <Switch
              checked={value || false}
              onCheckedChange={(checked) => handleFilterChange(option.key, checked)}
            />
            <span className="text-sm text-gray-600">
              {value ? 'Yes' : 'No'}
            </span>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Filter Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-xl z-50 overflow-y-auto"
          >
            <div className="flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-2xl bg-gradient-to-br from-classhive-orange to-classhive-blue flex items-center justify-center">
                    <Filter className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
                    {getActiveFilterCount() > 0 && (
                      <Badge variant="secondary" className="text-xs mt-1">
                        {getActiveFilterCount()} active filter{getActiveFilterCount() > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="w-8 h-8 p-0"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Filter Content */}
              <div className="flex-1 p-6 space-y-6">
                {filterOptions.map((option) => (
                  <motion.div
                    key={option.key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="space-y-2"
                  >
                    <Label htmlFor={option.key} className="text-sm font-medium text-gray-700">
                      {option.label}
                    </Label>
                    {renderFilterField(option)}
                  </motion.div>
                ))}

                {filterOptions.length === 0 && (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                      <Filter className="w-8 h-8 text-gray-400" />
                    </div>
                    <h3 className="text-gray-900 mb-2">No filters available</h3>
                    <p className="text-gray-500 text-sm">
                      No filter options have been configured for this view.
                    </p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-6 border-t border-gray-200 bg-gray-50">
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={handleReset}
                    className="flex-1"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Reset
                  </Button>
                  <Button
                    onClick={handleApply}
                    className="flex-1 bg-gradient-to-r from-classhive-orange to-classhive-blue text-white hover:from-classhive-orange/90 hover:to-classhive-blue/90"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    Apply Filters
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// Filter Button Component
interface FilterButtonProps {
  onClick: () => void;
  activeFilterCount: number;
  className?: string;
}

export function FilterButton({ onClick, activeFilterCount, className = "" }: FilterButtonProps) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      className={`relative ${className}`}
    >
      <Filter className="w-4 h-4 mr-2" />
      Filter
      {activeFilterCount > 0 && (
        <Badge 
          className="absolute -top-2 -right-2 w-5 h-5 p-0 flex items-center justify-center bg-classhive-orange text-white text-xs"
        >
          {activeFilterCount}
        </Badge>
      )}
    </Button>
  );
}