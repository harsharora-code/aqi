import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BrainCircuit,
  CloudSun,
  Database,
  Download,
  Gauge,
  HeartPulse,
  History,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Table2,
  TrendingUp,
  Trash2
} from "lucide-react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Input } from "./components/ui/input";
import { Progress } from "./components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import "leaflet/dist/leaflet.css";
import "./styles.css";

const API_BASE = "http://localhost:5000";
const defaultLocations = ["Delhi", "Mumbai", "Bengaluru", "Chennai", "Kolkata", "Hyderabad"];
const savedStorageKey = "aqi-saved-locations";
const chartTooltipStyle = {
  background: "#09090b",
  border: "1px solid #3f3f46",
  borderRadius: "8px",
  boxShadow: "0 16px 40px rgba(0, 0, 0, 0.35)",
  color: "#fafafa"
};
const chartTooltipLabelStyle = {
  color: "#fafafa",
  fontWeight: 700
};
const chartTooltipItemStyle = {
  color: "#fafafa"
};
const cityCoordinates = {
  delhi: [28.6139, 77.209],
  mumbai: [19.076, 72.8777],
  bengaluru: [12.9716, 77.5946],
  bangalore: [12.9716, 77.5946],
  chennai: [13.0827, 80.2707],
  kolkata: [22.5726, 88.3639],
  hyderabad: [17.385, 78.4867],
  pune: [18.5204, 73.8567],
  ahmedabad: [23.0225, 72.5714],
  jaipur: [26.9124, 75.7873],
  lucknow: [26.8467, 80.9462]
};

function formatDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function aqiProgress(aqi) {
  return Math.max(0, Math.min(100, Math.round((Number(aqi) / 500) * 100)));
}

function severityClass(label) {
  const classes = {
    Good: "bg-emerald-600 text-white",
    Moderate: "bg-amber-600 text-white",
    "Unhealthy for Sensitive Groups": "bg-orange-600 text-white",
    poor: "bg-orange-600 text-white",
    Unhealthy: "bg-rose-600 text-white",
    "Very Unhealthy": "bg-fuchsia-700 text-white",
    Hazardous: "bg-red-900 text-white",
    Servere: "bg-red-700 text-white",
  };
  return classes[label] || "bg-zinc-700 text-white";
}

function markerColor(label) {
  const colors = {
    Good: "#059669",
    Moderate: "#d97706",
    "Unhealthy for Sensitive Groups": "#ea580c",
    Unhealthy: "#e11d48",
    "Very Unhealthy": "#a21caf",
    Hazardous: "#7f1d1d"
  };
  return colors[label] || "#18181b";
}

function labelForAqiValue(value) {
  if (value > 300) return "Hazardous";
  if (value > 200) return "Very Unhealthy";
  if (value > 150) return "Unhealthy";
  if (value > 100) return "Unhealthy for Sensitive Groups";
  if (value > 50) return "Moderate";
  return "Good";
}

function coordinatesForCity(city) {
  const key = String(city || "").trim().toLowerCase();
  if (cityCoordinates[key]) {
    return cityCoordinates[key];
  }

  const hash = [...key].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return [22.5 + (hash % 900) / 100, 76 + (hash % 1200) / 100];
}

function createAqiIcon(item) {
  const color = markerColor(item.classification?.label);
  return L.divIcon({
    className: "aqi-marker",
    html: `<span style="background:${color}">${item.aqi}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -18]
  });
}

function trendStats(trend = []) {
  if (!trend.length) {
    return { average: 0, highest: 0, lowest: 0, change: 0 };
  }
  const values = trend.map((item) => item.aqi);
  const average = Math.round(values.reduce((sum, item) => sum + item, 0) / values.length);
  return {
    average,
    highest: Math.max(...values),
    lowest: Math.min(...values),
    change: values.at(-1) - values[0]
  };
}

function loadSavedLocations() {
  try {
    const saved = JSON.parse(localStorage.getItem(savedStorageKey));
    return Array.isArray(saved) && saved.length ? saved : ["Delhi", "Mumbai", "Bengaluru"];
  } catch {
    return ["Delhi", "Mumbai", "Bengaluru"];
  }
}

function App() {
  const [location, setLocation] = useState("Delhi");
  const [query, setQuery] = useState("Delhi");
  const [aqiData, setAqiData] = useState(null);
  const [severityLevels, setSeverityLevels] = useState([]);
  const [savedLocations, setSavedLocations] = useState(loadSavedLocations);
  const [comparisonData, setComparisonData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isComparing, setIsComparing] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("trend");
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [alertThreshold, setAlertThreshold] = useState(150);
  const [notificationPermission, setNotificationPermission] = useState(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );
  const notifiedLocations = useRef(new Set());

  useEffect(() => {
    fetch(`${API_BASE}/api/severity-levels`)
      .then((response) => response.json())
      .then(setSeverityLevels)
      .catch(() => setSeverityLevels([]));
  }, []);

  useEffect(() => {
    localStorage.setItem(savedStorageKey, JSON.stringify(savedLocations));
  }, [savedLocations]);

  useEffect(() => {
    let ignore = false;
    setIsLoading(true);
    setError("");

    fetch(`${API_BASE}/api/aqi?location=${encodeURIComponent(location)}`)
      .then((response) => response.json())
      .then((data) => {
        if (!ignore) {
          setAqiData(data);
          setError(data.warning || "");
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("AQI data is currently unavailable. Please confirm that the backend server is running.");
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [location]);

  useEffect(() => {
    let ignore = false;
    setIsComparing(true);

    Promise.all(
      savedLocations.map((city) =>
        fetch(`${API_BASE}/api/aqi?location=${encodeURIComponent(city)}`).then((response) => response.json())
      )
    )
      .then((results) => {
        if (!ignore) {
          setComparisonData(results);
        }
      })
      .catch(() => {
        if (!ignore) {
          setComparisonData([]);
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsComparing(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [savedLocations]);

  const pollutantCards = useMemo(() => {
    if (!aqiData) return [];
    return [
      { label: "PM2.5", value: aqiData.pm25, unit: "ug/m3" },
      { label: "PM10", value: aqiData.pm10, unit: "ug/m3" },
      { label: "Ozone (O3)", value: aqiData.o3, unit: "ppb" },
      { label: "NO2", value: aqiData.no2, unit: "ppb" },
      { label: "SO2", value: aqiData.so2, unit: "ppb" },
      { label: "CO", value: aqiData.co, unit: "ppm" }
    ];
  }, [aqiData]);

  const stats = useMemo(() => trendStats(aqiData?.trend), [aqiData]);
  const prediction = useMemo(
    () => predictFutureAqi(aqiData?.trend || [], severityLevels),
    [aqiData, severityLevels]
  );
  const predictionChartData = useMemo(() => {
    const historical = (aqiData?.trend || []).map((item) => ({
      time: item.time,
      actualAqi: item.aqi,
      predictedAqi: null
    }));

    return [
      ...historical,
      ...prediction.points.map((item) => ({
        time: item.time,
        actualAqi: null,
        predictedAqi: item.predictedAqi
      }))
    ];
  }, [aqiData, prediction]);
  const highRiskLocations = comparisonData.filter((item) => item.aqi >= alertThreshold);
  const mapLocations = useMemo(() => {
    const records = [...comparisonData];
    if (aqiData && !records.some((item) => item.city.toLowerCase() === aqiData.city.toLowerCase())) {
      records.unshift(aqiData);
    }

    return records.map((item) => ({
      ...item,
      coordinates: coordinatesForCity(item.city)
    }));
  }, [aqiData, comparisonData]);
  const isSaved = savedLocations.some((city) => city.toLowerCase() === location.toLowerCase());

  useEffect(() => {
    if (!alertsEnabled || notificationPermission !== "granted") return;

    highRiskLocations.forEach((item) => {
      const key = `${item.city}-${alertThreshold}-${item.aqi}`;
      if (notifiedLocations.current.has(key)) return;

      new Notification("AQI Pollution Alert", {
        body: `${item.city} AQI is ${item.aqi}, which is above your threshold of ${alertThreshold}.`,
        tag: `aqi-${item.city}`
      });
      notifiedLocations.current.add(key);
    });
  }, [alertThreshold, alertsEnabled, highRiskLocations, notificationPermission]);

  function handleSubmit(event) {
    event.preventDefault();
    if (query.trim()) {
      setLocation(query.trim());
    }
  }

  function saveCurrentLocation() {
    if (!location.trim() || isSaved) return;
    setSavedLocations((locations) => [...locations, location.trim()]);
  }

  function removeSavedLocation(city) {
    setSavedLocations((locations) => locations.filter((item) => item !== city));
  }

  function exportReport() {
    if (!aqiData) return;

    const report = {
      title: "AQI Analysis and Pollution Severity Classification Report",
      location: aqiData.city,
      aqi: aqiData.aqi,
      severity: aqiData.classification.label,
      recommendation: aqiData.classification.recommendation,
      generatedAt: new Date().toISOString(),
      pollutants: pollutantCards,
      trendSummary: stats,
      prediction: {
        method: prediction.method,
        confidence: prediction.confidence,
        nextHour: prediction.next,
        futureValues: prediction.points
      },
      savedLocationComparison: comparisonData.map((item) => ({
        city: item.city,
        aqi: item.aqi,
        severity: item.classification.label
      }))
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aqi-report-${aqiData.city.toLowerCase().replaceAll(" ", "-")}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function requestNotificationPermission() {
    if (typeof Notification === "undefined") {
      setNotificationPermission("unsupported");
      return;
    }

    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <section className="grid gap-6 pt-4 lg:grid-cols-[1fr_390px] lg:items-end">
        <div className="space-y-5">
          <Badge variant="secondary" className="w-fit border border-zinc-800 bg-zinc-900 text-zinc-100">
            Software Engineering Academic Project
          </Badge>
          <div className="max-w-4xl space-y-4">
            <h1 className="text-4xl font-bold tracking-normal text-zinc-50 sm:text-5xl lg:text-6xl">
              AQI Analysis and Pollution Severity Classification
            </h1>
            <p className="max-w-3xl text-base leading-7 text-zinc-300 sm:text-lg">
              Location-wise AQI monitoring with severity classification, saved locations,
              comparison analytics, alerts, history, and health recommendations.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Standard AQI ranges", Gauge],
              ["Trend visualization", Activity],
              ["Location comparison", BarChart3],
              ["ML prediction", BrainCircuit]
            ].map(([label, IconComponent]) => (
              <Card className="border-zinc-800 bg-zinc-950/80" key={label}>
                <CardContent className="flex items-center gap-3 p-4">
                  {React.createElement(IconComponent, { className: "h-5 w-5 text-primary" })}
                  <span className="text-sm font-medium text-zinc-200">{label}</span>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <Card className="border-zinc-800 bg-zinc-950/95 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LocateFixed className="h-5 w-5 text-primary" />
              Location Monitoring
            </CardTitle>
            <CardDescription>Search, save, and compare monitored cities.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="flex gap-2" onSubmit={handleSubmit}>
              <div className="relative flex-1">
                <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  id="location"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Enter city name"
                  className="pl-9"
                />
              </div>
              <Button type="submit" size="icon" aria-label="Search AQI">
                <Search className="h-4 w-4" />
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {defaultLocations.map((city) => (
                <Button
                  key={city}
                  type="button"
                  variant={city === location ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    setQuery(city);
                    setLocation(city);
                  }}
                >
                  {city}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={saveCurrentLocation} disabled={isSaved}>
                <Star className="h-4 w-4" />
                {isSaved ? "Saved" : "Save Location"}
              </Button>
              <Button type="button" variant="outline" onClick={exportReport} disabled={!aqiData}>
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {error && (
        <Alert variant="warning" className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="overflow-hidden border-zinc-800 shadow-sm">
          <CardHeader className="flex-row items-start justify-between space-y-0 bg-zinc-950 text-white">
            <div>
              <CardTitle className="flex items-center gap-2 text-white">
                <Gauge className="h-5 w-5 text-zinc-300" />
                Current AQI
              </CardTitle>
              <CardDescription className="mt-2 text-zinc-300">
                {aqiData ? `${aqiData.city} / ${formatDate(aqiData.updatedAt)}` : "Loading data"}
              </CardDescription>
            </div>
            <Badge className="bg-white/10 text-white hover:bg-white/10">
              {aqiData?.isLive ? "Live API" : "Demo data"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-6 p-6">
            {isLoading ? (
              <div className="flex min-h-52 items-center justify-center gap-3 text-zinc-400">
                <RefreshCw className="h-5 w-5 animate-spin" />
                Fetching AQI data...
              </div>
            ) : (
              aqiData && (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                      <div className="text-7xl font-black leading-none text-zinc-50">{aqiData.aqi}</div>
                      <p className="mt-2 text-sm text-muted-foreground">Air Quality Index value</p>
                    </div>
                    <Badge className={severityClass(aqiData.classification.label)}>
                      {aqiData.classification.label}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <Progress
                      value={aqiProgress(aqiData.aqi)}
                      className="h-4 bg-zinc-800"
                      indicatorClassName={severityClass(aqiData.classification.label)}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>0 Good</span>
                      <span>500 Severe</span>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <StatCard label="Average" value={stats.average} />
                    <StatCard label="Highest" value={stats.highest} />
                    <StatCard label="Lowest" value={stats.lowest} />
                    <StatCard label="Change" value={stats.change > 0 ? `+${stats.change}` : stats.change} />
                  </div>
                  <p className="rounded-md bg-zinc-900 p-4 text-sm leading-6 text-zinc-300">
                    {aqiData.classification.meaning}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Database className="h-4 w-4" />
                    Source: {aqiData.source}
                  </p>
                </>
              )
            )}
          </CardContent>
        </Card>

        <Card className="border-zinc-800 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HeartPulse className="h-5 w-5 text-primary" />
              Health and Alert Center
            </CardTitle>
            <CardDescription>Recommendation and configurable pollution alert.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-5">
              <p className="text-sm leading-7 text-zinc-300">
                {aqiData?.classification.recommendation || "Recommendation will appear after AQI data loads."}
              </p>
            </div>
            {aqiData?.classification.measures?.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                  <p className="text-sm font-semibold text-zinc-100">Precautionary measures</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-300">
                    {aqiData.classification.measures.slice(0, 4).map((item) => (
                      <li key={item}>- {item}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                  <p className="text-sm font-semibold text-zinc-100">Possible health effects</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-300">
                    {aqiData.classification.consequences.slice(0, 4).map((item) => (
                      <li key={item}>- {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
            <div className="rounded-lg border border-zinc-800 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Alert threshold</p>
                  <p className="text-xs text-muted-foreground">Notify when AQI reaches {alertThreshold} or above.</p>
                </div>
                <Button
                  type="button"
                  variant={alertsEnabled ? "default" : "outline"}
                  size="sm"
                  onClick={() => setAlertsEnabled((value) => !value)}
                >
                  <Bell className="h-4 w-4" />
                  {alertsEnabled ? "On" : "Off"}
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={requestNotificationPermission}
                  disabled={notificationPermission === "granted" || notificationPermission === "unsupported"}
                >
                  <Bell className="h-4 w-4" />
                  {notificationPermission === "granted"
                    ? "Notifications allowed"
                    : notificationPermission === "unsupported"
                      ? "Not supported"
                      : "Allow notifications"}
                </Button>
                <span className="text-xs text-muted-foreground">Browser status: {notificationPermission}</span>
              </div>
              <input
                aria-label="Alert threshold"
                className="mt-4 w-full accent-zinc-50"
                type="range"
                min="50"
                max="300"
                step="10"
                value={alertThreshold}
                onChange={(event) => setAlertThreshold(Number(event.target.value))}
              />
            </div>
            {alertsEnabled && aqiData?.aqi >= alertThreshold ? (
              <Alert variant="destructive" className="flex gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <AlertDescription>Alert active: AQI crossed the configured threshold.</AlertDescription>
              </Alert>
            ) : (
              <Alert className="flex gap-3 border-emerald-900 bg-emerald-950 text-emerald-100">
                <CloudSun className="mt-0.5 h-5 w-5 shrink-0" />
                <AlertDescription>No configured alert is active for this location.</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <Card className="border-zinc-800 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              AQI Data Analysis
            </CardTitle>
            <CardDescription>Trend, pollutants, history table, and saved-location comparison.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs>
              <TabsList className="flex h-auto flex-wrap justify-start">
                {[
                  ["trend", "Trend", Activity],
                  ["pollutants", "Pollutants", BarChart3],
                  ["prediction", "Prediction", BrainCircuit],
                  ["history", "History", Table2],
                  ["compare", "Compare", LocateFixed],
                  ["map", "Map", MapPin]
                ].map(([value, label, IconComponent]) => (
                  <TabsTrigger key={value} active={activeTab === value} onClick={() => setActiveTab(value)}>
                    {React.createElement(IconComponent, { className: "mr-2 h-4 w-4" })}
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              {activeTab === "trend" && (
                <TabsContent>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={aqiData?.trend || []} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#fafafa" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#fafafa" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="time" tickLine={false} axisLine={false} />
                        <YAxis tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartTooltipLabelStyle} itemStyle={chartTooltipItemStyle} />
                        <Area type="monotone" dataKey="aqi" stroke="#fafafa" strokeWidth={3} fill="url(#aqiFill)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </TabsContent>
              )}

              {activeTab === "pollutants" && (
                <TabsContent>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {pollutantCards.map((item) => (
                      <Card key={item.label} className="border-zinc-800 bg-zinc-900 shadow-none">
                        <CardContent className="p-5">
                          <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                          <p className="mt-3 text-3xl font-bold text-zinc-50">{item.value ?? "N/A"}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.value == null ? "Unavailable" : item.unit}
                          </p>
                          <Progress value={aqiProgress(item.value || 0)} className="mt-4 h-2" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>
              )}

              {activeTab === "prediction" && (
                <TabsContent>
                  <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
                    <div className="h-80 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={predictionChartData} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="predictionFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="time" tickLine={false} axisLine={false} />
                          <YAxis tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartTooltipLabelStyle} itemStyle={chartTooltipItemStyle} />
                          <Area
                            type="monotone"
                            dataKey="actualAqi"
                            name="Actual AQI"
                            stroke="#fafafa"
                            strokeWidth={3}
                            fill="transparent"
                            connectNulls={false}
                          />
                          <Area
                            type="monotone"
                            dataKey="predictedAqi"
                            name="Predicted AQI"
                            stroke="#f59e0b"
                            strokeDasharray="6 4"
                            strokeWidth={3}
                            fill="url(#predictionFill)"
                            connectNulls={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3">
                      <Card className="border-zinc-800 bg-zinc-900 shadow-none">
                        <CardContent className="p-5">
                          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                            <TrendingUp className="h-4 w-4" />
                            Next hour prediction
                          </p>
                          <p className="mt-3 text-4xl font-bold text-zinc-50">
                            {prediction.next?.predictedAqi ?? "N/A"}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {prediction.next && (
                              <Badge className={severityClass(prediction.next.severity)}>
                                {prediction.next.severity}
                              </Badge>
                            )}
                            <Badge variant="outline">Confidence: {prediction.confidence}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                      <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
                        <p className="text-sm font-semibold text-zinc-100">Model method</p>
                        <p className="mt-2 text-sm leading-6 text-zinc-300">{prediction.method}</p>
                        <p className="mt-3 text-xs leading-5 text-muted-foreground">
                          This prediction is calculated from recent historical AQI trend values and is intended for academic analysis.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-4">
                    {prediction.points.map((item) => (
                      <div className="rounded-md border border-zinc-800 bg-zinc-900 p-4" key={item.time}>
                        <p className="text-xs font-medium text-muted-foreground">{item.time}</p>
                        <p className="mt-2 text-2xl font-bold text-zinc-50">{item.predictedAqi}</p>
                        <Badge className={severityClass(item.severity)}>{item.severity}</Badge>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              )}

              {activeTab === "history" && (
                <TabsContent>
                  <div className="overflow-hidden rounded-lg border">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="bg-zinc-900 text-zinc-300">
                        <tr>
                          <th className="p-3 font-semibold">Time</th>
                          <th className="p-3 font-semibold">AQI</th>
                          <th className="p-3 font-semibold">Interpretation</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(aqiData?.trend || []).map((item) => (
                          <tr className="border-t" key={item.time}>
                            <td className="p-3">{item.time}</td>
                            <td className="p-3 font-semibold">{item.aqi}</td>
                            <td className="p-3 text-zinc-300">
                              {item.aqi >= alertThreshold ? "Above alert threshold" : "Within configured threshold"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </TabsContent>
              )}

              {activeTab === "compare" && (
                <TabsContent>
                  <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
                    {isComparing && <RefreshCw className="h-4 w-4 animate-spin" />}
                    {isComparing ? "Updating comparison data..." : "Comparison uses saved locations."}
                  </div>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={comparisonData} margin={{ top: 10, right: 16, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="city" tickLine={false} axisLine={false} />
                        <YAxis tickLine={false} axisLine={false} />
                        <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartTooltipLabelStyle} itemStyle={chartTooltipItemStyle} />
                        <Bar dataKey="aqi" fill="#fafafa" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </TabsContent>
              )}

              {activeTab === "map" && (
                <TabsContent>
                  <AqiMap
                    locations={mapLocations}
                    alertThreshold={alertThreshold}
                    onSelectLocation={(city) => {
                      setLocation(city);
                      setQuery(city);
                    }}
                  />
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="border-zinc-800 shadow-sm">
            <CardHeader>
              <CardTitle>Saved Locations</CardTitle>
              <CardDescription>Used for comparison and alert overview.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {savedLocations.map((city) => (
                <div key={city} className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 p-3">
                  <button
                    className="text-left font-medium text-zinc-100"
                    type="button"
                    onClick={() => {
                      setLocation(city);
                      setQuery(city);
                    }}
                  >
                    {city}
                  </button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeSavedLocation(city)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-zinc-800 shadow-sm">
            <CardHeader>
              <CardTitle>Pollution Severity Classification</CardTitle>
              <CardDescription>Standard ranges used by the classifier.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {severityLevels.map((level) => (
                <div key={level.label} className="rounded-md border border-zinc-800 p-4" style={{ borderLeft: `5px solid ${level.color}` }}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-zinc-50">{level.label}</p>
                      <p className="text-xs text-muted-foreground">
                        AQI {level.min}-{level.max}
                      </p>
                    </div>
                    <Badge className={severityClass(level.label)}>{level.alert ? "Alert" : "Normal"}</Badge>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-zinc-300">{level.meaning}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-zinc-800 shadow-sm">
            <CardHeader>
              <CardTitle>Alert Overview</CardTitle>
              <CardDescription>Saved cities above the selected threshold.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {highRiskLocations.length ? (
                highRiskLocations.map((item) => (
                  <Alert variant="destructive" className="flex gap-3" key={item.city}>
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                    <AlertDescription>
                      {item.city}: AQI {item.aqi} is above threshold {alertThreshold}.
                    </AlertDescription>
                  </Alert>
                ))
              ) : (
                <Alert className="border-emerald-900 bg-emerald-950 text-emerald-100">
                  <AlertDescription>No saved city is above the current threshold.</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}

function AqiMap({ locations, alertThreshold, onSelectLocation }) {
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-800">
      <div className="h-[360px] w-full">
        <MapContainer center={[22.9734, 78.6569]} zoom={5} scrollWheelZoom className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {locations.map((item) => (
            <Marker key={`${item.city}-${item.aqi}`} position={item.coordinates} icon={createAqiIcon(item)}>
              <Popup>
                <div className="space-y-2">
                  <strong>{item.city}</strong>
                  <div>AQI: {item.aqi}</div>
                  <div>Severity: {item.classification?.label}</div>
                  <div>{item.aqi >= alertThreshold ? "Above alert threshold" : "Within alert threshold"}</div>
                  <button className="text-sm font-semibold text-zinc-950 underline underline-offset-4" type="button" onClick={() => onSelectLocation(item.city)}>
                    View city dashboard
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      <div className="grid gap-3 bg-zinc-900 p-4 text-sm sm:grid-cols-2">
        <p className="text-zinc-300">Markers show AQI values for current and saved locations.</p>
        <p className="text-zinc-300">Unknown cities are placed approximately for academic demo use.</p>
      </div>
    </div>
  );
}

function classifyPredictedAqi(aqi, severityLevels = []) {
  const value = Math.max(0, Math.round(Number(aqi) || 0));
  return severityLevels.find((level) => value >= level.min && value <= level.max) ?? {
    label: labelForAqiValue(value),
    color: markerColor(labelForAqiValue(value)),
    recommendation: "Use the predicted AQI as a planning estimate and confirm with live data."
  };
}

function predictFutureAqi(trend = [], severityLevels = []) {
  if (trend.length < 2) {
    return {
      points: [],
      next: null,
      slope: 0,
      confidence: "Low",
      method: "Linear regression requires at least two historical AQI points."
    };
  }

  const values = trend.map((item) => Number(item.aqi) || 0);
  const n = values.length;
  const xMean = (n - 1) / 2;
  const yMean = values.reduce((sum, value) => sum + value, 0) / n;
  const numerator = values.reduce((sum, value, index) => sum + (index - xMean) * (value - yMean), 0);
  const denominator = values.reduce((sum, _value, index) => sum + (index - xMean) ** 2, 0) || 1;
  const slope = numerator / denominator;
  const intercept = yMean - slope * xMean;
  const residuals = values.map((value, index) => Math.abs(value - (intercept + slope * index)));
  const meanError = residuals.reduce((sum, value) => sum + value, 0) / residuals.length;
  const confidence = meanError <= 8 ? "High" : meanError <= 18 ? "Medium" : "Low";

  const points = Array.from({ length: 4 }, (_item, offset) => {
    const step = n + offset;
    const aqi = Math.max(0, Math.min(500, Math.round(intercept + slope * step)));
    const classification = classifyPredictedAqi(aqi, severityLevels);

    return {
      time: `+${offset + 1}h`,
      predictedAqi: aqi,
      severity: classification.label,
      recommendation: classification.recommendation
    };
  });

  return {
    points,
    next: points[0],
    slope,
    confidence,
    method: "Simple linear regression on recent AQI trend values"
  };
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-md border border-zinc-800 bg-zinc-900 p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold text-zinc-50">{value}</p>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
