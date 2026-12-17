"use client";

import { useCallback, useEffect, useState } from "react";
import { AkrabArea, AKRAB_AREAS } from "@/lib/quotaDetail";

const STORAGE_KEY = "arwani-store:akrab-area";

function parseArea(value: string | null): AkrabArea | null {
  const n = Number(value);
  return AKRAB_AREAS.includes(n as AkrabArea) ? (n as AkrabArea) : null;
}

// Pilihan area Akrab pengunjung: dibaca dari URL (?area=1..4) lebih dulu,
// lalu localStorage, dan setiap perubahan ditulis ke keduanya supaya bisa
// dibagikan lewat link dan tetap ingat saat kembali. Null berarti belum
// memilih, kartu menampilkan rentang kuota per area.
export function useAkrabArea() {
  const [akrabArea, setAkrabAreaState] = useState<AkrabArea | null>(null);

  useEffect(() => {
    const fromUrl = parseArea(
      new URLSearchParams(window.location.search).get("area")
    );
    const initial =
      fromUrl ?? parseArea(window.localStorage.getItem(STORAGE_KEY));
    if (initial) setAkrabAreaState(initial);
  }, []);

  const setAkrabArea = useCallback((area: AkrabArea | null) => {
    setAkrabAreaState(area);
    const url = new URL(window.location.href);
    if (area) {
      url.searchParams.set("area", String(area));
      window.localStorage.setItem(STORAGE_KEY, String(area));
    } else {
      url.searchParams.delete("area");
      window.localStorage.removeItem(STORAGE_KEY);
    }
    window.history.replaceState(null, "", url);
  }, []);

  return { akrabArea, setAkrabArea };
}
