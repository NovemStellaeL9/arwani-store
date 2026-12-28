"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { AkrabArea } from "@/lib/quotaDetail";
import { AKRAB_REGENCIES, AkrabRegency } from "@/lib/akrabAreaData";

interface AkrabAreaPickerProps {
  value: AkrabArea | null;
  onChange: (area: AkrabArea | null) => void;
}

// Pemilih area nomor tujuan untuk cek kuota lokal Paket Akrab. Pengunjung
// mengetik nama kabupaten/kota dan areanya terdeteksi otomatis dari
// dataset lib/akrabAreaData.ts. Pilihan area
// diteruskan ke useAkrabArea (?area= + localStorage) seperti sebelumnya.
export default function AkrabAreaPicker({
  value,
  onChange,
}: AkrabAreaPickerProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AkrabRegency | null>(null);
  const [open, setOpen] = useState(false);


  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return AKRAB_REGENCIES.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.province.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [query]);

  const pickRegency = (regency: AkrabRegency) => {
    setSelected(regency);
    setQuery(regency.name);
    setOpen(false);
    onChange(regency.area);
  };


  return (
    <div className="bg-white border border-amber-400/25 rounded-2xl p-3 mb-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A5A52]">
        <MapPin className="w-3.5 h-3.5 text-[#9C4A24]" aria-hidden="true" />
        Cek kuota Akrab sesuai kabupaten/kota nomor tujuan
      </p>

      <div className="relative mt-2">
        <Search
          className="w-4 h-4 text-[#5C6B62] absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(null);
            if (!e.target.value.trim()) onChange(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Ketik nama kabupaten/kota, mis. Magetan"
          aria-label="Cari kabupaten atau kota nomor tujuan"
          className="w-full min-h-11 rounded-xl bg-[#F3EDE0] border border-[#DDD5C4] pl-9 pr-3 text-[12px] font-bold text-[#17352B] placeholder:text-[#5C6B62] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        />
        {open && matches.length > 0 && (
          <ul
            aria-label="Hasil pencarian kabupaten/kota"
            className="absolute z-20 left-0 right-0 mt-1.5 rounded-xl border border-[#DDD5C4] bg-[#FAF7F0]/90 shadow-xl overflow-hidden"
          >
            {matches.map((r) => (
              <li key={`${r.name}-${r.province}`}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickRegency(r)}
                  className="w-full min-h-11 px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F3EDE0] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span className="text-[12px] font-bold text-[#17352B]">
                    {r.name}
                    <span className="block text-[10px] font-normal text-[#5C6B62]">
                      {r.province}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-lg bg-[#B85C33]/10 border border-amber-400/30 px-2 py-1 text-[10px] font-black text-[#9C4A24]">
                    Area {r.area}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[10px] text-[#5C6B62] mt-2" aria-live="polite">
        {selected
          ? `${selected.name}, ${selected.province} — Area ${selected.area}. Kartu Akrab menampilkan kuota lokal untuk area itu.`
          : value
            ? "Kartu Akrab menampilkan kuota lokal sesuai kabupaten/kota terpilih."
            : "Ketik kabupaten/kota untuk melihat kuota lokal persisnya di tiap kartu Akrab."}
      </p>
    </div>
  );
}
