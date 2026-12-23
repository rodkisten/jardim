import { useCallback, useState } from "react";

import {
  createNavigationHistory,
  moveNavigation,
  visitNavigation,
  type NavigationEntry,
} from "./github-navigation-history";

export function useGitHubNavigationHistory() {
  const [history, setHistory] = useState(createNavigationHistory);

  const visit = useCallback((entry: NavigationEntry) => {
    setHistory((current) => visitNavigation(current, entry));
  }, []);

  const jump = useCallback((cursor: number) => {
    setHistory((current) => moveNavigation(current, cursor));
  }, []);

  return {
    history,
    visit,
    jump,
    canGoBack: history.cursor > 0,
    canGoForward:
      history.cursor >= 0 && history.cursor < history.entries.length - 1,
  };
}
