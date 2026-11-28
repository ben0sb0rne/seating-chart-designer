import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn";
import { exportStateToFile, readStateFromFile } from "@/lib/io";
import { useAppStore } from "@/store/appStore";
import ConfirmDialog from "@/components/ConfirmDialog";
import Icon from "@/components/Icon";
import {
  getPreference,
  getTheme,
  setPreference,
  setTheme,
  type SuiteTheme,
} from "@shared/storage.js";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const THEME_OPTIONS: SuiteTheme[] = ["auto", "light", "dark"];

/**
 * Suite-wide settings dialog. Mirrors the design and sections of the vanilla
 * shared/settings.js dialog used by the homepage / about / bingo, just rendered
 * via Radix so it gets proper focus management and keyboard handling.
 *
 * Shows Appearance, Sound and Data. Data is the backup file: export it, or
 * import one (this site's, the old suite's, or a legacy seating-chart-only
 * file; lib/io.ts reads all three).
 */
export default function SuiteSettingsDialog({ open, onOpenChange }: Props) {
  const [theme, setLocalTheme] = useState<SuiteTheme>(() => getTheme() as SuiteTheme);
  const [muted, setMuted] = useState<boolean>(() => !!getPreference("soundMuted", false));
  const [volume, setVolume] = useState<number>(() => getPreference("soundVolume", 0.6) as number);
  const fileInput = useRef<HTMLInputElement>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const replaceState = useAppStore((s) => s.replaceState);

  async function importBackup(file: File) {
    try {
      const result = await readStateFromFile(file);
      // A legacy file comes back as state to apply. The full format has
      // already been written to storage underneath the live store, so the
      // page has to reload before anything saves over it.
      // shortcut: legacy-file notes (result.warnings) are dropped, show them if such files turn up
      if (result.state) replaceState(result.state);
      // Land on the home screen: the class or room on screen may be gone.
      // replaceState changes the address without waking the router.
      window.history.replaceState(null, "", "#/");
      window.location.reload();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    }
  }

  // Re-sync from storage whenever the dialog opens (in case theme was changed
  // elsewhere — bingo's settings overlay, another tab, etc.).
  useEffect(() => {
    if (!open) return;
    setImportError(null);
    setLocalTheme(getTheme() as SuiteTheme);
    setMuted(!!getPreference("soundMuted", false));
    setVolume(getPreference("soundVolume", 0.6) as number);
  }, [open]);

  function pickTheme(next: SuiteTheme) {
    setTheme(next);
    setLocalTheme(next);
  }

  function toggleMute(next: boolean) {
    setPreference("soundMuted", next);
    setMuted(next);
  }

  function changeVolume(next: number) {
    setPreference("soundVolume", next);
    setVolume(next);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-full max-w-md -translate-x-1/2 -translate-y-1/2 flex-col",
            "rounded-md border border-ink/15 bg-paper text-ink shadow-lift focus:outline-none font-slab",
          )}
        >
          <div className="flex items-center justify-between gap-4 border-b border-ink/10 px-5 py-3">
            <Dialog.Title className="text-xs font-bold uppercase tracking-wider">
              Settings
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                className="rounded p-1 text-ink-muted hover:bg-ink/5 hover:text-ink"
                aria-label="Close"
              >
                <Icon name="x" size={16} />
              </button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
            {/* APPEARANCE */}
            <section className="mb-5">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-ink-muted">
                Appearance
              </h3>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label>Theme</label>
                <div className="inline-flex overflow-hidden rounded-md border border-ink/20">
                  {THEME_OPTIONS.map((t, i) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => pickTheme(t)}
                      className={cn(
                        "px-3 py-1 text-[11px] font-bold uppercase tracking-widest transition",
                        i < THEME_OPTIONS.length - 1 && "border-r border-ink/20",
                        t === theme
                          ? "bg-ink text-paper"
                          : "bg-transparent text-ink-muted hover:bg-ink/5 hover:text-ink",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* SOUND */}
            <section className="mb-2">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-ink-muted">
                Sound
              </h3>
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <label htmlFor="suite-mute">Mute all sounds</label>
                <input
                  id="suite-mute"
                  type="checkbox"
                  checked={muted}
                  onChange={(e) => toggleMute(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-accent-blue"
                />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label htmlFor="suite-volume">Volume</label>
                <input
                  id="suite-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  disabled={muted}
                  onChange={(e) => changeVolume(parseFloat(e.target.value))}
                  className="w-44 accent-accent-blue disabled:opacity-50"
                />
              </div>
            </section>

            {/* DATA */}
            <section className="mb-2 mt-5">
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-ink-muted">
                Data
              </h3>
              <p className="mb-3 text-xs text-ink-muted">
                Your classes and rooms are kept in this browser only. Export a backup file to
                keep a copy, or to move them to another computer.
              </p>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary" onClick={() => exportStateToFile()}>
                  Export backup
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => fileInput.current?.click()}
                >
                  Import backup…
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/json,.json"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = ""; // so picking the same file again still fires
                    if (!file) return;
                    setImportError(null);
                    setPendingFile(file);
                  }}
                />
              </div>
              {/* Its own background, like the designer's banners, so it reads
                  the same in light and dark. */}
              {importError && (
                <p
                  className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900"
                  role="alert"
                >
                  {importError}
                </p>
              )}
            </section>
          </div>

          <ConfirmDialog
            open={pendingFile !== null}
            onOpenChange={(o) => {
              if (!o) setPendingFile(null);
            }}
            title="Replace everything with this backup?"
            description={
              `"${pendingFile?.name}" will replace every class, room and saved arrangement ` +
              "in this browser. This cannot be undone."
            }
            confirmLabel="Replace"
            danger
            confirmOnEnter={false} // no undo survives the reload, so a stray Enter must not replace
            onConfirm={() => {
              if (pendingFile) void importBackup(pendingFile);
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
