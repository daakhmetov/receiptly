"use client";

import { useCallback, useEffect, useState } from "react";
import { EMPTY_DATA, type Data } from "./types.ts";

const KEY = "receiptly.data.v1";

function isData(v: unknown): v is Data {
  const d = v as Data;
  return !!d && d.version === 1 && Array.isArray(d.receipts) && typeof d.settings === "object" && typeof d.rules === "object";
}

function read(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isData(parsed)) return { ...EMPTY_DATA, ...parsed, settings: { ...EMPTY_DATA.settings, ...parsed.settings } };
    }
  } catch {
    /* corrupt or blocked storage */
  }
  return EMPTY_DATA;
}

/**
 * localStorage holds ~5 MB. Receipt thumbnails are the only big thing, so if a save
 * doesn't fit we drop thumbnails from older receipts and try again.
 */
function write(data: Data) {
  let d = data;
  for (const keep of [Infinity, 60, 20, 0]) {
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
      return;
    } catch {
      let n = 0;
      d = {
        ...d,
        receipts: [...d.receipts]
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((r) => (r.thumb && n++ >= keep ? { ...r, thumb: undefined } : r)),
      };
    }
  }
}

/** All app data, persisted to localStorage and kept in sync across tabs. */
export function useData() {
  const [data, setData] = useState<Data>(EMPTY_DATA);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage once on mount
    setData(read());
    setLoaded(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setData(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (loaded) write(data);
  }, [data, loaded]);

  const update = useCallback((fn: (d: Data) => Data) => setData(fn), []);
  return { data, loaded, update };
}
