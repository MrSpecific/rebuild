import type { WeatherReport } from "./types";

/** Details supported by the live report, without inventing terrain, daylight, or recent events. */
export function weatherTexture(w: WeatherReport): string | undefined {
  const code = w.weatherCode;
  if (code === 96 || code === 99) return "Hail rattles down beneath thunderclouds";
  if (code === 56 || code === 57) return "Freezing drizzle hangs in the air";
  if (code === 66 || code === 67) return "Freezing rain falls";
  if (w.condition === "rain") {
    if ((w.mm ?? 0) >= 7.5 || code === 65 || code === 82) return "Heavy rain falls in sheets";
    if (code !== undefined && code >= 80 && code <= 82) return "Showers sweep through";
    if (w.mm !== undefined && w.mm > 0 && w.mm < 1 || code === 61) return "Light rain falls";
  }
  if (w.condition === "snow") {
    if (code === 77) return "Fine grains of snow fall";
    if ((w.mm ?? 0) >= 2.5 || code === 75 || code === 86) return "Snow falls thickly";
    if (code === 85) return "Snow showers drift through";
    if (code === 71) return "A light scattering of snowflakes drifts down";
  }
  if (w.condition === "fog" && w.visibilityM !== undefined) {
    return w.visibilityM < 200 ? "Dense fog swallows the view" : "Fog softens the distance";
  }
  if ((w.condition === "clear" || w.condition === "cloudy") && w.cloudCoverPct !== undefined) {
    return w.cloudCoverPct >= 90 ? "An unbroken blanket of cloud covers the sky"
      : w.cloudCoverPct >= 50 ? "Clouds cover much of the sky, with gaps between them"
      : w.cloudCoverPct >= 15 ? "Scattered clouds cross an otherwise open sky" : "The sky is almost cloudless";
  }
  return undefined;
}

export const weatherWind = (w: WeatherReport): number => Math.max(w.windKph, w.gustKph ?? 0);

export function windBearing(degrees: number): string {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degrees / 45) % 8]!;
}

/** A forecast is labelled as a prediction and uses real timestamps, never the accelerated game clock. */
export function forecastLine(w: WeatherReport, realNow: number): string | undefined {
  if (w.stale || w.fetchedAt === undefined || realNow - w.fetchedAt > 60 * 60_000) return;
  const upcoming = w.forecast?.filter(h => h.at > realNow && h.at <= realNow + 6 * 3_600_000);
  if (!upcoming?.length) return;
  const next = upcoming.find(h => h.condition !== w.condition) ?? upcoming[0]!;
  const labels: Record<WeatherReport["condition"], string> = {
    clear: "clear skies", cloudy: "cloudy skies", drizzle: "drizzle", rain: "rain", storm: "thunderstorms",
    snow: "snow", fog: "fog", heatwave: "oppressive heat",
  };
  const chance = next.precipitationChance === undefined ? "" : `; ${Math.round(next.precipitationChance)}% chance of precipitation`;
  const hours = Math.max(1, Math.round((next.at - realNow) / 3_600_000));
  return `Forecast: ${labels[next.condition]} in about ${hours === 1 ? "an hour" : `${hours} hours`}${chance}.`;
}

/** Only conspicuous changes interrupt the room; repeated samples and outage fallbacks stay quiet. */
export function weatherChange(before: WeatherReport | undefined, after: WeatherReport): string | undefined {
  if (!before || before.source !== after.source || before.stale || after.stale) return;
  if (before.condition !== after.condition) {
    if (["rain", "drizzle", "storm"].includes(before.condition) && ["clear", "cloudy"].includes(after.condition)) {
      return after.condition === "clear" ? "The rain lets up, and the sky begins to clear." : "The rain lets up, leaving cloud overhead.";
    }
    const changes: Record<WeatherReport["condition"], string> = {
      clear: "The sky opens up as the clouds clear.", cloudy: "Clouds spread across the sky.",
      drizzle: "A fine drizzle begins to settle through the air.", rain: "The rain picks up around you.",
      storm: "Thunder rolls as the weather closes in.", snow: "Snow begins to drift down.",
      fog: "Fog closes in, hiding the distance.", heatwave: "The heat has become oppressive.",
    };
    return changes[after.condition];
  }
  if (weatherWind(before) < 30 && weatherWind(after) >= 45) return "The wind picks up in sharp gusts.";
  if (weatherWind(before) >= 45 && weatherWind(after) < 25) return "The wind eases, leaving a quieter stretch.";
  if (after.condition === "rain" && before.mm !== undefined && after.mm !== undefined) {
    if (before.mm < 2 && after.mm >= 7.5) return "The rain thickens into a downpour.";
    if (before.mm >= 7.5 && after.mm < 2) return "The downpour eases to lighter rain.";
  }
  return undefined;
}
