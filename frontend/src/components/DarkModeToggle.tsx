import { Moon, Sun } from "lucide-react";

export function DarkModeToggle({ 
  isDarkMode, 
  onToggle 
}: { 
  isDarkMode: boolean; 
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`absolute right-[30px] top-[25px] h-[50px] w-[50px] rounded-full flex items-center justify-center cursor-pointer transition-all z-50 ${
        isDarkMode 
          ? 'bg-[#1a1a1a] hover:bg-[#262626] border-2 border-white' 
          : 'bg-white hover:bg-[#f8fafc] border-2 border-black'
      }`}
      aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDarkMode ? (
        <Sun className="h-6 w-6 text-white" />
      ) : (
        <Moon className="h-6 w-6 text-[#0a0a0a]" />
      )}
    </button>
  );
}