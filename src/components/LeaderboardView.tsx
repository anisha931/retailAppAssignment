import React, { useMemo } from "react";
import { AlertTriangle, TrendingUp, CheckCircle, ArrowDown } from "lucide-react";
import { MergedRecord, StockoutRiskRow } from "../types";

interface LeaderboardViewProps {
  data: MergedRecord[];
}

export function LeaderboardView({ data }: LeaderboardViewProps) {
  // Aggregate data by Store
  const storeLeaderboard = useMemo(() => {
    const storeMap = new Map<string, { storeId: string; storeName: string; region: string; city: string; sales: number; target: number }>();

    data.forEach((row) => {
      const key = row.storeId;
      const existing = storeMap.get(key) || {
        storeId: row.storeId,
        storeName: row.storeName,
        region: row.region,
        city: row.city,
        sales: 0,
        target: 0
      };
      existing.sales += row.netSales;
      existing.target += row.salesTarget;
      storeMap.set(key, existing);
    });

    return Array.from(storeMap.values())
      .map((item) => {
        const achievementRate = item.target > 0 ? (item.sales / item.target) * 100 : 0;
        return { ...item, achievementRate };
      })
      .sort((a, b) => b.sales - a.sales); // Sort by Sales descending
  }, [data]);

  // Extract Stockout Risk Items
  const stockoutRisks = useMemo(() => {
    // Filter rows with inventoryOnHand <= 20 AND stockouts >= 1
    const criticalRows: StockoutRiskRow[] = [];

    data.forEach((row) => {
      if (row.inventoryOnHand <= 20 && row.stockouts >= 1) {
        let riskLevel: 'High' | 'Medium' | 'Low' = 'Medium';
        if (row.inventoryOnHand <= 10 && row.stockouts >= 3) {
          riskLevel = 'High';
        } else if (row.inventoryOnHand > 15) {
          riskLevel = 'Low';
        }

        criticalRows.push({
          storeName: row.storeName,
          region: row.region,
          productCategory: row.productCategory,
          stockLevel: row.inventoryOnHand,
          demandScore: row.stockouts,
          riskLevel
        });
      }
    });

    // Sort by Stockouts desc, then InventoryOnHand asc
    return criticalRows
      .sort((a, b) => b.demandScore - a.demandScore || a.stockLevel - b.stockLevel)
      .slice(0, 8); // Top 8 critical risks
  }, [data]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6" id="leaderboard-risks-grid">
      {/* Store Leaderboard */}
      <div id="store-leaderboard-card" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-1">
            <h4 className="text-sm font-bold text-slate-900">Store Performance Leaderboard</h4>
            <span className="text-xs bg-blue-50 text-blue-600 font-semibold px-2 py-0.5 rounded flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" /> Sales Ranking
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">Detailed ranking and target achievement metrics per retail outlet</p>
        </div>

        <div className="overflow-x-auto" id="leaderboard-table-scroll-container">
          {storeLeaderboard.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No data selected</div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-2 w-12 text-center">Rank</th>
                  <th className="py-2.5 px-2">Store Outlet</th>
                  <th className="py-2.5 px-2 text-right">Net Sales</th>
                  <th className="py-2.5 px-2 text-right">Target</th>
                  <th className="py-2.5 px-2 text-center w-24">Achievement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {storeLeaderboard.slice(0, 6).map((store, index) => {
                  const rank = index + 1;
                  return (
                    <tr key={store.storeId} className="hover:bg-slate-50/50 transition-colors duration-150">
                      <td className="py-2.5 px-2 text-center font-bold">
                        {rank === 1 ? (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-100 text-amber-700 text-[10px]">🥇</span>
                        ) : rank === 2 ? (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[10px]">🥈</span>
                        ) : rank === 3 ? (
                          <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-orange-100 text-orange-700 text-[10px]">🥉</span>
                        ) : (
                          <span className="text-slate-400 font-semibold text-[10px]">{rank}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <p className="font-semibold text-slate-800">{store.storeName}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{store.region} Region</p>
                      </td>
                      <td className="py-2.5 px-2 text-right font-semibold text-slate-900">
                        {formatCurrency(store.sales)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-500">
                        {formatCurrency(store.target)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <span
                          className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded ${
                            store.achievementRate >= 100
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : store.achievementRate >= 80
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {store.achievementRate.toFixed(0)}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {storeLeaderboard.length > 6 && (
            <p className="text-[10px] text-slate-400 text-right mt-3 font-medium">
              Showing top 6 of {storeLeaderboard.length} stores
            </p>
          )}
        </div>
      </div>

      {/* Stockout Risk Indicator */}
      <div id="stockout-risks-card" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-1">
            <h4 className="text-sm font-bold text-slate-900">High-Risk Stockout Alerts</h4>
            <span className="text-xs bg-rose-50 text-rose-600 font-semibold px-2 py-0.5 rounded flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Demand Surge / Low Stock
            </span>
          </div>
          <p className="text-xs text-slate-500 mb-4">Critical store/category pairs where inventory is nearly exhausted during peak demand</p>
        </div>

        <div className="overflow-x-auto" id="stockout-table-scroll-container">
          {stockoutRisks.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
              No stockout risks detected in filtered selection
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-2">Store Outlet</th>
                  <th className="py-2.5 px-2">Product Category</th>
                  <th className="py-2.5 px-2 text-center">Inventory</th>
                  <th className="py-2.5 px-2 text-center">Stockouts</th>
                  <th className="py-2.5 px-2 text-center">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-slate-700">
                {stockoutRisks.map((risk, index) => (
                  <tr key={index} className="hover:bg-slate-50/50 transition-colors duration-150">
                    <td className="py-2.5 px-2 font-medium text-slate-800 truncate max-w-[140px]" title={risk.storeName}>
                      {risk.storeName}
                    </td>
                    <td className="py-2.5 px-2 font-medium">
                      <span className="text-slate-600">{risk.productCategory}</span>
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-rose-600">
                      {risk.stockLevel} units
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-slate-700">
                      {risk.demandScore} times
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded ${
                          risk.riskLevel === 'High'
                            ? "bg-rose-100 text-rose-700"
                            : risk.riskLevel === 'Medium'
                              ? "bg-amber-100 text-amber-700"
                              : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {risk.riskLevel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
