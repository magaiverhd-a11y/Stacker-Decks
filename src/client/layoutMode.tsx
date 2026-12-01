import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

export type LayoutMode = 'pc' | 'phone';

interface LayoutModeContextValue {
  layoutMode: LayoutMode;
  isPhone: boolean;
  setLayoutMode: (mode: LayoutMode) => void;
  toggleLayoutMode: () => void;
}

const STORAGE_KEY = 'crownfall_layout_mode';

const LayoutModeContext = createContext<LayoutModeContextValue>({
  layoutMode: 'pc',
  isPhone: false,
  setLayoutMode: () => {},
  toggleLayoutMode: () => {},
});

function detectInitialLayout(): LayoutMode {
  if (typeof window === 'undefined') return 'pc';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'pc' || saved === 'phone') return saved;
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return window.innerWidth < 768 ? 'phone' : 'pc';
}

export function LayoutModeProvider({ children }: { children: ReactNode }) {
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(detectInitialLayout);

  const setLayoutMode = (mode: LayoutMode) => {
    setLayoutModeState(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors
    }
  };

  const toggleLayoutMode = () => {
    setLayoutMode(layoutMode === 'pc' ? 'phone' : 'pc');
  };

  useEffect(() => {
    document.documentElement.dataset.layoutMode = layoutMode;
  }, [layoutMode]);

  return (
    <LayoutModeContext.Provider
      value={{
        layoutMode,
        isPhone: layoutMode === 'phone',
        setLayoutMode,
        toggleLayoutMode,
      }}
    >
      {children}
    </LayoutModeContext.Provider>
  );
}

export function useLayoutMode(): LayoutModeContextValue {
  return useContext(LayoutModeContext);
}
