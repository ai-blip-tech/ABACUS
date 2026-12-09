"use client";

import { createContext, useContext, useEffect } from "react";

export const AccountPlacementContext = createContext<(() => () => void) | null>(null);

export function useAccountPlacement(enabled = true) {
  const reserve = useContext(AccountPlacementContext);
  useEffect(() => {
    if (enabled && reserve) return reserve();
  }, [enabled, reserve]);
}

export function AccountEntryPresent() {
  useAccountPlacement();
  return null;
}
