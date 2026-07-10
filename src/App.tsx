import React, { useState, useMemo, useEffect } from "react";
import { Download, RefreshCw, Sparkles, Database, ShieldCheck, Clock, FileSpreadsheet } from "lucide-react";
import { SidebarFilters } from "./components/SidebarFilters";
import { KPICards } from "./components/KPICards";
import { ChartsView } from "./components/ChartsView";
import { LeaderboardView } from "./components/LeaderboardView";
import { InsightsView } from "./components/InsightsView";
import { WeeklySalesRow, StoreMasterRow, FilterState, MergedRecord } from "./types";
import { parseWeeklySales, parseStoreMaster, calculateKPIStats, mergeDatasets, sortWeeksChronologically } from "./utils";
import * as XLSX from "xlsx";

export default function App() {
  // Retail Sales and Store Master states
  const [salesData, setSalesData] = useState<WeeklySalesRow[]>([]);
  const [masterData, setMasterData] = useState<StoreMasterRow[]>([]);
  const [salesFileName, setSalesFileName] = useState<string>("");
  const [masterFileName, setMasterFileName] = useState<string>("");

  // Filter selection states
  const [filterState, setFilterState] = useState<FilterState>({
    weeks: [],
    regions: [],
    stores: [],
    cities: [],
    formats: [],
    categories: []
  });

  const initializeFilters = (sales: WeeklySalesRow[], master: StoreMasterRow[]) => {
    const merged = mergeDatasets(sales, master);
    
    const weeks = sortWeeksChronologically(Array.from(new Set(merged.map((r) => r.weekStartDate))));
    const regions = Array.from(new Set(merged.map((r) => r.region))).sort();
    const stores = Array.from(new Set(merged.map((r) => r.storeName))).sort();
    const cities = Array.from(new Set(merged.map((r) => r.city))).sort();
    const formats = Array.from(new Set(merged.map((r) => r.storeFormat))).sort();
    const categories = Array.from(new Set(merged.map((r) => r.productCategory))).sort();

    setFilterState({
      weeks,
      regions,
      stores,
      cities,
      formats,
      categories
    });
  };

  // Upload handlers
  const handleUploadSales = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(sheet);
        
        const parsed = parseWeeklySales(json);
        if (parsed.length === 0) {
          throw new Error("No valid weekly sales records found. Verify headers.");
        }
        setSalesData(parsed);
        setSalesFileName(file.name);

        // If master is already loaded or we can generate a fallback, initialize filters
        initializeFilters(parsed, masterData.length > 0 ? masterData : []);
      } catch (err: any) {
        alert(`Failed to parse Weekly Sales Excel: ${err.message || "Please check spreadsheet format and column names."}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleUploadMaster = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array", cellDates: true });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(sheet);
        
        const parsed = parseStoreMaster(json);
        if (parsed.length === 0) {
          throw new Error("No valid store master records found. Verify headers.");
        }
        setMasterData(parsed);
        setMasterFileName(file.name);

        // Re-initialize filters with updated master
        if (salesData.length > 0) {
          initializeFilters(salesData, parsed);
        }
      } catch (err: any) {
        alert(`Failed to parse Store Master Excel: ${err.message || "Please check spreadsheet format."}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleReset = () => {
    setSalesData([]);
    setMasterData([]);
    setSalesFileName("");
    setMasterFileName("");
    setFilterState({
      weeks: [],
      regions: [],
      stores: [],
      cities: [],
      formats: [],
      categories: []
    });
  };

  // Fallback and merged records creation
  const mergedRecords = useMemo(() => {
    if (salesData.length === 0) return [];
    
    // Fail-safe: if no store master is uploaded, auto-generate standard outlets matching Sales Store IDs
    let activeMaster = masterData;
    if (masterData.length === 0) {
      const uniqueStoreIds = Array.from(new Set(salesData.map((s) => s.storeId)));
      activeMaster = uniqueStoreIds.map((id) => ({
        storeId: id,
        storeName: `Store Outlet (${id})`,
        region: "National",
        city: "Metropolis",
        storeFormat: "General Format"
      }));
    }

    return mergeDatasets(salesData, activeMaster);
  }, [salesData, masterData]);

  // Apply compound filter logic
  const filteredRecords = useMemo(() => {
    return mergedRecords.filter((row) => {
      const matchWeek = filterState.weeks.length === 0 || filterState.weeks.includes(row.weekStartDate);
      const matchRegion = filterState.regions.length === 0 || filterState.regions.includes(row.region);
      const matchStore = filterState.stores.length === 0 || filterState.stores.includes(row.storeName);
      const matchCity = filterState.cities.length === 0 || filterState.cities.includes(row.city);
      const matchFormat = filterState.formats.length === 0 || filterState.formats.includes(row.storeFormat);
      const matchCategory = filterState.categories.length === 0 || filterState.categories.includes(row.productCategory);
      return matchWeek && matchRegion && matchStore && matchCity && matchFormat && matchCategory;
    });
  }, [mergedRecords, filterState]);

  // Calculate dynamic statistics based on active filters
  const kpiStats = useMemo(() => {
    return calculateKPIStats(filteredRecords);
  }, [filteredRecords]);

  // Export filtered CSV function
  const exportFilteredCSV = () => {
    if (filteredRecords.length === 0) return;
    
    const headers = [
      "week_start_date", "region", "store_id", "store_name", "city", "store_format",
      "product_category", "footfall", "transactions", "units_sold", "gross_sales",
      "discount_amount", "net_sales", "sales_target", "inventory_on_hand", "stockouts",
      "returns_amount", "customer_rating", "marketing_spend"
    ];
    
    const rows = filteredRecords.map((row) => [
      row.weekStartDate, row.region, row.storeId, row.storeName, row.city, row.storeFormat,
      row.productCategory, row.footfall, row.transactions, row.unitsSold, row.grossSales,
      row.discountAmount, row.netSales, row.salesTarget, row.inventoryOnHand, row.stockouts,
      row.returnsAmount, row.customerRating, row.marketingSpend
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(r => r.map(val => typeof val === "string" && val.includes(",") ? `"${val}"` : val).join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `filtered_retail_intelligence_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
  };

  const currentUtcTime = "2026-07-08 07:14:36"; // Normalizing to active runtime clock

  return (
    <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-slate-50 font-sans" id="app-viewport-root">
      {/* Sidebar Section */}
      <SidebarFilters
        mergedData={mergedRecords}
        filterState={filterState}
        setFilterState={setFilterState}
        salesFileName={salesFileName}
        masterFileName={masterFileName}
        onUploadSales={handleUploadSales}
        onUploadMaster={handleUploadMaster}
        onReset={handleReset}
      />

      {/* Main Content Pane */}
      <div className="flex-grow h-full overflow-y-auto flex flex-col bg-slate-50 text-slate-800" id="main-content-pane">
        {/* Top Operational Header bar */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 shadow-sm" id="main-dashboard-header">
          <div className="flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 leading-tight">Sales Intelligence Dashboard</h2>
            </div>
            <p className="text-xs text-slate-500 leading-none mt-0.5">Automated visual financial diagnostic suite • {currentUtcTime} UTC</p>
          </div>

          <div className="flex items-center gap-3" id="header-meta-details">
            {filteredRecords.length > 0 && (
              <button
                onClick={exportFilteredCSV}
                className="flex items-center gap-2 text-sm font-medium border border-slate-200 rounded-md px-4 py-2 hover:bg-slate-50 transition-colors text-slate-700 bg-white cursor-pointer shadow-sm"
                id="export-csv-header-button"
              >
                <Download className="w-4 h-4 text-blue-600" /> 
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </header>

        {/* Dashboard Panels Scroll Area */}
        <div className="flex-grow p-6 overflow-y-auto space-y-6" id="dashboard-panels-container">
          {salesData.length === 0 ? (
            /* Upload Splash Area if Empty */
            <div className="h-full flex flex-col items-center justify-center py-12 px-6 text-center max-w-4xl mx-auto" id="empty-splash-view">
              <div className="p-4 bg-blue-50 rounded-full border border-blue-100 text-blue-600 mb-4">
                <FileSpreadsheet className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">Retail Intelligence Console</h2>
              <p className="text-sm text-slate-500 max-w-md mt-1.5 mb-8">
                Upload your business spreadsheets to instantly generate KPIs, multi-dimensional charts, and operational insights.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
                {/* Sales Upload Card */}
                <div className="border border-dashed border-slate-300 hover:border-blue-400 bg-white rounded-xl p-6 transition-all shadow-sm relative group flex flex-col items-center justify-between min-h-[180px]">
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => e.target.files?.[0] && handleUploadSales(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <div className="flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800">1. Weekly Sales Data</h3>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">Contains net sales, categories, regions, and store IDs.</p>
                  </div>
                  <div className="mt-4 w-full">
                    <span className="inline-block w-full bg-blue-50 group-hover:bg-blue-600 text-blue-600 group-hover:text-white text-[11px] font-bold py-2 rounded-lg transition-colors">
                      Select or Drag File
                    </span>
                  </div>
                </div>

                {/* Master Upload Card */}
                <div className="border border-dashed border-slate-300 hover:border-blue-400 bg-white rounded-xl p-6 transition-all shadow-sm relative group flex flex-col items-center justify-between min-h-[180px]">
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => e.target.files?.[0] && handleUploadMaster(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <div className="flex flex-col items-center text-center">
                    <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                      <Database className="w-5 h-5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800">2. Store Master (Optional)</h3>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">Adds regional and location dimensions to sales records.</p>
                  </div>
                  <div className="mt-4 w-full">
                    {masterFileName ? (
                      <span className="inline-block w-full bg-emerald-50 text-emerald-700 text-[11px] font-bold py-2 rounded-lg truncate px-2">
                        ✓ {masterFileName}
                      </span>
                    ) : (
                      <span className="inline-block w-full bg-slate-50 group-hover:bg-slate-700 text-slate-600 group-hover:text-white text-[11px] font-bold py-2 rounded-lg transition-colors">
                        Select or Drag File
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Main Loaded Dashboard Grid */
            <div id="loaded-dashboard-layout" className="space-y-6">
              {/* KPI metrics cards display */}
              <KPICards stats={kpiStats} />

              {/* Main Charts View */}
              <ChartsView data={filteredRecords} />

              {/* Store Leaderboard & Stockout Risks indicators */}
              <LeaderboardView data={filteredRecords} />

              {/* Offline-First Executive Business Analyst */}
              <InsightsView data={filteredRecords} stats={kpiStats} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
