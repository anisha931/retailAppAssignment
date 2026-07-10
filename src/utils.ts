import { WeeklySalesRow, StoreMasterRow, MergedRecord, KPIStats } from "./types";

/**
 * Robust date normalization to DD-MM-YYYY.
 * Safely parses JS Date objects, Excel date serials, DD-MM-YYYY, and other formats.
 * Any value not matching a valid date is marked as "XX-XX-XXXX".
 */
export function normalizeDate(val: any): string {
  if (val === undefined || val === null) return "XX-XX-XXXX";
  
  // 1. If it's already a JS Date object
  if (val instanceof Date) {
    if (!isNaN(val.getTime())) {
      const day = String(val.getDate()).padStart(2, "0");
      const month = String(val.getMonth() + 1).padStart(2, "0");
      const year = val.getFullYear();
      return `${day}-${month}-${year}`;
    }
    return "XX-XX-XXXX";
  }

  const str = String(val).trim();
  if (!str || str.toLowerCase() === "invalid date") return "XX-XX-XXXX";

  // 2. Check if it's an Excel serial number (e.g. 45000)
  const num = Number(str);
  if (!isNaN(num) && num > 30000 && num < 60000) {
    // Excel date serial conversion (epoch is Dec 30, 1899)
    const date = new Date(Math.round((num - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = date.getFullYear();
      return `${day}-${month}-${year}`;
    }
  }

  // 3. Parse DD-MM-YYYY or DD/MM/YYYY
  const dmyRegex = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/;
  const dmyMatch = str.match(dmyRegex);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, "0");
    const month = dmyMatch[2].padStart(2, "0");
    const year = dmyMatch[3];
    return `${day}-${month}-${year}`;
  }

  // 4. Parse YYYY-MM-DD or YYYY/MM/DD
  const ymdRegex = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/;
  const ymdMatch = str.match(ymdRegex);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, "0");
    const day = ymdMatch[3].padStart(2, "0");
    return `${day}-${month}-${year}`;
  }

  // Fallback: Try standard JS date parsing
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, "0");
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const year = parsed.getFullYear();
    return `${day}-${month}-${year}`;
  }

  return "XX-XX-XXXX";
}

/**
 * Normalizes and parses weekly sales Excel/CSV records.
 */
export function parseWeeklySales(rows: any[]): WeeklySalesRow[] {
  return rows.map((row) => {
    const getValue = (keys: string[], defaultVal = 0) => {
      for (const key of keys) {
        const foundKey = Object.keys(row).find(
          k => k.trim().toLowerCase() === key.toLowerCase() ||
               k.trim().toLowerCase().replace(/_/g, " ") === key.toLowerCase().replace(/_/g, " ")
        );
        if (foundKey !== undefined) {
          const val = Number(row[foundKey]);
          return isNaN(val) ? defaultVal : val;
        }
      }
      return defaultVal;
    };
    
    const getStringValue = (keys: string[], defaultVal = "") => {
      for (const key of keys) {
        const foundKey = Object.keys(row).find(
          k => k.trim().toLowerCase() === key.toLowerCase() ||
               k.trim().toLowerCase().replace(/_/g, " ") === key.toLowerCase().replace(/_/g, " ")
        );
        if (foundKey !== undefined) {
          return String(row[foundKey]).trim();
        }
      }
      return defaultVal;
    };

    const getRawValue = (keys: string[]) => {
      for (const key of keys) {
        const foundKey = Object.keys(row).find(
          k => k.trim().toLowerCase() === key.toLowerCase() ||
               k.trim().toLowerCase().replace(/_/g, " ") === key.toLowerCase().replace(/_/g, " ")
        );
        if (foundKey !== undefined) {
          return row[foundKey];
        }
      }
      return null;
    };

    return {
      weekStartDate: normalizeDate(getRawValue(["week_start_date", "week start date", "week_start", "week", "wk"])),
      region: getStringValue(["region", "reg"]),
      storeId: getStringValue(["store_id", "store id", "store_code", "store"]),
      storeName: getStringValue(["store_name", "store name", "store", "outlet"]),
      city: getStringValue(["city", "location"]),
      storeFormat: getStringValue(["store_format", "store format", "format"]),
      productCategory: getStringValue(["product_category", "product category", "category"]),
      footfall: getValue(["footfall", "visitors"]),
      transactions: getValue(["transactions", "tx", "transaction_count"]),
      unitsSold: getValue(["units_sold", "units sold", "units"]),
      grossSales: getValue(["gross_sales", "gross sales"]),
      discountAmount: getValue(["discount_amount", "discount amount", "discounts"]),
      netSales: getValue(["net_sales", "net sales", "sales", "revenue"]),
      salesTarget: getValue(["sales_target", "sales target", "target", "goal"]),
      inventoryOnHand: getValue(["inventory_on_hand", "inventory on hand", "inventory", "stock_level", "stock level", "stock"]),
      stockouts: getValue(["stockouts", "stockout_count", "out_of_stock"]),
      returnsAmount: getValue(["returns_amount", "returns amount", "return_amount", "return amount", "returns"]),
      customerRating: getValue(["customer_rating", "customer rating", "rating"]),
      marketingSpend: getValue(["marketing_spend", "marketing spend", "spend", "marketing"])
    };
  }).filter(row => row.storeId && row.weekStartDate && row.productCategory);
}

/**
 * Normalizes and parses store master Excel/CSV records.
 */
export function parseStoreMaster(rows: any[]): StoreMasterRow[] {
  return rows.map((row) => {
    const getStringValue = (keys: string[], defaultVal = "") => {
      for (const key of keys) {
        const foundKey = Object.keys(row).find(
          k => k.trim().toLowerCase() === key.toLowerCase() ||
               k.trim().toLowerCase().replace(/_/g, " ") === key.toLowerCase().replace(/_/g, " ")
        );
        if (foundKey !== undefined) {
          return String(row[foundKey]).trim();
        }
      }
      return defaultVal;
    };

    return {
      storeId: getStringValue(["store_id", "store id", "store_code", "store"]),
      storeName: getStringValue(["store_name", "store name", "store", "outlet"]),
      region: getStringValue(["region", "reg"]),
      city: getStringValue(["city", "location"]),
      storeFormat: getStringValue(["store_format", "store format", "format"])
    };
  }).filter(row => row.storeId && row.storeName);
}

/**
 * Computes core KPI metrics from merged filtered retail records.
 */
export function calculateKPIStats(records: MergedRecord[]): KPIStats {
  if (records.length === 0) {
    return {
      netSales: 0,
      target: 0,
      achievementRate: 0,
      atv: 0,
      returnRate: 0,
      discountRate: 0
    };
  }

  let totalSales = 0;
  let totalTarget = 0;
  let totalTransactions = 0;
  let totalReturns = 0;
  let totalDiscounts = 0;

  records.forEach((row) => {
    totalSales += row.netSales;
    totalTarget += row.salesTarget;
    totalTransactions += row.transactions;
    totalReturns += row.returnsAmount;
    totalDiscounts += row.discountAmount;
  });

  const achievementRate = totalTarget > 0 ? (totalSales / totalTarget) * 100 : 0;
  const atv = totalTransactions > 0 ? totalSales / totalTransactions : 0;
  const returnRate = totalSales > 0 ? (totalReturns / totalSales) * 100 : 0;
  const discountRate = totalSales > 0 ? (totalDiscounts / totalSales) * 100 : 0;

  return {
    netSales: totalSales,
    target: totalTarget,
    achievementRate,
    atv,
    returnRate,
    discountRate
  };
}

/**
 * Merges weekly sales and store master data on storeId.
 */
export function mergeDatasets(weeklySales: WeeklySalesRow[], storeMaster: StoreMasterRow[]): MergedRecord[] {
  const storeMap = new Map<string, StoreMasterRow>();
  storeMaster.forEach((store) => {
    storeMap.set(store.storeId, store);
  });
  return weeklySales.map((sale) => {
    const storeKey = sale.storeId;
    const store = storeMap.get(storeKey);
    return {
      ...sale,
      storeName: store ? store.storeName : (sale.storeName || `Unknown Store (${sale.storeId})`),
      region: store ? store.region : (sale.region || "Unknown"),
      city: store ? store.city : (sale.city || "Unknown"),
      storeFormat: store ? store.storeFormat : (sale.storeFormat || "Unknown")
    };
  });
}

/**
 * Sorts array of date strings in ascending chronological order.
 */
export function sortWeeksChronologically(weeks: string[]): string[] {
  return [...weeks].sort((a, b) => {
    const parseToTime = (dStr: string) => {
      if (!dStr) return 0;
      
      // Try YYYY-MM-DD
      const ymd = dStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
      if (ymd) {
        return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])).getTime();
      }
      
      // Try DD-MM-YYYY
      const dmy = dStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dmy) {
        return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])).getTime();
      }
      
      const parsed = Date.parse(dStr);
      return isNaN(parsed) ? 0 : parsed;
    };
    
    return parseToTime(a) - parseToTime(b);
  });
}


