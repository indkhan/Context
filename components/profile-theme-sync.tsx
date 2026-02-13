"use client";

import { useUser } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import { useEffect, useRef } from "react";

type ThemePreference = "system" | "light" | "dark";

export function ProfileThemeSync() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { setTheme } = useTheme();
  const lastSyncedUser = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) {
      return;
    }

    const syncTheme = async () => {
      try {
        const response = await fetch("/api/profile", { cache: "no-store" });
        if (!response.ok) {
          return;
        }

        const data: { defaultTheme?: ThemePreference } = await response.json();
        if (data.defaultTheme) {
          setTheme(data.defaultTheme);
        }
      } catch (error) {
        console.error("Failed to sync profile theme", error);
      }
    };

    if (lastSyncedUser.current === user.id) {
      return;
    }

    void syncTheme();
    lastSyncedUser.current = user.id;
  }, [isLoaded, isSignedIn, setTheme, user]);

  return null;
}
