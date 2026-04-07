import { ReactNode } from 'react';
import { useHelpTips } from '../contexts/HelpTipsContext';
import { usePageHelpTips } from '../hooks/usePageHelpTips';
import HelpTipBox from './HelpTipBox';

interface PageWithHelpTipsProps {
  children: ReactNode;
  pageName: string;
  enabled?: boolean;
}

export default function PageWithHelpTips({ children, pageName, enabled = true }: PageWithHelpTipsProps) {
  const { currentTip, dismissTip } = useHelpTips();
  usePageHelpTips(pageName, enabled);

  return (
    <>
      {children}
      {currentTip && (
        <HelpTipBox
          tipId={currentTip.id}
          title={currentTip.tip_title}
          content={currentTip.tip_content}
          position={currentTip.position}
          tipType={currentTip.tip_type}
          targetElement={currentTip.element_selector || undefined}
          onDismiss={(tipId) => dismissTip(tipId, false)}
          onDismissForever={(tipId) => dismissTip(tipId, true)}
        />
      )}
    </>
  );
}
