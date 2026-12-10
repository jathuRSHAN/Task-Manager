import { invoke } from "@tauri-apps/api/core";
import { emitTo } from "@tauri-apps/api/event";
import { Window } from "@tauri-apps/api/window";
import type { ThemeMode } from "./types";

export const checkPaths = (paths: string[]) =>
  paths.length ? invoke<boolean[]>("check_paths", { paths }) : Promise.resolve([]);
export const openPath = (path: string) => invoke<void>("open_path", { path });
export const revealPath = (path: string) => invoke<void>("reveal_path", { path });

export const OPEN_TASK = "open-task";

/**
 * Native dialogs steal focus. The popup closes on blur, so it checks this
 * flag to stay open while a dialog it started is showing.
 */
export const modalState = { open: 0 };

export async function withModal<T>(fn: () => Promise<T> | T): Promise<T> {
  modalState.open++;
  try {
    return await fn();
  } finally {
    // Focus returns a moment after the dialog closes.
    setTimeout(() => modalState.open--, 250);
  }
}

export const confirmAction = (message: string) => withModal(() => window.confirm(message));

/** Shows the management window, optionally jumping to a task. */
export async function openMainWindow(taskId?: number) {
  const main = await Window.getByLabel("main");
  if (!main) return;
  await main.unminimize();
  await main.show();
  await main.setFocus();
  if (taskId != null) await emitTo("main", OPEN_TASK, { taskId });
}

export function applyTheme(mode: ThemeMode) {
  const dark =
    mode === "dark" ||
    (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function fileName(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

export function fileExt(path: string): string {
  const name = fileName(path);
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

/** Reads an image file and shrinks it to a small square data URL for storage. */
export function imageToDataUrl(file: File, size = 96): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext("2d")!;
        const s = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(canvas.toDataURL("image/png"));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
