export interface WeeklySalesRow {
  weekStartDate: string;
  region: string;
  storeId: string;
  storeName: string;
  city: string;
  storeFormat: string;
  productCategory: string;
  footfall: number;
  transactions: number;
  unitsSold: number;
  grossSales: number;
  discountAmount: number;
  netSales: number;
  salesTarget: number;
  inventoryOnHand: number;
  stockouts: number;
  returnsAmount: number;
  customerRating: number;
  marketingSpend: number;
}

export interface StoreMasterRow {
  storeId: string;
  storeName: string;
  region: string;
  city: string;
  storeFormat: string;
}

export interface MergedRecord extends WeeklySalesRow, StoreMasterRow {}

export interface FilterState {
  weeks: string[];
  regions: string[];
  stores: string[]; // Store IDs or Store Names
  cities: string[];
  formats: string[];
  categories: string[];
}

export interface KPIStats {
  netSales: number;
  target: number;
  achievementRate: number; // percentage
  atv: number; // Average Transaction Value
  returnRate: number; // percentage
  discountRate: number; // percentage
}

export interface StockoutRiskRow {
  storeName: string;
  region: string;
  productCategory: string;
  stockLevel: number;
  demandScore: number;
  riskLevel: 'High' | 'Medium' | 'Low';
}
