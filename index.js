const express = require("express");
const puppeteer = require("puppeteer");

const app = express();

let browser;
let cache = null;
let cacheTime = 0;
const CACHE_DURATION = 10000; // 10 saniye

async function getBrowser() {
  if (!browser) {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"]
    });
  }
  return browser;
}

// 🔥 FORMAT BAĞIMSIZ PARSE
function parseNumber(val) {
  if (!val) return null;

  val = val.trim();

  // Eğer hem nokta hem virgül varsa → TR format (7.294,7200)
  if (val.includes('.') && val.includes(',')) {
    return parseFloat(
      val.replace(/\./g, '').replace(',', '.')
    );
  }

  // Eğer sadece virgül varsa → decimal virgül
  if (val.includes(',') && !val.includes('.')) {
    return parseFloat(val.replace(',', '.'));
  }

  // US format (7294.7200)
  return parseFloat(val);
}

async function scrapeKapaliCarsi() {
  if (cache && Date.now() - cacheTime < CACHE_DURATION) {
    return cache;
  }

  const browser = await getBrowser();
  const page = await browser.newPage();

  await page.setUserAgent("Mozilla/5.0");
  await page.goto(
    "https://canlidoviz.com/altin-fiyatlari/kapali-carsi",
    { waitUntil: "domcontentloaded" }
  );

  await page.waitForSelector('span[cid="1115"]');

  // ❗ Sadece raw string alıyoruz
  const rawData = await page.evaluate(() => {
  return {
    gram: document.querySelector('span[cid="1115"][dt="bA"]')?.innerText,
    ayar22: document.querySelector('span[cid="1188"][dt="bA"]')?.innerText,
    ayar14: document.querySelector('span[cid="1187"][dt="bA"]')?.innerText
  };
});

  await page.close();

  const data = {
    gram: parseNumber(rawData.gram),
    ayar22: parseNumber(rawData.ayar22),
    ayar14: parseNumber(rawData.ayar14)
  };

  cache = data;
  cacheTime = Date.now();

  return data;
}

app.get("/api/kapalicarsi", async (req, res) => {
  try {
    const data = await scrapeKapaliCarsi();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/", (req, res) => {
  res.send("Kapalı Çarşı API aktif → /api/kapalicarsi");
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Kapalı Çarşı API aktif: http://localhost:${port}`);
});