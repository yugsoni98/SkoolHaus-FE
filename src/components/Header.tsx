import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ChevronDown, Settings, LogOut, Calendar } from "lucide-react";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import logoImage from 'figma:asset/8846fe07339637756c6807ce3f8a4a3c9f7dbf3e.png';

interface HeaderProps {
  currentUser: string;
  pageTitle?: string;
}

export default function Header({ currentUser, pageTitle = "Dashboard" }: HeaderProps) {
  const [selectedYear, setSelectedYear] = useState("2025-2026");
  const [showYearDropdown, setShowYearDropdown] = useState(false);

  const academicYears = [
    "2025-2026",
    "2024-2025", 
    "2023-2024",
    "2022-2023"
  ];

  const handleLogout = () => {
    // Handle logout logic here
  };

  const handleSettings = () => {
    // Handle settings logic here
  };

  return (
    <header className="fixed top-0 left-0 right-0 bg-white border-b border-border z-40 h-16">
      <div className="flex items-center justify-between h-full px-6">
        {/* Left - Logo */}
        <motion.div
          className="flex items-center space-x-4"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <motion.img 
            src={logoImage} 
            alt="ClassHive Logo" 
            className="h-10 w-auto animate-logo-bubble-pop animate-logo-gentle-glow cursor-pointer"
            style={{ background: 'transparent' }}
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 400 }}
          />
          
          {/* Page Title - Desktop only */}
          <div className="hidden md:block">
            <h1 className="text-classhive-navy">{pageTitle}</h1>
          </div>
        </motion.div>

        {/* Right - Academic Year & Settings */}
        <motion.div
          className="flex items-center space-x-4"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          {/* Academic Year Selector */}
          <div className="relative">
            <Button
              variant="outline"
              onClick={() => setShowYearDropdown(!showYearDropdown)}
              className="flex items-center space-x-2 bg-classhive-light-blue border-classhive-blue/20 text-classhive-navy hover:bg-classhive-blue hover:text-white transition-all duration-200"
            >
              <Calendar className="w-4 h-4" />
              <span className="font-mono text-sm hidden sm:inline">{selectedYear}</span>
              <span className="font-mono text-sm sm:hidden">AY</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showYearDropdown ? 'rotate-180' : ''}`} />
            </Button>

            <AnimatePresence>
              {showYearDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-full mt-2 right-0 w-40 bg-white border border-border rounded-lg shadow-lg overflow-hidden z-50"
                >
                  {academicYears.map((year) => (
                    <motion.button
                      key={year}
                      onClick={() => {
                        setSelectedYear(year);
                        setShowYearDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left font-mono text-sm hover:bg-classhive-light-blue transition-colors ${
                        year === selectedYear ? 'bg-classhive-light-blue text-classhive-blue' : 'text-gray-700'
                      }`}
                      whileHover={{ backgroundColor: '#dbeafe' }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {year}
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Settings & Logout Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="flex items-center space-x-2 border-classhive-blue/20 hover:bg-classhive-light-blue">
                <Settings className="w-4 h-4 text-classhive-blue" />
                <span className="hidden sm:inline text-classhive-navy">Settings</span>
                <ChevronDown className="w-4 h-4 text-classhive-blue" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-3 py-2 border-b border-border">
                <p className="text-sm text-classhive-dark-gray">Signed in as</p>
                <p className="text-sm font-medium text-classhive-navy">{currentUser}</p>
              </div>
              
              <DropdownMenuItem onClick={handleSettings} className="flex items-center space-x-2 cursor-pointer">
                <Settings className="w-4 h-4" />
                <span>Account Settings</span>
              </DropdownMenuItem>
              
              <DropdownMenuItem className="flex items-center space-x-2 cursor-pointer">
                <Settings className="w-4 h-4" />
                <span>System Settings</span>
              </DropdownMenuItem>
              
              <DropdownMenuSeparator />
              
              <DropdownMenuItem 
                onClick={handleLogout} 
                className="flex items-center space-x-2 cursor-pointer text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </motion.div>
      </div>

      {/* Click outside to close year dropdown */}
      {showYearDropdown && (
        <div 
          className="fixed inset-0 z-30" 
          onClick={() => setShowYearDropdown(false)}
        />
      )}
    </header>
  );
}