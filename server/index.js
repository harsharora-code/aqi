require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { classifyAqi, severityLevels, pollutantLabels } = require("./aqiClassifier");
const { getMockAqi } = require("./mockData");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const CACHE_TTL = 30 * 60 * 1000;
const aqiCache = new Map();

function readCache(key) {
  const cached = aqiCache.get(key);
  if (!cached) return null;

  if (Date.now() - cached.timestamp > CACHE_TTL) {
    aqiCache.delete(key);
    return null;
  }

  return cached.data;
}

function writeCache(key, data) {
  aqiCache.set(key, { data, timestamp: Date.now() });
}

function normalizeWaqiData(payload, fallbackLocation) {
  const iaqi = payload.data.iaqi || {};
  const aqi = Number(payload.data.aqi);

  return {
    city: payload.data.city?.name || fallbackLocation,
    aqi,
    pm25: iaqi.pm25?.v ?? null,
    pm10: iaqi.pm10?.v ?? null,
    no2: iaqi.no2?.v ?? null,
    o3: iaqi.o3?.v ?? null,
    so2: iaqi.so2?.v ?? null,
    co: iaqi.co?.v ?? null,
    source: "World Air Quality Index API",
    updatedAt: payload.data.time?.iso || new Date().toISOString(),
    trend: getMockAqi(fallbackLocation).trend
  };
}

async function fetchWaqiFeed(feedId, fallbackLocation) {
  const token = process.env.WAQI_TOKEN;
  if (!token) {
    return null;
  }

  const key = `waqi:${String(feedId).toLowerCase().trim()}`;
  const cached = readCache(key);
  if (cached) {
    return { ...cached, cacheStatus: "hit" };
  }

  const response = await fetch(`https://api.waqi.info/feed/${encodeURIComponent(feedId)}/?token=${token}`);
  const payload = await response.json();

  if (payload.status !== "ok") {
    return null;
  }

  const data = normalizeWaqiData(payload, fallbackLocation);
  writeCache(key, data);
  return { ...data, cacheStatus: "miss" };
}

async function fetchLiveAqi(location) {
  return fetchWaqiFeed(location, location);
}

async function fetchLiveAqiByGeo(lat, lon) {
  return fetchWaqiFeed(`geo:${lat};${lon}`, `${lat},${lon}`);
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "AQI Analysis API" });
});

app.get("/api/severity-levels", (req, res) => {
  res.json(severityLevels);
});

app.get("/api/pollutant-labels", (req, res) => {
  res.json(pollutantLabels);
});

app.get("/api/cache", (req, res) => {
  const entries = {};
  for (const [key, value] of aqiCache.entries()) {
    entries[key] = {
      data: value.data,
      cachedAt: new Date(value.timestamp).toISOString(),
      expired: Date.now() - value.timestamp > CACHE_TTL
    };
  }

  res.json(entries);
});

app.get("/api/aqi", async (req, res) => {
  const location = req.query.location || "Delhi";

  try {
    const liveData = await fetchLiveAqi(location);
    const data = liveData ?? getMockAqi(location);
    const classification = classifyAqi(data.aqi);

    res.json({
      ...data,
      classification,
      isLive: Boolean(liveData)
    });
  } catch (error) {
    const data = getMockAqi(location);
    res.status(206).json({
      ...data,
      classification: classifyAqi(data.aqi),
      isLive: false,
      warning: "Live AQI data is unavailable. Showing academic demo data.",
      detail: error.message
    });
  }
});

app.get("/api/aqi/geo", async (req, res) => {
  const { lat, lon } = req.query;

  if (!lat || !lon) {
    res.status(400).json({ error: "lat and lon query parameters are required" });
    return;
  }

  try {
    const liveData = await fetchLiveAqiByGeo(lat, lon);
    if (!liveData) {
      res.status(404).json({ error: "Live geo AQI data is unavailable. Add WAQI_TOKEN or try another location." });
      return;
    }

    res.json({
      ...liveData,
      classification: classifyAqi(liveData.aqi),
      isLive: true
    });
  } catch (error) {
    res.status(502).json({
      error: "Failed to fetch geo AQI data from WAQI.",
      detail: error.message
    });
  }
});

app.listen(port, () => {
  console.log(`AQI API running on http://localhost:${port}`);
});
