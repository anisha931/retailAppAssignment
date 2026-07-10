import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Set up server-side Gemini client
const aiApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (aiApiKey) {
  ai = new GoogleGenAI({
    apiKey: aiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

app.use(express.json({ limit: '10mb' }));

// API route for AI Business Insights
app.post("/api/ai-insights", async (req, res) => {
  try {
    const { summaryData } = req.body;
    if (!summaryData) {
      return res.status(400).json({ error: "No summary data provided" });
    }

    if (!ai) {
      // In case API key is missing, provide a friendly error message or fallback.
      return res.status(503).json({
        error: "Gemini API key is not configured in this environment. Please set GEMINI_API_KEY in Settings > Secrets."
      });
    }

    const prompt = `You are an elite Retail Business Analyst. Analyze the following filtered retail performance data and generate an executive-level, professional business insights report.

DATA SUMMARY:
${JSON.stringify(summaryData, null, 2)}

Please structure the report with the following clean, professional markdown sections:
1. ### 📊 Executive Summary & Performance Health
   - Discuss Net Sales, Target Achievement (${summaryData.achievementRate}%), ATV, and Return Rate.
2. ### 🏆 Best Performing Assets (Regions & Stores)
   - Highlight the top performing regions and stores from the data, analyzing why they are succeeding.
3. ### ⚠️ Critical Underperformers & Red Flags
   - Highlight regions/stores missing targets, categories with high return rates, or excessive discounting.
4. ### 🚨 Stockout & Inventory Risks
   - Analyze categories or stores showing low stock combined with high demand scores, and potential revenue loss.
5. ### 🎯 Actionable Strategic Recommendations
   - Provide 3-4 specific, high-impact suggestions for pricing, markdown management, stock replenishment, or regional reallocation.

Use clean, elegant typography, professional formatting, and clear bullet points. Avoid any developer jargon or technical explanations. Keep it focused entirely on business operations and financial performance.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
    });

    const reportText = response.text || "No report generated.";
    res.json({ report: reportText });
  } catch (error: any) {
    console.error("Error generating AI insights:", error);
    res.status(500).json({ error: error.message || "Failed to generate AI insights" });
  }
});

// Configure Vite or serve static assets
async function setupVite() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
}

setupVite().then(() => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}).catch((err) => {
  console.error("Vite setup failed:", err);
});
