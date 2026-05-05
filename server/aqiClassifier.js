const severityLevels = [
  {
    min: 0,
    max: 50,
    label: "Good",
    color: "#00e676",
    bg: "rgba(0,230,118,0.1)",
    alert: false,
    meaning: "Air quality is satisfactory. Outdoor activities are safe for everyone.",
    recommendation: "Enjoy outdoor activities freely. No special precautions are needed.",
    measures: [
      "Enjoy outdoor activities freely",
      "Open windows for natural ventilation",
      "Exercise outdoors comfortably",
      "No precautions needed"
    ],
    consequences: [
      "No health impacts expected",
      "Air poses little to no risk"
    ]
  },
  {
    min: 51,
    max: 100,
    label: "Moderate",
    color: "#ffea00",
    bg: "rgba(255,234,0,0.1)",
    alert: false,
    meaning: "Acceptable air quality. Sensitive individuals may experience minor issues.",
    recommendation: "Most people can go outdoors. Sensitive users should reduce prolonged exertion.",
    measures: [
      "Sensitive groups should consider reducing prolonged outdoor exertion",
      "Asthmatics should keep inhalers handy",
      "Acceptable for most people to be outdoors"
    ],
    consequences: [
      "Unusually sensitive people may experience respiratory symptoms",
      "Minor irritation is possible for sensitive individuals"
    ]
  },
  {
    min: 101,
    max: 150,
    label: "Unhealthy for Sensitive Groups",
    color: "#ff9100",
    bg: "rgba(255,145,0,0.1)",
    alert: true,
    meaning: "People with respiratory or heart conditions, elderly, and children should limit prolonged outdoor exertion.",
    recommendation: "Sensitive groups should limit outdoor activities and consider using a mask outdoors.",
    measures: [
      "People with heart or lung conditions, elderly, and children should limit prolonged outdoor activities",
      "Consider wearing a mask outdoors",
      "Keep windows closed during peak hours",
      "Use an air purifier indoors if available"
    ],
    consequences: [
      "Increased likelihood of respiratory symptoms in sensitive groups",
      "Aggravation of heart or lung disease",
      "Possible coughing or breathing discomfort"
    ]
  },
  {
    min: 151,
    max: 200,
    label: "Unhealthy",
    color: "#ff1744",
    bg: "rgba(255,23,68,0.1)",
    alert: true,
    meaning: "Everyone may begin to experience health effects. Limit outdoor activities.",
    recommendation: "Reduce prolonged outdoor exertion, wear an N95 mask outside, and keep windows closed.",
    measures: [
      "Everyone should reduce prolonged outdoor exertion",
      "Wear N95 mask if going outside",
      "Close all doors and windows",
      "Run air purifier continuously",
      "Avoid strenuous activity"
    ],
    consequences: [
      "Everyone may experience health effects",
      "Increased respiratory symptoms for the general public",
      "Serious health effects possible for sensitive groups",
      "Eye and throat irritation"
    ]
  },
  {
    min: 201,
    max: 300,
    label: "Very Unhealthy",
    color: "#d500f9",
    bg: "rgba(213,0,249,0.1)",
    alert: true,
    meaning: "Health alert: everyone may experience serious health effects. Stay indoors.",
    recommendation: "Avoid outdoor activity, stay indoors, and seek medical attention if symptoms arise.",
    measures: [
      "Avoid all outdoor physical activity",
      "Stay indoors as much as possible",
      "Keep windows completely sealed",
      "Wear N95 or better mask if you must go out",
      "Seek medical attention if symptoms arise",
      "Keep children and elderly strictly indoors"
    ],
    consequences: [
      "Health alert; everyone is likely to be affected",
      "Significant aggravation of heart or lung conditions",
      "Premature onset of certain diseases possible",
      "Strong respiratory and cardiovascular effects"
    ]
  },
  {
    min: 301,
    max: 500,
    label: "Hazardous",
    color: "#b71c1c",
    bg: "rgba(183,28,28,0.15)",
    alert: true,
    meaning: "Emergency conditions. The entire population is at risk. Avoid all outdoor activity.",
    recommendation: "Stay indoors. Avoid going outside unless absolutely necessary and follow local health advisories.",
    measures: [
      "Stay indoors; this is an emergency",
      "Do not go outside unless absolutely necessary",
      "Use multiple layers of air filtration",
      "Seal gaps in doors and windows",
      "Call local health authorities",
      "Evacuate if advised by authorities"
    ],
    consequences: [
      "Emergency conditions for the entire population",
      "Serious risk of premature death for sensitive groups",
      "Severe respiratory and cardiovascular effects",
      "High risk of permanent lung damage"
    ]
  }
];

const pollutantLabels = {
  pm25: "PM2.5",
  pm10: "PM10",
  o3: "Ozone (O3)",
  no2: "NO2",
  so2: "SO2",
  co: "CO"
};

function classifyAqi(aqi) {
  const safeAqi = Number.isFinite(Number(aqi)) ? Math.max(0, Math.round(Number(aqi))) : 0;
  return severityLevels.find((level) => safeAqi >= level.min && safeAqi <= level.max) ?? severityLevels.at(-1);
}

module.exports = { classifyAqi, severityLevels, pollutantLabels };
