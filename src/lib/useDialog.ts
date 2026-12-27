import React, { useLayoutEffect, useRef } from 'react';

export function useDialog(close: () => void, paused = false) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const overflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    node?.focus({preventScroll:true});
    return () => {
      document.body.style.overflow=overflow;
      previous?.focus({preventScroll:true});
    };
  }, []);
  return {
    ref, role: 'dialog', 'aria-modal': true, tabIndex: -1,
    onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
      if (paused || event.defaultPrevented) return;
      if (event.key === 'Escape') { event.stopPropagation(); close(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from((event.currentTarget as HTMLDivElement).querySelectorAll<HTMLElement>(
        'button:enabled,input:enabled,textarea:enabled,select:enabled,a[href],[tabindex="0"]'
      )).filter(el => el.tabIndex >= 0 && el.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey ? event.target === first || event.target === ref.current : event.target === last) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    },
  };
}
