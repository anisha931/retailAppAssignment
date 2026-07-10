import React, { useMemo } from "react";
import { Upload, FileSpreadsheet, Download, RefreshCw, ChevronDown, Check, X } from "lucide-react";
import { FilterState, MergedRecord } from "../types";
import { sortWeeksChronologically } from "../utils";
import * as XLSX from "xlsx";

interface SidebarFiltersProps {
  mergedData: MergedRecord[];
  filterState: FilterState;
  setFilterState: React.Dispatch<React.SetStateAction<FilterState>>;
  salesFileName: string;
  masterFileName: string;
  onUploadSales: (file: File) => void;
  onUploadMaster: (file: File) => void;
  onReset: () => void;
}

export function SidebarFilters({
  mergedData,
  filterState,
  setFilterState,
  salesFileName,
  masterFileName,
  onUploadSales,
  onUploadMaster,
  onReset
}: SidebarFiltersProps) {

  // Dynamic Lists extracted from the current merged data
  const dimensions = useMemo(() => {
    const weeksSet = new Set<string>();
    const regionsSet = new Set<string>();
    const storesSet = new Set<string>();
    const citiesSet = new Set<string>();
    const formatsSet = new Set<string>();
    const categoriesSet = new Set<string>();

    mergedData.forEach((row) => {
      if (row.weekStartDate) weeksSet.add(row.weekStartDate);
      if (row.region) regionsSet.add(row.region);
      if (row.storeName) storesSet.add(row.storeName);
      if (row.city) citiesSet.add(row.city);
      if (row.storeFormat) formatsSet.add(row.storeFormat);
      if (row.productCategory) categoriesSet.add(row.productCategory);
    });

    return {
      weeks: sortWeeksChronologically(Array.from(weeksSet)),
      regions: Array.from(regionsSet).sort(),
      stores: Array.from(storesSet).sort(),
      cities: Array.from(citiesSet).sort(),
      formats: Array.from(formatsSet).sort(),
      categories: Array.from(categoriesSet).sort()
    };
  }, [mergedData]);

  // Handle individual filter toggle
  const toggleFilter = (dimension: keyof FilterState, option: string) => {
    setFilterState((prev) => {
      const current = prev[dimension] as string[];
      const exists = current.includes(option);
      let updated: string[];

      if (exists) {
        updated = current.filter((item) => item !== option);
      } else {
        updated = [...current, option];
      }

      return {
        ...prev,
        [dimension]: updated
      };
    });
  };

  // Select all or clear all options for a dimension
  const toggleAll = (dimension: keyof FilterState, options: string[], selectAll: boolean) => {
    setFilterState((prev) => ({
      ...prev,
      [dimension]: selectAll ? [...options] : []
    }));
  };

  // Generate templates to download
  const downloadTemplate = (type: "sales" | "master") => {
    let headers: string[] = [];
    let sampleRow: any = {};
    let filename = "";

    if (type === "sales") {
      headers = [
        "week_start_date",
        "region",
        "store_id",
        "store_name",
        "city",
        "store_format",
        "product_category",
        "footfall",
        "transactions",
        "units_sold",
        "gross_sales",
        "discount_amount",
        "net_sales",
        "sales_target",
        "inventory_on_hand",
        "stockouts",
        "returns_amount",
        "customer_rating",
        "marketing_spend"
      ];
      sampleRow = {
        "week_start_date": "18-05-2026",
        "region": "West",
        "store_id": "ST-1001",
        "store_name": "Seattle Supermarket (ST-1001)",
        "city": "Seattle",
        "store_format": "Supermarket",
        "product_category": "Electronics",
        "footfall": 490,
        "transactions": 350,
        "units_sold": 420,
        "gross_sales": 49200,
        "discount_amount": 4200,
        "net_sales": 45000,
        "sales_target": 40000,
        "inventory_on_hand": 45,
        "stockouts": 0,
        "returns_amount": 1200,
        "customer_rating": 4.5,
        "marketing_spend": 1800
      };
      filename = "retail_weekly_sales_template.xlsx";
    } else {
      headers = ["store_id", "store_name", "region", "city", "store_format"];
      sampleRow = {
        "store_id": "ST-1001",
        "store_name": "Seattle Supermarket (ST-1001)",
        "region": "West",
        "city": "Seattle",
        "store_format": "Supermarket"
      };
      filename = "store_master_template.xlsx";
    }

    const ws = XLSX.utils.json_to_sheet([sampleRow], { header: headers });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, filename);
  };

  return (
    <div className="bg-slate-900 text-slate-300 w-full lg:w-64 border-r border-slate-800 flex flex-col h-full overflow-y-auto shrink-0" id="sidebar-container">
      {/* Sidebar Header */}
      <div className="p-6 border-b border-slate-800 bg-slate-900">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white shadow-sm shadow-blue-500/20">R</div>
          <h1 className="text-white font-bold tracking-tight text-lg">RETAIL INTEL</h1>
        </div>
      </div>

      {/* Section 1: Data Integration */}
      <div className="p-5 border-b border-slate-800" id="sidebar-data-integration">
        <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 opacity-60 mb-3 flex items-center justify-between">
          <span>Data Sources</span>
          <span className="text-[9px] lowercase font-normal opacity-70">Excel / CSV</span>
        </h3>

        {/* Weekly Sales File Input */}
        <div className="mb-4">
          <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
            Weekly Sales (.xlsx)
          </label>
          <div className="relative group border border-dashed border-slate-700 hover:border-slate-500 rounded-lg p-3 bg-slate-950/80 transition-all duration-200 cursor-pointer text-center">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => e.target.files?.[0] && onUploadSales(e.target.files[0])}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            {salesFileName ? (
              <div className="flex flex-col items-center justify-center">
                <Check className="w-5 h-5 text-blue-500 mb-1" />
                <span className="text-xs text-white font-medium truncate max-w-full block px-1" title={salesFileName}>{salesFileName}</span>
                <span className="text-[9px] text-slate-500 font-medium mt-0.5">Loaded</span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Upload className="w-4 h-4 text-slate-500 mb-1 group-hover:text-blue-400 transition-colors" />
                <span className="text-[11px] text-slate-400 group-hover:text-slate-200">Upload sales dataset</span>
              </div>
            )}
          </div>
          <button
            onClick={() => downloadTemplate("sales")}
            className="mt-1.5 text-[10px] text-slate-500 hover:text-blue-400 flex items-center gap-1 font-medium transition-colors"
          >
            <Download className="w-3 h-3" /> Expected sales Excel template
          </button>
        </div>

        {/* Store Master File Input */}
        <div className="mb-4">
          <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
            Store Master (.xlsx)
          </label>
          <div className="relative group border border-dashed border-slate-700 hover:border-slate-500 rounded-lg p-3 bg-slate-950/80 transition-all duration-200 cursor-pointer text-center">
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => e.target.files?.[0] && onUploadMaster(e.target.files[0])}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            {masterFileName ? (
              <div className="flex flex-col items-center justify-center">
                <Check className="w-5 h-5 text-blue-500 mb-1" />
                <span className="text-xs text-white font-medium truncate max-w-full block px-1" title={masterFileName}>{masterFileName}</span>
                <span className="text-[9px] text-slate-500 font-medium mt-0.5">Loaded</span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <Upload className="w-4 h-4 text-slate-500 mb-1 group-hover:text-blue-400 transition-colors" />
                <span className="text-[11px] text-slate-400 group-hover:text-slate-200">Upload store master</span>
              </div>
            )}
          </div>
          <button
            onClick={() => downloadTemplate("master")}
            className="mt-1.5 text-[10px] text-slate-500 hover:text-blue-400 flex items-center gap-1 font-medium transition-colors"
          >
            <Download className="w-3 h-3" /> Expected master Excel template
          </button>
        </div>
      </div>

      {/* Section 2: Sidebar Filters */}
      <div className="p-5 flex-grow" id="sidebar-filters-section">
        <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 opacity-60 mb-4 flex items-center justify-between">
          <span>Filters</span>
          {mergedData.length > 0 && (
            <span className="text-[10px] lowercase text-blue-400 font-normal">
              {mergedData.length} rows active
            </span>
          )}
        </h3>

        {mergedData.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-slate-800 rounded-lg bg-slate-950/40">
            Upload weekly sales data to activate dynamic filter controls
          </div>
        ) : (
          <div className="space-y-4">
            {/* Week Filter */}
            <FilterCollapsible
              title="Week"
              options={dimensions.weeks}
              selected={filterState.weeks}
              onToggle={(opt) => toggleFilter("weeks", opt)}
              onSelectAll={(sel) => toggleAll("weeks", dimensions.weeks, sel)}
              id="filter-weeks"
            />

            {/* Region Filter */}
            <FilterCollapsible
              title="Region"
              options={dimensions.regions}
              selected={filterState.regions}
              onToggle={(opt) => toggleFilter("regions", opt)}
              onSelectAll={(sel) => toggleAll("regions", dimensions.regions, sel)}
              id="filter-regions"
            />

            {/* City Filter */}
            <FilterCollapsible
              title="City"
              options={dimensions.cities}
              selected={filterState.cities}
              onToggle={(opt) => toggleFilter("cities", opt)}
              onSelectAll={(sel) => toggleAll("cities", dimensions.cities, sel)}
              id="filter-cities"
            />

            {/* Store Filter */}
            <FilterCollapsible
              title="Store"
              options={dimensions.stores}
              selected={filterState.stores}
              onToggle={(opt) => toggleFilter("stores", opt)}
              onSelectAll={(sel) => toggleAll("stores", dimensions.stores, sel)}
              id="filter-stores"
            />

            {/* Store Format Filter */}
            <FilterCollapsible
              title="Store Format"
              options={dimensions.formats}
              selected={filterState.formats}
              onToggle={(opt) => toggleFilter("formats", opt)}
              onSelectAll={(sel) => toggleAll("formats", dimensions.formats, sel)}
              id="filter-formats"
            />

            {/* Category Filter */}
            <FilterCollapsible
              title="Category"
              options={dimensions.categories}
              selected={filterState.categories}
              onToggle={(opt) => toggleFilter("categories", opt)}
              onSelectAll={(sel) => toggleAll("categories", dimensions.categories, sel)}
              id="filter-categories"
            />
          </div>
        )}
      </div>

      {mergedData.length > 0 && (
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={onReset}
            className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold py-2.5 rounded-lg transition-colors border border-slate-700 flex items-center justify-center gap-1.5"
            id="sidebar-clear-btn"
          >
            <X className="w-3.5 h-3.5" /> Clear All Sources
          </button>
        </div>
      )}
    </div>
  );
}

// Collapsible Filter Helper Component
interface FilterCollapsibleProps {
  title: string;
  options: string[];
  selected: string[];
  onToggle: (option: string) => void;
  onSelectAll: (selectAll: boolean) => void;
  id: string;
}

function FilterCollapsible({ title, options, selected, onToggle, onSelectAll, id }: FilterCollapsibleProps) {
  const [open, setOpen] = React.useState(false);

  const headingText = useMemo(() => {
    if (selected.length === 0) return "Select...";
    if (selected.length === options.length) return "All";
    return `${selected.length} Selected`;
  }, [selected, options]);

  const hasSelections = selected.length > 0 && selected.length < options.length;
  const isAllSelected = selected.length === options.length;

  return (
    <div className="border border-slate-800 rounded-lg bg-slate-900 overflow-hidden" id={id}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full px-3 py-2.5 flex justify-between items-center hover:bg-slate-800 transition-colors text-left"
      >
        <span className="text-xs text-slate-300 font-medium">{title}</span>
        <div className="flex items-center gap-1.5">
          <span className={`text-xs ${isAllSelected ? "text-slate-400 font-normal" : selected.length > 0 ? "text-blue-400 font-semibold" : "text-slate-500"}`}>
            {headingText}
          </span>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>

      {open && (
        <div className="border-t border-slate-850 p-3 bg-slate-950/40 max-h-56 overflow-y-auto space-y-2">
          {/* Select All / Clear Row */}
          <div className="flex gap-2 justify-end text-[10px] font-semibold border-b border-slate-800/60 pb-1.5 mb-1.5">
            <button
              onClick={() => onSelectAll(true)}
              className="text-blue-400 hover:text-blue-300 uppercase transition-colors"
            >
              All
            </button>
            <span className="text-slate-700">|</span>
            <button
              onClick={() => onSelectAll(false)}
              className="text-slate-500 hover:text-slate-400 uppercase transition-colors"
            >
              None
            </button>
          </div>

          {/* Option Checkbox List */}
          <div className="space-y-1.5">
            {options.map((option) => {
              const isChecked = selected.includes(option);
              return (
                <label
                  key={option}
                  className="flex items-center gap-2 text-xs text-slate-300 hover:text-white cursor-pointer select-none font-medium"
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(option)}
                    className="rounded border-slate-700 text-blue-600 focus:ring-blue-500/50 bg-slate-900 w-3.5 h-3.5"
                  />
                  <span className="truncate" title={option}>{option}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
