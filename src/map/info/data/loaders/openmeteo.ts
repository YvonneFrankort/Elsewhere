

// This loader will later fetch:
// - current weather
// - hourly forecast
// - daily forecast
// - weather codes
// - alerts
// - sunrise/sunset
// from the Open-Meteo API

import type { Feature, Point } from "geojson";
import type { LoaderParams } from "./types";
import type { HistoricalWeather } from "../../../memory/data/types";

export async function load(params: LoaderParams): Promise<Feature<Point>[]> {
  const { latitude, longitude, startDate, endDate } = params;

  const base = startDate && endDate
    ? "https://archive-api.open-meteo.com/v1/archive"
    : "https://api.open-meteo.com/v1/forecast";

  const url = `${base}?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=temperature_2m,precipitation&daily=weathercode,sunrise,sunset&timezone=auto`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    const feature: Feature<Point> = {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [longitude, latitude]
      },
      properties: {
        id: `weather-${latitude}-${longitude}`,
        name: "Weather",
        categories: ["weather"],
        weather: {
          current: data.current_weather,
          hourly: data.hourly,
          daily: data.daily
        }
      }
    };

    return [feature];
  } catch (err) {
    console.error("Weather loader error:", err);
    return [];
  }
}

interface HistoricalWeatherParams {
  latitude: number;
  longitude: number;
  capturedAt: string;
  timeZone?: string | null;
}

interface OpenMeteoHistoricalResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    weather_code?: (number | null)[];
    wind_speed_10m?: (number | null)[];
  };
}

function getWeatherDescription(code: number): string {
  const descriptions: Record<number, string> = {
    0: "Clear",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Foggy",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    56: "Freezing drizzle",
    57: "Freezing drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Freezing rain",
    67: "Heavy freezing rain",
    71: "Light snow",
    73: "Snow",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Rain showers",
    81: "Rain showers",
    82: "Heavy rain showers",
    85: "Snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    99: "Thunderstorm with hail",
  };

  return descriptions[code] ?? "Unknown conditions";
}

function getWeatherIcon(code: number): string {
  if (code === 0) return "☀️";
  if (code === 1 || code === 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 67) return "🌧️";
  if (code >= 71 && code <= 77) return "❄️";
  if (code >= 80 && code <= 82) return "🌦️";
  if (code === 85 || code === 86) return "🌨️";
  if (code >= 95) return "⛈️";

  return "🌡️";
}

function getCapturedLocalTime(
  capturedAt: string,
  timeZone?: string | null
): string {
  const date = new Date(capturedAt);

  if (Number.isNaN(date.getTime())) {
    throw new Error("Invalid memory capture date");
  }

  if (timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}T${values.hour}:00`;
  }

  // Preserve the local date and hour supplied in the ISO timestamp.
  return `${capturedAt.slice(0, 10)}T${capturedAt.slice(11, 13)}:00`;
}

export async function loadHistoricalWeather(
  params: HistoricalWeatherParams
): Promise<HistoricalWeather | null> {
  const { latitude, longitude, capturedAt, timeZone } = params;

  try {
    const capturedLocalTime = getCapturedLocalTime(capturedAt, timeZone);
    const date = capturedLocalTime.slice(0, 10);

    const timezone = timeZone
      ? encodeURIComponent(timeZone)
      : "auto";

    const url =
      `https://archive-api.open-meteo.com/v1/archive` +
      `?latitude=${latitude}` +
      `&longitude=${longitude}` +
      `&start_date=${date}` +
      `&end_date=${date}` +
      `&hourly=temperature_2m,weather_code,wind_speed_10m` +
      `&timezone=${timezone}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Open-Meteo request failed: ${response.status}`);
    }

    const data: OpenMeteoHistoricalResponse = await response.json();

    const times = data.hourly?.time;
    const temperatures = data.hourly?.temperature_2m;
    const codes = data.hourly?.weather_code;
    const windSpeeds = data.hourly?.wind_speed_10m;

    if (!times || !temperatures || !codes) {
      return null;
    }

    const targetTime = new Date(capturedLocalTime).getTime();

    let closestIndex = -1;
    let smallestDifference = Infinity;

    times.forEach((time, index) => {
      const difference = Math.abs(
        new Date(time).getTime() - targetTime
      );

      if (difference < smallestDifference) {
        smallestDifference = difference;
        closestIndex = index;
      }
    });

    if (closestIndex < 0) {
      return null;
    }

    const temperature = temperatures[closestIndex];
    const code = codes[closestIndex];
    const windSpeed = windSpeeds?.[closestIndex];

    if (temperature == null || code == null) {
      return null;
    }

    const description =
      windSpeed != null && windSpeed >= 40
        ? "Very windy"
        : getWeatherDescription(code);

    return {
      provider: "Open-Meteo",
      retrievedAt: new Date().toISOString(),
      observedAt: new Date(
        times[closestIndex]
      ).toISOString(),
      temperatureC: Math.round(temperature),
      conditionCode: String(code),
      description,
      icon: getWeatherIcon(code),
    };
  } catch (error) {
    console.error("Historical weather lookup failed:", error);
    return null;
  }
}
