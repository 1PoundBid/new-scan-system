import { ReactNode, useRef, useEffect } from 'react';
import { useHoverHelpElement } from '../hooks/useHoverHelpElement';

interface HoverHelpWrapperProps {
  helpId: string;
  children: ReactNode;
  className?: string;
  enabled?: boolean;
}

export default function HoverHelpWrapper({ helpId, children, className = '', enabled = true }: HoverHelpWrapperProps) {
  const { elementRef, isHovered, hoverProgress, isHoverHelpActive, getHoverStyles, getProgressIndicatorStyles } = useHoverHelpElement(helpId, enabled);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (wrapperRef.current) {
      elementRef.current = wrapperRef.current;
    }
  }, [elementRef]);

  return (
    <div
      ref={wrapperRef}
      className={`relative ${className}`}
      style={getHoverStyles()}
      data-help-id={helpId}
    >
      {children}
      {isHoverHelpActive && isHovered && hoverProgress < 100 && (
        <div style={getProgressIndicatorStyles()} />
      )}
    </div>
  );
}
