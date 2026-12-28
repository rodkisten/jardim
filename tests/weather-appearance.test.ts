import { expect, test } from "vitest";
import {
  getRainPhases,
  getWeatherConditionIcon,
} from "../apps/web/src/components/WeatherSceneModel";

test("weather icons respect local daylight and distinguish precipitation types", () => {
  expect(getWeatherConditionIcon(0, 1).displayName).toBe("Sun");
  expect(getWeatherConditionIcon(0, 0).displayName).toBe("MoonStar");
  expect(getWeatherConditionIcon(2, 1).displayName).toBe("CloudSun");
  expect(getWeatherConditionIcon(2, 0).displayName).toBe("CloudMoon");
  expect(getWeatherConditionIcon(3, 0).displayName).toBe("Cloud");
  expect(getWeatherConditionIcon(45, 1).displayName).toBe("CloudFog");
  expect(getWeatherConditionIcon(51, 1).displayName).toBe("CloudDrizzle");
  expect(getWeatherConditionIcon(63, 0).displayName).toBe("CloudRain");
  expect(getWeatherConditionIcon(85, 0).displayName).toBe("CloudSnow");
  expect(getWeatherConditionIcon(95, 1).displayName).toBe("CloudLightning");
});

test("weather icons do not imply sunshine when optional observations are absent", () => {
  expect(getWeatherConditionIcon(undefined, 1).displayName).toBe(
    "CircleQuestionMark",
  );
  expect(getWeatherConditionIcon(0, null).displayName).toBe(
    "CircleQuestionMark",
  );
  expect(getWeatherConditionIcon(2, null).displayName).toBe("Cloud");
  expect(getWeatherConditionIcon(999, 1).displayName).toBe(
    "CircleQuestionMark",
  );
});

test("rain phases preserve every drop while limiting animation work", () => {
  for (const density of [0, 1, 7, 18, 26, 40, 56, 64]) {
    const phases = getRainPhases(density);
    expect(phases).toHaveLength(Math.min(density, 8));
    expect(phases.flat().sort((a, b) => a - b)).toEqual(
      Array.from({ length: density }, (_, index) => index),
    );
  }
});
