"use client";

import React from "react";
import { PackageCategory } from "@/types/product";

interface CategoryTabsProps {
  activeCategory: PackageCategory;
  onSelectCategory: (cat: PackageCategory) => void;
  productCounts?: Record<string, number>;
  // Menu Paket Akrab hanya pada menu XL, di antara Paket Bulanan dan Semua.
  showAkrabCategory?: boolean;
}

const CATEGORIES: { id: PackageCategory; label: string }[] = [
  { id: "Bulanan", label: "Paket Bulanan" },
  { id: "Akrab", label: "Paket Akrab" },
  { id: "Semua", label: "Semua" },
  { id: "Harian", label: "Harian" },
  { id: "Mingguan", label: "Mingguan" },
  { id: "Combo", label: "Combo" },
  { id: "Unlimited", label: "Unlimited" },
  { id: "Masa Aktif", label: "Masa Aktif" },
];

export default function CategoryTabs({
  activeCategory,
  onSelectCategory,
  productCounts,
  showAkrabCategory,
}: CategoryTabsProps) {
  const categories = CATEGORIES.filter(
    (cat) => cat.id !== "Akrab" || showAkrabCategory
  );
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
      {categories.map((cat) => {
        const isActive = activeCategory === cat.id;
        const count = productCounts?.[cat.id];
        return (
          <button
            key={cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-3 min-h-11 rounded-xl text-xs font-bold transition-all ${
              isActive
                ? "bg-[#17352B] text-[#FAF7F0] shadow-md shadow-black/10"
                : "bg-white border border-[#DDD5C4] text-[#5C6B62] hover:text-[#9C4A24] hover:border-[#DDD5C4]"
            }`}
          >
            <span>{cat.label}</span>
            {count !== undefined && (
              <span className={`text-[10px] px-1 py-0.5 rounded-md font-black ${
                isActive ? "bg-white/20 text-[#17352B]" : "bg-[#F3EDE0] text-[#4A5A52]"
              }`}>
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
