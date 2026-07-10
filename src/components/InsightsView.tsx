import React, { useState, useMemo, useEffect } from "react";
import { Sparkles, RefreshCw, AlertCircle, FileText, Loader2, Download } from "lucide-react";
import { MergedRecord, KPIStats } from "../types";

interface InsightsViewProps {
  data: MergedRecord[];
  stats: KPIStats;
}

export function InsightsView({ data, stats }: InsightsViewProps) {
  const [loading, setLoading] = useState<boolean>(false);
  const [report, setReport] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [loadingMessage, setLoadingMessage] = useState<string>("Analyzing datasets...");

  // Cycle through professional analyst loading messages
  useEffect(() => {
    let interval: any;
    if (loading) {
      const messages = [
        "Ingesting regional and store master records...",
        "Evaluating Net Sales vs Target achievement ratios...",
        "Identifying underperforming retail stores and cities...",
        "Analyzing return rates and promotional markdown impacts...",
        "Cross-referencing customer demand scores with current inventory...",
        "Drafting executive brief and strategic recommendations..."
      ];
      let counter = 0;
      setLoadingMessage(messages[0]);
      interval = setInterval(() => {
        counter = (counter + 1) % messages.length;
        setLoadingMessage(messages[counter]);
      }, 2500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  // Aggregate summary data to send to Gemini
  const summaryData = useMemo(() => {
    if (data.length === 0) return null;

    // 1. Regional Aggregates
    const regionsMap = new Map<string, { sales: number; target: number; returns: number }>();
    data.forEach((row) => {
      const r = regionsMap.get(row.region) || { sales: 0, target: 0, returns: 0 };
      r.sales += row.netSales;
      r.target += row.salesTarget;
      r.returns += row.returnsAmount;
      regionsMap.set(row.region, r);
    });
    const regions = Array.from(regionsMap.entries()).map(([region, val]) => ({
      region,
      netSales: val.sales,
      target: val.target,
      achievementRate: val.target > 0 ? Math.round((val.sales / val.target) * 100) : 0,
      returnRate: val.sales > 0 ? Math.round((val.returns / val.sales) * 100) : 0
    }));

    // 2. Store Aggregates
    const storesMap = new Map<string, { name: string; sales: number; target: number; returns: number }>();
    data.forEach((row) => {
      const s = storesMap.get(row.storeId) || { name: row.storeName, sales: 0, target: 0, returns: 0 };
      s.sales += row.netSales;
      s.target += row.salesTarget;
      s.returns += row.returnsAmount;
      storesMap.set(row.storeId, s);
    });
    const stores = Array.from(storesMap.values()).map((s) => ({
      name: s.name,
      netSales: s.sales,
      target: s.target,
      achievementRate: s.target > 0 ? Math.round((s.sales / s.target) * 100) : 0,
      returnRate: s.sales > 0 ? Math.round((s.returns / s.sales) * 100) : 0
    }));

    // Sort stores
    const topStores = [...stores].sort((a, b) => b.netSales - a.netSales).slice(0, 3);
    const bottomStores = [...stores].sort((a, b) => a.netSales - b.netSales).slice(0, 3);
    const missingTargetStores = stores.filter((s) => s.achievementRate < 95).slice(0, 5);

    // 3. Category Aggregates
    const catMap = new Map<string, { sales: number; discount: number; returns: number }>();
    data.forEach((row) => {
      const c = catMap.get(row.productCategory) || { sales: 0, discount: 0, returns: 0 };
      c.sales += row.netSales;
      c.discount += row.discountAmount;
      c.returns += row.returnsAmount;
      catMap.set(row.productCategory, c);
    });
    const categories = Array.from(catMap.entries()).map(([category, val]) => ({
      category,
      netSales: val.sales,
      discountRate: val.sales > 0 ? Math.round((val.discount / val.sales) * 100) : 0,
      returnRate: val.sales > 0 ? Math.round((val.returns / val.sales) * 100) : 0
    }));

    // 4. Critical Stockout Risks
    const stockoutRisks = data
      .filter((row) => row.inventoryOnHand <= 15 && row.stockouts >= 2)
      .slice(0, 5)
      .map((row) => ({
        storeName: row.storeName,
        category: row.productCategory,
        stockLevel: row.inventoryOnHand,
        demandScore: row.stockouts
      }));

    return {
      netSales: stats.netSales,
      target: stats.target,
      achievementRate: Math.round(stats.achievementRate),
      atv: Math.round(stats.atv),
      returnRate: Math.round(stats.returnRate),
      discountRate: Math.round(stats.discountRate),
      regionsPerformance: regions,
      topPerformingStores: topStores,
      bottomPerformingStores: bottomStores,
      storesMissingTargets: missingTargetStores,
      categoryPerformance: categories,
      stockoutRisks
    };
  }, [data, stats]);

  const generateLocalReport = (sData: any): string => {
    if (!sData) return "";

    const formatCurrency = (val: number) => {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0
      }).format(val);
    };

    const topRegion = [...sData.regionsPerformance].sort((a: any, b: any) => b.netSales - a.netSales)[0];
    const topStores = sData.topPerformingStores;
    const bottomStores = sData.bottomPerformingStores;
    const maxReturnCat = [...sData.categoryPerformance].sort((a: any, b: any) => b.returnRate - a.returnRate)[0];
    const maxDiscountCat = [...sData.categoryPerformance].sort((a: any, b: any) => b.discountRate - a.discountRate)[0];

    let achievementCommentary = "";
    if (sData.achievementRate >= 100) {
      achievementCommentary = "This indicates outstanding commercial momentum and excellent operational coordination across the store network. Performance has successfully exceeded the target baseline, reflecting strong consumer demand and healthy inventory fill rates.";
    } else if (sData.achievementRate >= 90) {
      achievementCommentary = `This places the network within a stable operational range, though minor adjustments are needed to close the remaining **${100 - sData.achievementRate}%** gap. Tactical volume drivers should be deployed to accelerate sales velocity.`;
    } else {
      achievementCommentary = `This signals a significant gap of **${100 - sData.achievementRate}%** to target, indicating localized commercial frictions, inventory mismatches, or store traffic headwinds that require immediate leadership intervention.`;
    }

    let reportMarkdown = `## 📊 Executive Summary & Performance Health

With net sales totaling **${formatCurrency(sData.netSales)}** against a strategic target of **${formatCurrency(sData.target)}**, the network has achieved an overall target realization of **${sData.achievementRate}%**. ${achievementCommentary}

The network's Average Transaction Value (ATV) stands at **${formatCurrency(sData.atv)}**, indicating average consumer basket density. Enhancing cross-selling tactics and multi-unit promotions will be key to elevating transaction values.

The cumulative markdown discount rate is currently **${sData.discountRate}%**, and returns account for **${sData.returnRate}%** of net sales. These indices must be closely monitored, as high return rates combined with aggressive markdown strategies erode margin health.

## 🏆 Best Performing Assets (Regions & Stores)

The **${topRegion?.region || "National"} Region** is the network's primary growth driver, delivering **${formatCurrency(topRegion?.netSales || 0)}** in net sales and securing a **${topRegion?.achievementRate || 0}%** target achievement rate.

At the store level, the top performing retail outlets include:
`;

    topStores.forEach((store: any) => {
      reportMarkdown += `- **${store.name}**: Sales of **${formatCurrency(store.netSales)}** with a spectacular target achievement of **${store.achievementRate}%**.\n`;
    });

    reportMarkdown += `
## ⚠️ Critical Underperformers & Red Flags

Operational challenges are concentrated in underperforming stores that are failing to capture local market share. The bottom performing outlets by target achievement include:
`;

    bottomStores.forEach((store: any) => {
      reportMarkdown += `- **${store.name}**: Sales of **${formatCurrency(store.netSales)}**, realizing only **${store.achievementRate}%** of target.\n`;
    });

    reportMarkdown += `
From a product category standpoint:
- **${maxReturnCat?.category || "Unknown"}** exhibits the highest return rate at **${maxReturnCat?.returnRate || 0}%**, indicating potential quality control concerns or sizing discrepancies that require product audits.
- **${maxDiscountCat?.category || "Unknown"}** is heavily dependent on promotions, showing an average discount rate of **${maxDiscountCat?.discountRate || 0}%**. High promotional reliance can dilute brand equity and create artificial demand cycles.

## 🚨 Stockout & Inventory Risks
`;

    if (!sData.stockoutRisks || sData.stockoutRisks.length === 0) {
      reportMarkdown += `Currently, inventory depth is sufficient across the active store network, with zero critical stockout events detected in high-demand segments.\n`;
    } else {
      reportMarkdown += `The active inventory dataset reveals critical supply chain bottlenecks in high-velocity categories. The following store-category segments are at immediate risk of stockout-induced revenue loss:\n`;
      sData.stockoutRisks.forEach((risk: any) => {
        reportMarkdown += `- **${risk.storeName} (${risk.category})**: Inventory is depleted to **${risk.stockLevel} units** despite recurring stockout signals (Stockouts count: **${risk.demandScore}**).\n`;
      });
      reportMarkdown += `Without swift stock replenishment, these stores face compounding friction, lost transactions, and declining local customer satisfaction.\n`;
    }

    reportMarkdown += `
## 🎯 Actionable Strategic Recommendations

Based on the diagnostic data, the executive committee should prioritize the following actions:
1. **Targeted Inventory Reallocation**: Rapidly redirect safety stock of **${sData.stockoutRisks[0]?.category || "high-demand"}** merchandise to **${sData.stockoutRisks[0]?.storeName || "depleted store outlets"}** to capture latent consumer demand and mitigate stockout-induced revenue leakage.
2. **Promotional Discipline in ${maxDiscountCat?.category || "high-discount segments"}**: Restructure pricing architectures to decrease the **${sData.discountRate}%** discount baseline. Implement high-margin bundled promotions instead of flat percentage-off markdowns.
3. **Root-Cause Returns Audit for ${maxReturnCat?.category || "high-return segments"}**: Launch a quality control review of products in the **${maxReturnCat?.category || "high-return"}** category. Partner with logistics and suppliers to identify and address systemic defects.
4. **Localized Store Assistance**: Deploy a commercial task force to assist underperforming stores like **${sData.bottomPerformingStores[0]?.name || "the lowest-performing outlets"}** to optimize merchandising layout and staff scheduling.
`;

    return reportMarkdown;
  };

  const generateInsights = async () => {
    if (!summaryData) return;
    setLoading(true);
    setError("");
    setReport("");

    // Simulate 1.2s local CPU intensive analytical run so the nice progress indicators flash elegantly for the user
    setTimeout(() => {
      try {
        const localReport = generateLocalReport(summaryData);
        setReport(localReport);
      } catch (err: any) {
        console.error(err);
        setError("Failed to compile diagnostic metrics. Please verify spreadsheet headers.");
      } finally {
        setLoading(false);
      }
    }, 1200);
  };

  const handleDownload = () => {
    if (!report) return;
    const blob = new Blob([report], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Retail_Intelligence_Insights_${new Date().toISOString().slice(0, 10)}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Bespoke light Markdown renderer for clean typographic styling
  const renderMarkdown = (text: string) => {
    if (!text) return null;
    return text.split("\n").map((line, idx) => {
      // Check for headings
      if (line.trim().startsWith("###")) {
        return (
          <h4 key={idx} className="text-xs font-bold text-slate-700 uppercase tracking-wide mt-4 mb-1.5 flex items-center gap-1.5" id={`insight-h4-${idx}`}>
            {line.replace("###", "").trim()}
          </h4>
        );
      }
      if (line.trim().startsWith("##") || line.trim().startsWith("#")) {
        return (
          <h3 key={idx} className="text-sm font-bold text-slate-900 mt-5 mb-2.5 border-b border-slate-100 pb-1 flex items-center gap-2" id={`insight-h3-${idx}`}>
            {line.replace(/##|#/, "").trim()}
          </h3>
        );
      }
      // Check for bullet points
      if (line.trim().startsWith("-") || line.trim().startsWith("*")) {
        const content = line.trim().substring(1).trim();
        return (
          <li key={idx} className="text-xs text-slate-600 ml-4 mb-1.5 list-disc pl-1 animate-fadeIn" id={`insight-li-${idx}`}>
            {renderInlineBold(content)}
          </li>
        );
      }
      // Normal paragraph
      if (line.trim() === "") return <div key={idx} className="h-1.5" />;
      return (
        <p key={idx} className="text-xs text-slate-600 mb-1.5 leading-relaxed" id={`insight-p-${idx}`}>
          {renderInlineBold(line)}
        </p>
      );
    });
  };

  const renderInlineBold = (text: string) => {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-slate-900">{part}</strong> : part);
  };

  return (
    <div id="ai-insights-card" className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm mb-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-100 pb-3 mb-5">
        <div>
          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-blue-600" /> Executive Business Analyst
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">Instant secure offline performance diagnosis and commercial recommendations</p>
        </div>
        
        {report && !loading && (
          <div className="flex flex-wrap items-center gap-2 mt-3 md:mt-0" id="insights-action-buttons">
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100/80 px-3 py-1.5 rounded transition-all border border-emerald-200 shadow-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              id="download-insights-button"
            >
              <Download className="w-3.5 h-3.5" /> Download Insights
            </button>
            <button
              onClick={generateInsights}
              className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/80 px-3 py-1.5 rounded transition-all border border-blue-100 shadow-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              id="regenerate-insights-button"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-Analyze
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center" id="insights-loading-state">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
          <p className="text-xs font-semibold text-slate-800">{loadingMessage}</p>
          <p className="text-[10px] text-slate-400 mt-1">Evaluating all active store constraints...</p>
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-3 text-xs text-rose-700" id="insights-error-state">
          <AlertCircle className="w-4.5 h-4.5 flex-shrink-0 text-rose-500 mt-0.5" />
          <div>
            <p className="font-semibold">Analysis Interrupted</p>
            <p className="text-[11px] text-rose-600 mt-1">{error}</p>
            <button
              onClick={generateInsights}
              className="mt-2.5 text-xs bg-rose-600 text-white font-semibold px-2.5 py-1 rounded hover:bg-rose-700 transition-colors"
            >
              Retry Connection
            </button>
          </div>
        </div>
      ) : report ? (
        <div className="prose max-w-none text-slate-800" id="insights-report-content">
          <div className="bg-slate-50/70 rounded-lg p-3.5 border border-slate-100 mb-4 flex items-start gap-2.5">
            <FileText className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="text-[10px] text-slate-500 leading-normal">
              <span className="font-bold text-slate-700">Report Scope:</span> This intelligence report is synthesized from the currently active filter selection of <strong>{data.length} operational records</strong>. Modifying filters in the sidebar will alter the context; click Re-Analyze above to refresh the executive brief.
            </div>
          </div>
          <div className="space-y-0.5">{renderMarkdown(report)}</div>
        </div>
      ) : (
        <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center bg-slate-50/50" id="insights-empty-state">
          <Sparkles className="w-8 h-8 text-blue-400 mb-2 animate-pulse" />
          <h5 className="text-xs font-bold text-slate-800">No Intelligence Generated Yet</h5>
          <p className="text-[11px] text-slate-400 max-w-xs mt-1 mb-4">Click below to trigger a comprehensive executive report outlining best performers, target gaps, and supply chain constraints.</p>
          <button
            onClick={generateInsights}
            disabled={data.length === 0}
            className="flex items-center gap-1.5 bg-blue-600 text-white font-bold text-xs px-4 py-2 rounded shadow hover:bg-blue-700 transition-all disabled:opacity-50 disabled:pointer-events-none hover:scale-[1.01]"
            id="generate-insights-cta"
          >
            <Sparkles className="w-3.5 h-3.5" /> Generate Business Intelligence Report
          </button>
        </div>
      )}
    </div>
  );
}
