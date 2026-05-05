// const seedData = {
//   delhi: { city: "Delhi", aqi: 178, pm25: 92, pm10: 181, no2: 43, o3: 22, so2: 14, co: 8 },
//   mumbai: { city: "Mumbai", aqi: 94, pm25: 48, pm10: 87, no2: 29, o3: 31, so2: 9, co: 5 },
//   bengaluru: { city: "Bengaluru", aqi: 62, pm25: 28, pm10: 54, no2: 18, o3: 27, so2: 6, co: 4 },
//   chennai: { city: "Chennai", aqi: 116, pm25: 59, pm10: 111, no2: 24, o3: 34, so2: 8, co: 5 },
//   kolkata: { city: "Kolkata", aqi: 142, pm25: 74, pm10: 138, no2: 36, o3: 19, so2: 12, co: 7 },
//   hyderabad: { city: "Hyderabad", aqi: 88, pm25: 41, pm10: 80, no2: 21, o3: 26, so2: 7, co: 4 }
// };

function normalizeLocation(location) {
  return String(location || "Delhi").trim().toLowerCase();
}

function createTrend(currentAqi) {
  const labels = ["6 AM", "9 AM", "12 PM", "3 PM", "6 PM", "9 PM", "Now"];
  return labels.map((time, index) => {
    const wave = Math.sin(index * 1.15) * 13;
    const drift = (index - 3) * 3;
    return { time, aqi: Math.max(18, Math.round(currentAqi + wave + drift)) };
  });
}

function getMockAqi(location) {
  const key = normalizeLocation(location);
  const record = seedData[key] ?? {
    city: location || "Delhi",
    aqi: 105,
    pm25: 53,
    pm10: 102,
    no2: 25,
    o3: 28,
    so2: 8,
    co: 5
  };

  return {
    ...record,
    source: "Academic demo dataset",
    updatedAt: new Date().toISOString(),
    trend: createTrend(record.aqi)
  };
}

module.exports = { getMockAqi };
