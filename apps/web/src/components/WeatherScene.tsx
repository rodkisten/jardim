import type { z } from '@rodkisten/jardim-contracts';
import type { Forecast } from '../utils/weather';
import './weather-scene.css';

export function WeatherScene({ forecast }: { forecast?: z.infer<typeof Forecast> }) {
  const current = forecast?.current;
  const night = current?.is_day === 0;
  const rain = (current?.weather_code ?? 0) >= 51;
  const sunset = forecast?.sunset && current && Math.abs(Date.parse(forecast.sunset) - Date.parse(current.time)) < 3600000;
  const scene = rain ? 'rain' : night ? 'night' : sunset ? 'sunset' : 'day';
  return (
    <div className="daylight-scene" data-scene={scene} aria-hidden="true">
      <svg viewBox="0 0 360 340" preserveAspectRatio="xMidYMid slice">
        <circle className="daylight-orb" cx="280" cy="90" r="30" />
        {night && Array.from({ length: 24 }, (_, i) => <circle key={i} className="daylight-star" cx={(i * 73 + 19) % 360} cy={(i * 41 + 7) % 170} r={i % 3 === 0 ? 1.4 : .7} />)}
        <g className="daylight-clouds" fill="white" opacity=".16">
          <path d="M-30 110 Q10 83 45 102 Q68 65 104 101 Q146 88 180 117 L-30 117Z" />
          <path d="M180 65 Q210 43 239 61 Q268 33 292 60 Q325 48 365 78 L180 78Z" />
        </g>
        <path d="M0 197 Q60 137 125 183 T235 163 T360 179 V340 H0Z" fill="#252f36" opacity=".55" />
        <path d="M0 224 Q65 176 143 217 T360 191 V340 H0Z" fill="#202b2b" opacity=".75" />
        <path d="M0 256 Q87 201 173 246 T360 226 V340 H0Z" fill="#182421" />
        {rain && Array.from({ length: 32 }, (_, i) => <path key={i} className="daylight-rain" style={{ animationDelay: -(i % 9) / 10 + 's' }} d={`M${i * 31 % 360} ${i * 47 % 340} l-5 14`} />)}
      </svg>
    </div>
  );
}
