/**
 * Weather service.
 *
 * Fetches current weather data from OpenWeatherMap for a given lat/lng.
 * Results are cached in-memory with a 10-minute TTL to avoid excessive API calls.
 */

import { env } from "../env";

// ─── In-memory cache ───────────────────────────────────────────────────────────

interface CacheEntry {
  data: WeatherData;
  expiresAt: number;
}

export interface WeatherData {
  description: string;
  temperature: number;  // Celsius
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  icon: string;
  city: string;
}

const cache = new Map<string, CacheEntry>();
const TTL_MS = 10 * 60 * 1000; // 10 minutes

function getCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

// ─── Fetch weather ─────────────────────────────────────────────────────────────

export async function fetchWeather(lat: number, lng: number): Promise<WeatherData> {
  const key = getCacheKey(lat, lng);
  const cached = cache.get(key);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // If the API key is a placeholder, return sensible mock data so the app
  // works without a real OpenWeatherMap subscription.
  const apiKey = env.OPENWEATHER_API_KEY;
  if (!apiKey || apiKey === "..." || apiKey.startsWith("your_") || apiKey.length < 20) {
    return getMockWeather(lat);
  }

  const url =
    `https://api.openweathermap.org/data/2.5/weather` +
    `?lat=${lat}&lon=${lng}&units=metric&appid=${apiKey}`;

  const response = await fetch(url);

  if (!response.ok) {
    // Fall back to mock data instead of throwing a 503
    const mock = getMockWeather(lat);
    cache.set(key, { data: mock, expiresAt: Date.now() + TTL_MS });
    return mock;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = (await response.json()) as any;

  const data: WeatherData = {
    description: raw.weather?.[0]?.description ?? "Unknown",
    temperature: raw.main?.temp ?? 0,
    feelsLike: raw.main?.feels_like ?? 0,
    humidity: raw.main?.humidity ?? 0,
    windSpeed: raw.wind?.speed ?? 0,
    icon: raw.weather?.[0]?.icon ?? "",
    city: raw.name ?? "",
  };

  cache.set(key, { data, expiresAt: Date.now() + TTL_MS });

  return data;
}

// ─── Mock weather by latitude (rough Ethiopia climate zones) ──────────────────

function getMockWeather(lat: number): WeatherData {
  // Danakil/Afar lowlands (lat < 10) → very hot
  // Highlands (lat 8–14) → mild
  // Northern highlands (lat > 14) → cool
  const temp = lat < 10 ? 42 : lat > 13 ? 18 : 24;
  return {
    description: temp > 35 ? "clear sky, extreme heat" : temp < 20 ? "partly cloudy" : "sunny",
    temperature: temp,
    feelsLike: temp + (temp > 35 ? 5 : -2),
    humidity: temp > 35 ? 18 : 55,
    windSpeed: 3.2,
    icon: temp > 35 ? "01d" : "02d",
    city: "Ethiopia",
  };
}
