import type { z } from "@rodkisten/jardim-contracts";
import type { Forecast } from "./weather";

type WeatherForecast = z.infer<typeof Forecast>;

export function getHourlyWeather(forecast: WeatherForecast) {
  const { hourly, current } = forecast;
  if (!hourly || !current) return [];

  // Open-Meteo supplies both timestamps in the forecast's local timezone.
  // Compare the local ISO strings instead of assuming the device's timezone.
  return hourly.time
    .flatMap((time, index) => {
      const temperature = hourly.temperature_2m[index];
      if (time < current.time || temperature === undefined) return [];
      return [
        {
          time,
          temperature,
          code: hourly.weather_code[index],
          probability: hourly.precipitation_probability[index] ?? null,
          isDay: hourly.is_day?.[index] ?? null,
        },
      ];
    })
    .slice(0, 5);
}
