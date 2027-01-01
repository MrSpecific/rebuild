import { prosePick } from "./surfaces";
import type { WeatherReport } from "./types";

/** Details supported by the live report, without inventing terrain, daylight, or recent events. Said the way somebody would say it; `where` picks the wording. */
export function weatherTexture(w: WeatherReport, where = ""): string | undefined {
  const code = w.weatherCode, say = (...lines: string[]) => prosePick(`${where}:${w.condition}`, lines);
  if (code === 96 || code === 99) return say("It's hailing, with thunder behind it", "Hail is coming down hard enough to sting");
  if (code === 56 || code === 57) return "There's a drizzle, and it freezes where it lands";
  if (code === 66 || code === 67) return "It's raining, and the rain is turning to ice where it lands";
  if (w.condition === "rain") {
    if ((w.mm ?? 0) >= 7.5 || code === 65 || code === 82) return say("It's pouring", "It's raining hard", "The rain is coming down in sheets");
    if (code !== undefined && code >= 80 && code <= 82) return say("It's raining in fits and starts", "It rains, and stops, and rains again");
    if (w.mm !== undefined && w.mm > 0 && w.mm < 1 || code === 61) return say("It's raining, but not hard", "There's a light rain falling", "It's raining a little");
  }
  if (w.condition === "snow") {
    if (code === 77) return "The snow is coming down as fine as salt";
    if ((w.mm ?? 0) >= 2.5 || code === 75 || code === 86) return say("It's snowing hard", "The snow is coming down thick");
    if (code === 85) return "It snows, and stops, and snows again";
    if (code === 71) return say("There are a few flakes coming down", "It's snowing a little");
  }
  if (w.condition === "fog" && w.visibilityM !== undefined) {
    return w.visibilityM < 200 ? say("The fog's too thick to see more than a few steps", "You can hardly see for the fog")
      : say("It's foggy, though not so thick you'd get lost in it", "There's fog about");
  }
  if ((w.condition === "clear" || w.condition === "cloudy") && w.cloudCoverPct !== undefined) {
    return w.cloudCoverPct >= 90 ? say("It's overcast", "It's clouded right over", "There's cloud from one side to the other")
      : w.cloudCoverPct >= 50 ? say("It's mostly cloudy", "It's cloudy, with a few gaps", "There's more cloud than sky")
      : w.cloudCoverPct >= 15 ? say("There are a few clouds about", "There's some cloud, not much")
      : say("There's hardly a cloud", "The sky's clear", "It's clear out");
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
      return after.condition === "clear" ? "The rain stops, and the sky starts to clear." : "The rain stops. It's still cloudy.";
    }
    const changes: Record<WeatherReport["condition"], string> = {
      clear: "The cloud is breaking up.", cloudy: "It's clouding over.",
      drizzle: "It starts to drizzle.", rain: "It starts to rain.",
      storm: "Thunder, and not far off. There's a storm coming in.", snow: "It starts to snow.",
      fog: "Fog is coming in.", heatwave: "It's getting too hot to do much.",
    };
    return changes[after.condition];
  }
  if (weatherWind(before) < 30 && weatherWind(after) >= 45) return "The wind is getting up.";
  if (weatherWind(before) >= 45 && weatherWind(after) < 25) return "The wind has dropped.";
  if (after.condition === "rain" && before.mm !== undefined && after.mm !== undefined) {
    if (before.mm < 2 && after.mm >= 7.5) return "The rain comes on harder. It's pouring.";
    if (before.mm >= 7.5 && after.mm < 2) return "The worst of the rain is over.";
  }
  return undefined;
}
