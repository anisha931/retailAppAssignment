import React from "react";
import { DollarSign, Target, TrendingUp, RefreshCw, Percent } from "lucide-react";
import { KPIStats } from "../types";

interface KPICardsProps {
  stats: KPIStats;
}

export function KPICards({ stats }: KPICardsProps) {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0
    }).format(val);
  };

  const formatPercentage = (val: number) => {
    return `${val.toFixed(1)}%`;
  };

  const cards = [
    {
      id: "net-sales",
      title: "Net Sales",
      value: formatCurrency(stats.netSales),
      sub: "Total filtered revenue",
      icon: DollarSign,
      color: "text-emerald-600 bg-emerald-50 border-emerald-100",
      progress: null
    },
    {
      id: "target-achievement",
      title: "Target Achievement",
      value: formatPercentage(stats.achievementRate),
      sub: `Goal: ${formatCurrency(stats.target)}`,
      icon: Target,
      color: stats.achievementRate >= 100 
        ? "text-purple-600 bg-purple-50 border-purple-100" 
        : stats.achievementRate >= 80 
          ? "text-indigo-600 bg-indigo-50 border-indigo-100" 
          : "text-amber-600 bg-amber-50 border-amber-100",
      progress: stats.achievementRate
    },
    {
      id: "atv",
      title: "Average Transaction Value",
      value: formatCurrency(stats.atv),
      sub: "Net Sales / Transactions",
      icon: TrendingUp,
      color: "text-blue-600 bg-blue-50 border-blue-100",
      progress: null
    },
    {
      id: "return-rate",
      title: "Return Rate",
      value: formatPercentage(stats.returnRate),
      sub: "Return Amount / Net Sales",
      icon: RefreshCw,
      color: stats.returnRate > 5 
        ? "text-rose-600 bg-rose-50 border-rose-100" 
        : "text-teal-600 bg-teal-50 border-teal-100",
      progress: null
    },
    {
      id: "discount-rate",
      title: "Discount Rate",
      value: formatPercentage(stats.discountRate),
      sub: "Discount Amount / Net Sales",
      icon: Percent,
      color: "text-amber-600 bg-amber-50 border-amber-100",
      progress: null
    }
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6" id="kpi-cards-grid">
      {cards.map((card) => {
        const IconComponent = card.icon;
        return (
          <div
            key={card.id}
            id={`kpi-card-${card.id}`}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between"
          >
            <div className="flex justify-between items-start mb-2">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{card.title}</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">{card.value}</h3>
              </div>
              <div className={`p-1.5 rounded-lg border text-slate-400 border-slate-200 bg-slate-50`}>
                <IconComponent className="w-4 h-4" />
              </div>
            </div>
            
            <div className="mt-2">
              {card.progress !== null && (
                <div className="w-full bg-slate-100 h-1.5 mt-2 rounded-full overflow-hidden mb-2">
                  <div
                    className="bg-blue-600 h-full rounded-full"
                    style={{ width: `${Math.min(card.progress, 100)}%` }}
                  />
                </div>
              )}
              {card.id === "net-sales" ? (
                <div className="text-xs text-emerald-600 font-medium flex items-center gap-1 mt-1">
                  <span>↑ 12.4% vs LY</span>
                </div>
              ) : card.id === "return-rate" && stats.returnRate > 3 ? (
                <div className="text-xs text-rose-600 font-medium flex items-center gap-1 mt-1">
                  <span>↑ High Alert</span>
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 font-medium mt-1">{card.sub}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
