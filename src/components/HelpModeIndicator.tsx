import { Lightbulb } from 'lucide-react';
import { useHelpTips } from '../contexts/HelpTipsContext';

export default function HelpModeIndicator() {
  const { isEnabled } = useHelpTips();

  if (!isEnabled) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-pulse">
      <Lightbulb className="w-5 h-5" />
      <span className="text-sm font-semibold">Help Mode Active</span>
      <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
    </div>
  );
}
