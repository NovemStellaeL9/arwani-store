"use client";

import React from "react";
import { MapPin } from "lucide-react";
import { AkrabArea, AKRAB_AREAS } from "@/lib/quotaDetail";

interface AkrabAreaPickerProps {
  value: AkrabArea | null;
  onChange: (area: AkrabArea | null) => void;
}

// Pemilih area nomor tujuan untuk cek kuota lokal Paket Akrab. Kuota lokal
// memang berbeda di Area 1 sampai Area 4, jadi pengunjung memilih areanya
// dan kartu Akrab menampilkan angka persis untuk area itu.
export default function AkrabAreaPicker({
  value,
  onChange,
}: AkrabAreaPickerProps) {
  const options: { label: string; area: AkrabArea | null }[] = [
    { label: "Semua Area", area: null },
    ...AKRAB_AREAS.map((area) => ({ label: `Area ${area}`, area })),
  ];

  return (
    <div className="bg-[#0d1b30] border border-amber-400/25 rounded-2xl p-3 mb-2.5">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
        <MapPin className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
        Cek kuota Akrab sesuai area nomor tujuan
      </p>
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
              onClick={() => onChange(opt.area)}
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
      <p className="text-[10px] text-slate-400 mt-2">
        {value
          ? `Kartu Akrab menampilkan kuota lokal untuk Area ${value}.`
          : "Pilih area untuk melihat kuota lokal persisnya di tiap kartu Akrab."}
      </p>
    </div>
  );
}
