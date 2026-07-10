import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";
import { MergedRecord } from "../types";

interface ChartsViewProps {
  data: MergedRecord[];
}

const CATEGORY_COLORS: { [key: string]: string } = {
  "Groceries": "#2563eb", // Blue 600
  "Electronics": "#1d4ed8", // Blue 700
  "Apparel": "#3b82f6", // Blue 500
  "Home & Kitchen": "#60a5fa", // Blue 400
  "Beauty": "#93c5fd" // Blue 300
};

const DEFAULT_COLORS = ["#2563eb", "#1d4ed8", "#3b82f6", "#60a5fa", "#93c5fd"];

export function ChartsView({ data }: ChartsViewProps) {
  // 1. Weekly Sales Trend Aggregation
  const weeklyTrendData = useMemo(() => {
    const weeklyMap = new Map<string, { week: string; sales: number; target: number }>();
    
    data.forEach((row) => {
      const existing = weeklyMap.get(row.weekStartDate) || { week: row.weekStartDate, sales: 0, target: 0 };
      existing.sales += row.netSales;
      existing.target += row.salesTarget;
      weeklyMap.set(row.weekStartDate, existing);
    });

    // Sort weeks chronologically
    const parseToTime = (dStr: string) => {
      if (!dStr) return 0;
      const ymd = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
      const dmy = dStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
      const parsed = Date.parse(dStr);
      return isNaN(parsed) ? 0 : parsed;
    };

    return Array.from(weeklyMap.values()).sort((a, b) => parseToTime(a.week) - parseToTime(b.week));
  }, [data]);

  // 2. Sales by Region Aggregation
  const regionalSalesData = useMemo(() => {
    const regionMap = new Map<string, { region: string; sales: number; target: number }>();

    data.forEach((row) => {
      const existing = regionMap.get(row.region) || { region: row.region, sales: 0, target: 0 };
      existing.sales += row.netSales;
      existing.target += row.salesTarget;
      regionMap.set(row.region, existing);
    });

    return Array.from(regionMap.values()).sort((a, b) => b.sales - a.sales);
  }, [data]);

  // 3. Category Performance Aggregation
  const categoryData = useMemo(() => {
    const categoryMap = new Map<string, { name: string; value: number }>();

    data.forEach((row) => {
      const existing = categoryMap.get(row.productCategory) || { name: row.productCategory, value: 0 };
      existing.value += row.netSales;
      categoryMap.set(row.productCategory, existing);
    });

    return Array.from(categoryMap.values()).sort((a, b) => b.value - a.value);
  }, [data]);

  const formatCurrencyTooltip = (value: any) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(Number(value));
  };

  const formatCurrencyAxis = (value: any) => {
    if (value >= 1000000) {
      return `$${(value / 1000000).toFixed(1)}M`;
    }
    if (value >= 1000) {
      return `$${(value / 1000).toFixed(0)}K`;
    }
    return `$${value}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6" id="charts-grid-container">
      {/* Weekly Sales Trend */}
      <div id="chart-weekly-trend-container" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm col-span-12 lg:col-span-8 flex flex-col justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Weekly Sales Trend</h4>
          <p className="text-xs text-slate-500 mb-4">Comparing Weekly Net Sales against Targets</p>
        </div>
        <div className="h-72 w-full" id="weekly-trend-chart-wrapper">
          {weeklyTrendData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-xs">No data selected</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyTrendData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="week" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} tickFormatter={formatCurrencyAxis} />
                <Tooltip formatter={formatCurrencyTooltip} contentStyle={{ background: "#ffffff", borderRadius: "6px", border: "1px solid #e2e8f0", fontSize: 11 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 5 }} />
                <Line type="monotone" dataKey="sales" name="Net Sales" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="target" name="Target" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Category Performance Donut */}
      <div id="chart-category-performance-container" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm col-span-12 lg:col-span-4 flex flex-col justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Category Performance</h4>
          <p className="text-xs text-slate-500 mb-4">Net Sales Distribution by Product Line</p>
        </div>
        <div className="h-56 w-full flex items-center justify-center relative" id="category-chart-wrapper">
          {categoryData.length === 0 ? (
            <div className="text-slate-400 text-xs">No data selected</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {categoryData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CATEGORY_COLORS[entry.name] || DEFAULT_COLORS[index % DEFAULT_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={formatCurrencyTooltip} contentStyle={{ background: "#ffffff", borderRadius: "6px", border: "1px solid #e2e8f0", fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
        
        {/* Category Legends */}
        <div className="grid grid-cols-2 gap-2 mt-2 text-[10px] font-medium text-slate-600" id="category-legends">
          {categoryData.slice(0, 4).map((cat, index) => {
            const color = CATEGORY_COLORS[cat.name] || DEFAULT_COLORS[index % DEFAULT_COLORS.length];
            return (
              <div key={cat.name} className="flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate" title={cat.name}>{cat.name}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sales by Region */}
      <div id="chart-regional-sales-container" className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm col-span-12 flex flex-col justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">Sales by Region</h4>
          <p className="text-xs text-slate-500 mb-4">Net Sales performance across active operational areas</p>
        </div>
        <div className="h-64 w-full" id="regional-sales-chart-wrapper">
          {regionalSalesData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-xs">No data selected</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalSalesData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="region" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} tickFormatter={formatCurrencyAxis} />
                <Tooltip formatter={formatCurrencyTooltip} contentStyle={{ background: "#ffffff", borderRadius: "6px", border: "1px solid #e2e8f0", fontSize: 11 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11, paddingTop: 5 }} />
                <Bar dataKey="sales" name="Net Sales" fill="#2563eb" radius={[3, 3, 0, 0]} maxBarSize={45} />
                <Bar dataKey="target" name="Target" fill="#cbd5e1" radius={[3, 3, 0, 0]} maxBarSize={45} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
