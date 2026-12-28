import {
  CircleHelp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  MoonStar,
  Sun,
} from "lucide-react";
import { expect, test } from "vitest";
import { getWeatherConditionIcon } from "../apps/web/src/components/WeatherScene";

test("weather icons respect local daylight and distinguish precipitation types", () => {
  expect(getWeatherConditionIcon(0, 1)).toBe(Sun);
  expect(getWeatherConditionIcon(0, 0)).toBe(MoonStar);
  expect(getWeatherConditionIcon(2, 1)).toBe(CloudSun);
  expect(getWeatherConditionIcon(2, 0)).toBe(CloudMoon);
  expect(getWeatherConditionIcon(3, 0)).toBe(Cloud);
  expect(getWeatherConditionIcon(45, 1)).toBe(CloudFog);
  expect(getWeatherConditionIcon(51, 1)).toBe(CloudDrizzle);
  expect(getWeatherConditionIcon(63, 0)).toBe(CloudRain);
  expect(getWeatherConditionIcon(85, 0)).toBe(CloudSnow);
  expect(getWeatherConditionIcon(95, 1)).toBe(CloudLightning);
});

test("weather icons do not imply sunshine when optional observations are absent", () => {
  expect(getWeatherConditionIcon(undefined, 1)).toBe(CircleHelp);
  expect(getWeatherConditionIcon(0, null)).toBe(CircleHelp);
  expect(getWeatherConditionIcon(2, null)).toBe(Cloud);
  expect(getWeatherConditionIcon(999, 1)).toBe(CircleHelp);
});
