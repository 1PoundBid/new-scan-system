import { useEffect, useRef } from 'react';
import { useHoverHelp } from '../contexts/HoverHelpContext';

export function useHoverHelpElement(elementId: string, enabled: boolean = true) {
  const { isHoverHelpActive, currentHoveredElement, hoverProgress, registerHover, unregisterHover } = useHoverHelp();
  const elementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element || !isHoverHelpActive || !enabled) return;

    const handleMouseEnter = () => {
      registerHover(elementId, element);
    };

    const handleMouseLeave = () => {
      unregisterHover();
    };

    element.addEventListener('mouseenter', handleMouseEnter);
    element.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      element.removeEventListener('mouseenter', handleMouseEnter);
      element.removeEventListener('mouseleave', handleMouseLeave);
      unregisterHover();
    };
  }, [elementId, isHoverHelpActive, enabled, registerHover, unregisterHover]);

  const isHovered = currentHoveredElement === elementId;

  const getHoverStyles = () => {
    if (!isHoverHelpActive || !enabled) return {};

    if (isHovered) {
      return {
        outline: '2px solid rgba(59, 130, 246, 0.5)',
        outlineOffset: '2px',
        transition: 'outline 0.2s ease-in-out'
      };
    }

    return {};
  };

  const getProgressIndicatorStyles = () => {
    if (!isHovered || hoverProgress >= 100) return { display: 'none' };

    return {
      position: 'absolute' as const,
      bottom: '-4px',
      left: '0',
      width: `${hoverProgress}%`,
      height: '3px',
      backgroundColor: 'rgba(59, 130, 246, 0.8)',
      transition: 'width 0.05s linear',
      borderRadius: '2px',
      pointerEvents: 'none' as const
    };
  };

  return {
    elementRef,
    isHovered,
    hoverProgress,
    isHoverHelpActive,
    getHoverStyles,
    getProgressIndicatorStyles
  };
}
