"use client";
import { useEffect } from "react";

let installed: Promise<boolean> | undefined;

export function shellAvailable() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(false);
  installed ??= (async () => {
    try {
      const response = await fetch("/ordering-assets/manifest.json", { cache: "no-store" });
      if (!response.ok) return false;
      const { version } = await response.json();
      if (typeof version !== "string" || !/^[a-f0-9]{20}$/.test(version)) return false;
      const registration = await navigator.serviceWorker.register(`/ordering-sw.js?v=${version}`, {
        updateViaCache: "none",
      });
      if (registration.active) return true;
      return await Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4500)),
      ]);
    } catch {
      return false;
    }
  })().then((ok) => {
    if (!ok) installed = undefined;
    return ok;
  });
  return installed;
}

export function OfflineShell() {
  useEffect(() => {
    shellAvailable();
  }, []);
  return null;
}
