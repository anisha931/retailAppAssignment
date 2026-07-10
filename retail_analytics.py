import os
import json
import pandas as pd
from google import genai
from google.genai import types

# =====================================================================
# PYSPARK EQUIVALENT REFERENCE (For your Spark clusters)
# =====================================================================
# If running on a Spark cluster (Databricks, EMR, etc.), you would do:
#
# from pyspark.sql import SparkSession
# from pyspark.sql.functions import sum, col, when, round
#
# spark = SparkSession.builder.appName("RetailAnalytics").getOrCreate()
#
# # Load datasets
# sales_df = spark.read.format("excel").option("header", "true").load("weekly_sales.xlsx")
# master_df = spark.read.format("excel").option("header", "true").load("store_master.xlsx")
#
# # Join (equivalent to mergeDatasets)
# merged_df = sales_df.join(master_df, on="store_id", how="inner")
#
# # Aggregate KPIs
# kpi_df = merged_df.select(
#     sum("net_sales").alias("total_sales"),
#     sum("sales_target").alias("total_target"),
#     sum("transactions").alias("total_transactions"),
#     sum("returns_amount").alias("total_returns"),
#     sum("discount_amount").alias("total_discounts")
# ).withColumn(
#     "achievement_rate", round((col("total_sales") / col("total_target")) * 100, 2)
# ).withColumn(
#     "atv", round(col("total_sales") / col("total_transactions"), 2)
# ).withColumn(
#     "return_rate", round((col("total_returns") / col("total_sales")) * 100, 2)
# ).withColumn(
#     "discount_rate", round((col("total_discounts") / col("total_sales")) * 100, 2)
# )
# =====================================================================


def run_local_pandas_pipeline(sales_path: str, master_path: str):
    """
    Loads, cleans, merges, and analyzes the retail datasets using Pandas.
    Generates a structured dictionary containing all metrics needed for the executive brief.
    """
    print("⏳ Stage 1: Ingesting retail datasets...")
    
    # Read datasets (handles Excel or CSV)
    sales_df = pd.read_excel(sales_path) if sales_path.endswith(('.xlsx', '.xls')) else pd.read_csv(sales_path)
    master_df = pd.read_excel(master_path) if master_path.endswith(('.xlsx', '.xls')) else pd.read_csv(master_path)
    
    # Standardize header names (ignoring casing and whitespace, convert to snake_case)
    sales_df.columns = [c.strip().lower().replace(" ", "_") for c in sales_df.columns]
    master_df.columns = [c.strip().lower().replace(" ", "_") for c in master_df.columns]
    
    # Rename key columns to standard references if they aren't exactly matching
    column_mappings_sales = {
        'week': 'week_start_date', 'week_start': 'week_start_date',
        'target': 'sales_target', 'goal': 'sales_target',
        'return_amount': 'returns_amount', 'returns': 'returns_amount',
        'stock_level': 'inventory_on_hand', 'stock': 'inventory_on_hand',
        'demand_score': 'stockouts'
    }
    sales_df = sales_df.rename(columns=column_mappings_sales)
    
    column_mappings_master = {
        'store_id': 'store_id', 'store_code': 'store_id'
    }
    master_df = master_df.rename(columns=column_mappings_master)
    
    print("⏳ Stage 2: Merging transactional sales with store dimension metadata...")
    # Perform standard left-join on 'store_id'
    merged_df = pd.merge(sales_df, master_df, on="store_id", how="left", suffixes=('', '_master'))
    
    # Consolidate overlapping columns from master join if they got _master suffix
    for col_name in ['store_name', 'region', 'city', 'store_format']:
        master_col = f"{col_name}_master"
        if master_col in merged_df.columns:
            merged_df[col_name] = merged_df[col_name].fillna(merged_df[master_col])
            merged_df = merged_df.drop(columns=[master_col])
    
    # Fill standard fallbacks for missing dimension matches
    merged_df['store_name'] = merged_df['store_name'].fillna(merged_df['store_id'].apply(lambda x: f"Unknown Store ({x})"))
    merged_df['region'] = merged_df['region'].fillna("National")
    merged_df['city'] = merged_df['city'].fillna("Metropolis")
    merged_df['store_format'] = merged_df['store_format'].fillna("General Format")

    print("⏳ Stage 3: Computing core financial and operational metrics...")
    
    # 1. High-level corporate KPI calculations
    total_sales = float(merged_df['net_sales'].sum())
    total_target = float(merged_df['sales_target'].sum())
    total_transactions = int(merged_df['transactions'].sum())
    total_returns = float(merged_df['returns_amount'].sum())
    total_discounts = float(merged_df['discount_amount'].sum())
    
    achievement_rate = (total_sales / total_target * 100) if total_target > 0 else 0
    atv = (total_sales / total_transactions) if total_transactions > 0 else 0
    return_rate = (total_returns / total_sales * 100) if total_sales > 0 else 0
    discount_rate = (total_discounts / total_sales * 100) if total_sales > 0 else 0
 
    # 2. Regional summaries (equivalent to React's Regions Performance)
    region_grouped = merged_df.groupby('region').agg(
        net_sales=('net_sales', 'sum'),
        target=('sales_target', 'sum'),
        returns=('returns_amount', 'sum')
    ).reset_index()
    
    region_grouped['achievement_rate'] = (region_grouped['net_sales'] / region_grouped['target'] * 100).round().astype(int)
    region_grouped['return_rate'] = (region_grouped['returns'] / region_grouped['net_sales'] * 100).round().astype(int)
    regions_performance = region_grouped.to_dict(orient='records')
 
    # 3. Store-level performance
    store_grouped = merged_df.groupby('store_name').agg(
        net_sales=('net_sales', 'sum'),
        target=('sales_target', 'sum'),
        returns=('returns_amount', 'sum')
    ).reset_index()
    
    store_grouped['achievement_rate'] = (store_grouped['net_sales'] / store_grouped['target'] * 100).round().astype(int)
    store_grouped['return_rate'] = (store_grouped['returns'] / store_grouped['net_sales'] * 100).round().astype(int)
    
    stores_list = store_grouped.to_dict(orient='records')
    top_stores = sorted(stores_list, key=lambda x: x['net_sales'], reverse=True)[:3]
    bottom_stores = sorted(stores_list, key=lambda x: x['net_sales'])[:3]
    stores_missing_targets = [s for s in stores_list if s['achievement_rate'] < 95][:5]
 
    # 4. Category-level performance
    category_col = 'product_category' if 'product_category' in merged_df.columns else 'product category'
    cat_grouped = merged_df.groupby(category_col).agg(
        net_sales=('net_sales', 'sum'),
        discounts=('discount_amount', 'sum'),
        returns=('returns_amount', 'sum')
    ).reset_index()
    
    cat_grouped['discount_rate'] = (cat_grouped['discounts'] / cat_grouped['net_sales'] * 100).round().astype(int)
    cat_grouped['return_rate'] = (cat_grouped['returns'] / cat_grouped['net_sales'] * 100).round().astype(int)
    cat_grouped = cat_grouped.rename(columns={category_col: 'category'})
    category_performance = cat_grouped.to_dict(orient='records')
 
    # 5. Critical Stockout Risks (inventory_on_hand <= 15 and stockouts >= 2)
    risk_condition = (merged_df['inventory_on_hand'] <= 15) & (merged_df['stockouts'] >= 2)
    stockout_df = merged_df[risk_condition].sort_values(by=['stockouts', 'inventory_on_hand'], ascending=[False, True])
    
    prod_cat_col = 'product_category' if 'product_category' in merged_df.columns else 'product category'
    stockout_risks = stockout_df[['store_name', prod_cat_col, 'inventory_on_hand', 'stockouts']].rename(
        columns={prod_cat_col: 'category', 'inventory_on_hand': 'stockLevel', 'stockouts': 'demandScore'}
    ).head(5).to_dict(orient='records')

    # Construct clean payload to feed into Gemini API
    summary_data = {
        "netSales": round(total_sales),
        "target": round(total_target),
        "achievementRate": round(achievement_rate, 1),
        "atv": round(atv, 2),
        "returnRate": round(return_rate, 1),
        "discountRate": round(discount_rate, 1),
        "regionsPerformance": regions_performance,
        "topPerformingStores": top_stores,
        "bottomPerformingStores": bottom_stores,
        "storesMissingTargets": stores_missing_targets,
        "categoryPerformance": category_performance,
        "stockoutRisks": stockout_risks
    }
    
    return summary_data


def generate_gemini_brief(summary_data: dict):
    """
    Submits aggregated structured retail metrics to the Gemini API
    using the official Google GenAI SDK.
    """
    print("\n🚀 Stage 4: Connecting to Gemini API via official google-genai SDK...")
    
    # Retrieve API Key from Environment
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        print("⚠️  Warning: GEMINI_API_KEY environment variable not detected.")
        print("Please export your key before running: export GEMINI_API_KEY='your-api-key'")
        return None

    # Initialize the Gemini GenAI Client
    client = genai.Client(api_key=api_key)

    # Professional analyst prompt structure matching the React applet exactly
    prompt = f"""You are an elite Retail Business Analyst. Analyze the following filtered retail performance data and generate an executive-level, professional business insights report.

DATA SUMMARY:
{json.dumps(summary_data, indent=2)}

Please structure the report with the following clean, professional markdown sections:
1. ### 📊 Executive Summary & Performance Health
   - Discuss Net Sales, Target Achievement ({summary_data['achievementRate']}%), ATV, and Return Rate.
2. ### 🏆 Best Performing Assets (Regions & Stores)
   - Highlight the top performing regions and stores from the data, analyzing why they are succeeding.
3. ### ⚠️ Critical Underperformers & Red Flags
   - Highlight regions/stores missing targets, categories with high return rates, or excessive discounting.
4. ### 🚨 Stockout & Inventory Risks
   - Analyze categories or stores showing low stock combined with high demand scores, and potential revenue loss.
5. ### 🎯 Actionable Strategic Recommendations
   - Provide 3-4 specific, high-impact suggestions for pricing, markdown management, stock replenishment, or regional reallocation.

Use clean, elegant typography, professional formatting, and clear bullet points. Avoid any developer jargon or technical explanations. Keep it focused entirely on business operations and financial performance."""

    # Generate Content using the official model parameter
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt
    )

    return response.text


if __name__ == "__main__":
    # Standard file references for demonstration
    # You can customize these relative or absolute paths to point to your spreadsheets
    sales_file = "retail_weekly_sales.xlsx"
    master_file = "store_master.xlsx"
    
    # Note: If spreadsheets do not exist locally, we can generate mock ones for you to test.
    if not os.path.exists(sales_file) or not os.path.exists(master_file):
        print(f"📁 Core source spreadsheets not found in execution directory.")
        print("To run this Python pipeline locally, place your files here or run it inside your spark cluster!")
    else:
        try:
            summary = run_local_pandas_pipeline(sales_file, master_file)
            print("\n📈 Aggregates Compiled Successfully!")
            print(f"Net Sales: ${summary['netSales']:,.2f}")
            print(f"Achievement Rate: {summary['achievementRate']}%")
            print(f"Active Return Rate: {summary['returnRate']}%")
            
            report = generate_gemini_brief(summary)
            if report:
                print("\n========================================================")
                print("📝 GEMINI AI EXECUTIVE BUSINESS BRIEF")
                print("========================================================")
                print(report)
                print("========================================================")
        except Exception as e:
            print(f"❌ Error compiling local pipeline: {e}")
