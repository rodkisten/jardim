import type { z } from "@rodkisten/jardim-contracts";
import type { Forecast } from "../utils/weather";
import "./weather-scene.css";

export function WeatherScene({
  forecast,
}: {
  forecast?: z.infer<typeof Forecast>;
}) {
  const current = forecast?.current;
  const night = current?.is_day === 0;
  const code = current?.weather_code ?? forecast?.code ?? 0;
  const rain =
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const sunset =
    forecast?.sunset &&
    current &&
    Math.abs(Date.parse(forecast.sunset) - Date.parse(current.time)) < 3600000;
  const sunrise =
    forecast?.sunrise &&
    current &&
    Math.abs(Date.parse(forecast.sunrise) - Date.parse(current.time)) < 2700000;
  const scene = rain
    ? "rain"
    : sunset
      ? "sunset"
      : sunrise
        ? "sunrise"
        : night
          ? "night"
          : code >= 45
            ? "fog"
            : code >= 2
              ? "cloudy"
              : "day";
  return (
    <div className="daylight-scene" data-scene={scene} aria-hidden="true">
      <svg viewBox="0 0 360 340" preserveAspectRatio="xMidYMid slice">
        <g className="daylight-depth daylight-depth-sky">
          <circle className="daylight-orb" cx="280" cy="90" r="30" />
        </g>
        {night &&
          Array.from({ length: 24 }, (_, i) => (
            <circle
              key={i}
              className="daylight-star"
              cx={(i * 73 + 19) % 360}
              cy={(i * 41 + 7) % 170}
              r={i % 3 === 0 ? 1.4 : 0.7}
            />
          ))}
        <g className="daylight-clouds" fill="white" opacity=".16">
          <path d="M-30 110 Q10 83 45 102 Q68 65 104 101 Q146 88 180 117 L-30 117Z" />
          <path d="M180 65 Q210 43 239 61 Q268 33 292 60 Q325 48 365 78 L180 78Z" />
        </g>
        <g className="daylight-depth daylight-depth-far">
          <path
            d="M0 197 Q60 137 125 183 T235 163 T360 179 V340 H0Z"
            fill="#252f36"
            opacity=".55"
          />
        </g>
        <g className="daylight-depth daylight-depth-mid">
          <path
            d="M0 224 Q65 176 143 217 T360 191 V340 H0Z"
            fill="#202b2b"
            opacity=".75"
          />
        </g>
        <g className="daylight-depth daylight-depth-near">
          <path d="M0 256 Q87 201 173 246 T360 226 V340 H0Z" fill="#182421" />
          {Array.from({ length: 9 }, (_, i) => (
            <g
              key={i}
              transform={`translate(${i * 43 - 8} ${260 + (i % 3) * 12})`}
            >
              <path
                className="daylight-grass"
                style={{ animationDelay: -(i % 5) + "s" }}
                d="M0 65 Q-4 24 0 0 M0 32 Q-14 14 -18 17 M0 22 Q12 5 16 8"
                fill="none"
                stroke="#83917c"
                strokeWidth="1.3"
                opacity=".55"
              />
            </g>
          ))}
        </g>
        {rain &&
          Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              className="daylight-rain"
              style={{ animationDelay: -(i % 9) / 10 + "s" }}
              d={`M${(i * 31) % 360} ${(i * 47) % 340} l-5 14`}
            />
          ))}
      </svg>
    </div>
  );
}
