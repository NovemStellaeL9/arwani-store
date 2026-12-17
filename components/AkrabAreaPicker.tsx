"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { AkrabArea, AKRAB_AREAS } from "@/lib/quotaDetail";
import { AKRAB_REGENCIES, AkrabRegency } from "@/lib/akrabAreaData";

interface AkrabAreaPickerProps {
  value: AkrabArea | null;
  onChange: (area: AkrabArea | null) => void;
}

// Pemilih area nomor tujuan untuk cek kuota lokal Paket Akrab. Pengunjung
// bisa mengetik nama kabupaten/kota dan areanya terdeteksi otomatis dari
// dataset lib/akrabAreaData.ts, atau memilih Area 1-4 manual. Pilihan area
// diteruskan ke useAkrabArea (?area= + localStorage) seperti sebelumnya.
export default function AkrabAreaPicker({
  value,
  onChange,
}: AkrabAreaPickerProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AkrabRegency | null>(null);
  const [open, setOpen] = useState(false);

  const options: { label: string; area: AkrabArea | null }[] = [
    { label: "Semua Area", area: null },
    ...AKRAB_AREAS.map((area) => ({ label: `Area ${area}`, area })),
  ];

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

  const pickManual = (area: AkrabArea | null) => {
    setSelected(null);
    setQuery("");
    setOpen(false);
    onChange(area);
  };

  return (
    <div className="bg-[#0d1b30] border border-amber-400/25 rounded-2xl p-3 mb-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
        <MapPin className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
        Cek kuota Akrab sesuai kabupaten/kota nomor tujuan
      </p>

      <div className="relative mt-2">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Ketik nama kabupaten/kota, mis. Magetan"
          aria-label="Cari kabupaten atau kota nomor tujuan"
          className="w-full min-h-11 rounded-xl bg-white/5 border border-white/10 pl-9 pr-3 text-[12px] font-bold text-white placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        />
        {open && matches.length > 0 && (
          <ul
            aria-label="Hasil pencarian kabupaten/kota"
            className="absolute z-20 left-0 right-0 mt-1.5 rounded-xl border border-white/10 bg-[#0a1626] shadow-xl overflow-hidden"
          >
            {matches.map((r) => (
              <li key={`${r.name}-${r.province}`}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickRegency(r)}
                  className="w-full min-h-11 px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span className="text-[12px] font-bold text-white">
                    {r.name}
                    <span className="block text-[10px] font-normal text-slate-400">
                      {r.province}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-lg bg-amber-400/15 border border-amber-400/30 px-2 py-1 text-[10px] font-black text-amber-300">
                    Area {r.area}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        role="group"
        aria-label="Pilih area nomor tujuan"
        className="flex flex-wrap gap-1.5 mt-2"
      >
        {options.map((opt) => {
          const active = value === opt.area;
          return (
            <button
              key={opt.label}
              type="button"
              aria-pressed={active}
              onClick={() => pickManual(opt.area)}
              className={`min-h-11 px-3 rounded-xl text-[11px] font-black border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                active
                  ? "bg-amber-400 text-[#060e1c] border-amber-400"
                  : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-slate-400 mt-2" aria-live="polite">
        {selected
          ? `${selected.name}, ${selected.province} — Area ${selected.area}. Kartu Akrab menampilkan kuota lokal untuk area itu.`
          : value
            ? `Kartu Akrab menampilkan kuota lokal untuk Area ${value}.`
            : "Ketik kabupaten/kota atau pilih area untuk melihat kuota lokal persisnya di tiap kartu Akrab."}
      </p>
    </div>
  );
}
