// =============================================================
// use-layout-shortcuts.ts — keyboard shortcuts for the room editor.
//
// Delete/Backspace, Escape, and Ctrl/Cmd+C/X/V/D/A over the current
// desk+furniture selection. Lifted out of RoomDesigner.tsx, which was
// carrying this effect plus its clipboard state inline; the clipboard is
// only ever read by these shortcuts, so it lives here now.
//
// Seating mode has no layout editing, so every shortcut no-ops there —
// the guard is inside the handler, not at the call site, because the
// listener must be registered before RoomDesigner's own early returns.
// =============================================================

import { useEffect, useState } from "react";
import { useAppStore } from "@/store/appStore";
import { cloneDeskWithFreshIds } from "@/lib/shapes";
import { cloneFurnitureWithFreshId } from "@/lib/furniture";
import type { Desk, Furniture, Room } from "@/types";

/** Pasted/duplicated items land this many px down-right of the original, so
 *  the copy is visibly distinct from what it was cloned from. */
const PASTE_OFFSET = 20;

interface Options {
  /** Current room, or undefined before it resolves. Shortcuts no-op until then. */
  room: Room | undefined;
  /** True in seating mode, where the layout is read-only. */
  seating: boolean;
  /** Layout lock — blocks every mutating shortcut, but still allows copy and select-all. */
  locked: boolean;
  selectedItemIds: string[];
  setSelectedItemIds: (ids: string[]) => void;
}

export function useLayoutShortcuts({
  room,
  seating,
  locked,
  selectedItemIds,
  setSelectedItemIds,
}: Options): void {
  const removeDesks = useAppStore((s) => s.removeDesks);
  const removeFurniture = useAppStore((s) => s.removeFurniture);
  const addRoomItems = useAppStore((s) => s.addRoomItems);
  const [clipboard, setClipboard] = useState<{ desks: Desk[]; furniture: Furniture[] }>({
    desks: [],
    furniture: [],
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const mod = e.ctrlKey || e.metaKey;
      // Layout-editing keyboard shortcuts only apply in the room editor.
      if (seating || !room) return;

      if ((e.key === "Backspace" || e.key === "Delete") && selectedItemIds.length > 0) {
        if (locked) return;
        e.preventDefault();
        const deskIds = room.desks.filter((d) => selectedItemIds.includes(d.id)).map((d) => d.id);
        const furnIds = (room.furniture ?? []).filter((f) => selectedItemIds.includes(f.id)).map((f) => f.id);
        if (deskIds.length) removeDesks(room.id, deskIds);
        if (furnIds.length) removeFurniture(room.id, furnIds);
        setSelectedItemIds([]);
      } else if (e.key === "Escape") {
        setSelectedItemIds([]);
      } else if (mod && e.key.toLowerCase() === "c" && selectedItemIds.length > 0) {
        e.preventDefault();
        const desks = room.desks.filter((d) => selectedItemIds.includes(d.id));
        const furniture = (room.furniture ?? []).filter((f) => selectedItemIds.includes(f.id));
        setClipboard({ desks, furniture });
      } else if (mod && e.key.toLowerCase() === "x" && selectedItemIds.length > 0) {
        if (locked) return;
        e.preventDefault();
        const desks = room.desks.filter((d) => selectedItemIds.includes(d.id));
        const furniture = (room.furniture ?? []).filter((f) => selectedItemIds.includes(f.id));
        setClipboard({ desks, furniture });
        if (desks.length) removeDesks(room.id, desks.map((d) => d.id));
        if (furniture.length) removeFurniture(room.id, furniture.map((f) => f.id));
        setSelectedItemIds([]);
      } else if (mod && e.key.toLowerCase() === "v" && (clipboard.desks.length || clipboard.furniture.length)) {
        if (locked) return;
        e.preventDefault();
        const newDesks = clipboard.desks.map((d) => cloneDeskWithFreshIds(d, PASTE_OFFSET, PASTE_OFFSET));
        const newFurn = clipboard.furniture.map((f) => cloneFurnitureWithFreshId(f, PASTE_OFFSET, PASTE_OFFSET));
        addRoomItems(room.id, newDesks, newFurn);
        setSelectedItemIds([...newDesks.map((d) => d.id), ...newFurn.map((f) => f.id)]);
        setClipboard({ desks: newDesks, furniture: newFurn });
      } else if (mod && e.key.toLowerCase() === "d" && selectedItemIds.length > 0) {
        if (locked) return;
        e.preventDefault();
        const desks = room.desks
          .filter((d) => selectedItemIds.includes(d.id))
          .map((d) => cloneDeskWithFreshIds(d, PASTE_OFFSET, PASTE_OFFSET));
        const furniture = (room.furniture ?? [])
          .filter((f) => selectedItemIds.includes(f.id))
          .map((f) => cloneFurnitureWithFreshId(f, PASTE_OFFSET, PASTE_OFFSET));
        addRoomItems(room.id, desks, furniture);
        setSelectedItemIds([...desks.map((d) => d.id), ...furniture.map((f) => f.id)]);
      } else if (mod && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setSelectedItemIds([
          ...room.desks.map((d) => d.id),
          ...(room.furniture ?? []).map((f) => f.id),
        ]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    selectedItemIds,
    seating,
    room,
    removeDesks,
    removeFurniture,
    addRoomItems,
    clipboard,
    locked,
    setSelectedItemIds,
  ]);
}
