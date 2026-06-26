import express from "express";
import { chromium } from "playwright-core";

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = process.env.PORT || 3000;
const BROWSERLESS_WS = process.env.BROWSERLESS_WS;

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "upwork-scraper" });
});

app.post("/scrape-upwork", async (req, res) => {
  const { url } = req.body;

  if (!url || !url.includes("upwork.com/jobs/")) {
    return res.status(400).json({
      error: "Invalid or missing Upwork job URL"
    });
  }

  let browser;

  try {
    browser = await chromium.connectOverCDP(BROWSERLESS_WS);

    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36"
    });

    const page = await context.newPage();

    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });

    await page.waitForTimeout(5000);

    const data = await page.evaluate(() => {
      return {
        currentUrl: window.location.href,
        title: document.querySelector("h1")?.innerText || null,
        pageTitle: document.title,
        text: document.body?.innerText?.slice(0, 15000) || null
      };
    });

    await context.close();

    return res.json({
      success: true,
      ...data
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
});

app.listen(PORT, () => {
  console.log(`Upwork scraper running on port ${PORT}`);
});