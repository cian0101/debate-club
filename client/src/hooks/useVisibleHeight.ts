import { useEffect, useState } from 'react';

/**
 * The height that is really visible. iOS lays the keyboard over the page without resizing it,
 * so CSS units alone would leave the message box hidden underneath.
 */
export function useVisibleHeight(): string {
  const [height, setHeight] = useState('100dvh');

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      if (viewport.scale !== 1) return; // zoomed in to read, not a keyboard
      setHeight(`${viewport.height}px`);
      window.scrollTo(0, 0); // undo iOS scrolling the page to reach the message box
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  return height;
}
