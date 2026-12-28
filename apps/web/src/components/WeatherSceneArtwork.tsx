import {
  getCelestialOpacity,
  getRainPhases,
  type WeatherModel,
} from "./WeatherSceneModel";

function renderWeatherDefinitions({
  gradientId,
  moonMaskId,
}: {
  gradientId: string;
  moonMaskId: string;
}) {
  return (
    <defs>
      <radialGradient id={gradientId}>
        <stop
          offset="0%"
          stopColor="var(--weather-glow, #ffe1a1)"
          stopOpacity=".6"
        />

        <stop
          offset="45%"
          stopColor="var(--weather-glow, #ffc879)"
          stopOpacity=".18"
        />

        <stop
          offset="100%"
          stopColor="var(--weather-glow, #ffc879)"
          stopOpacity="0"
        />
      </radialGradient>

      <mask
        id={moonMaskId}
        maskUnits="userSpaceOnUse"
        x="240"
        y="40"
        width="80"
        height="80"
      >
        <rect x="240" y="40" width="80" height="80" fill="white" />

        <circle cx="291" cy="70" r="23" fill="black" />
      </mask>
    </defs>
  );
}

function renderWeatherMoon({ moonMaskId }: { moonMaskId: string }) {
  return (
    <>
      <circle cx="280" cy="80" r="44" className="weather-moon-halo" />

      <circle
        cx="280"
        cy="80"
        r="25"
        className="weather-moon"
        mask={`url(#${moonMaskId})`}
      />
    </>
  );
}

function renderWeatherSun({
  gradientId,
  lowSun,
}: {
  gradientId: string;
  lowSun: boolean;
}) {
  const y = lowSun ? 155 : 80;

  return (
    <>
      <circle
        cx="280"
        cy={y}
        r="75"
        fill={`url(#${gradientId})`}
        className="weather-solar-halo"
      />

      <circle cx="280" cy={y} r={lowSun ? 34 : 28} className="daylight-orb" />
    </>
  );
}

function renderWeatherCelestial({
  model,
  gradientId,
  moonMaskId,
}: {
  model: WeatherModel;
  gradientId: string;
  moonMaskId: string;
}) {
  const opacity = getCelestialOpacity(model);

  if (opacity === 0) return null;

  const lowSun = model.period === "sunrise" || model.period === "sunset";

  return (
    <g className="daylight-depth daylight-depth-sky" opacity={opacity}>
      {model.period === "night"
        ? renderWeatherMoon({ moonMaskId: moonMaskId })
        : renderWeatherSun({ gradientId: gradientId, lowSun: lowSun })}
    </g>
  );
}

function renderWeatherStars() {
  return (
    <g className="weather-stars">
      {Array.from({ length: 24 }, (_, index) => (
        <circle
          key={index}
          className="daylight-star"
          cx={(index * 73 + 19) % 360}
          cy={(index * 41 + 7) % 170}
          r={index % 3 === 0 ? 1.4 : 0.7}
          style={{
            animationDelay: `${-(index % 7)}s`,
          }}
        />
      ))}
    </g>
  );
}

function renderWeatherClouds() {
  return (
    <>
      <g className="weather-cloud-layer weather-cloud-far">
        <path d="M-50 70 Q10 38 45 63 Q78 25 115 63 Q158 43 210 78 H-50Z" />

        <path d="M190 39 Q220 13 249 34 Q278 8 306 34 Q340 20 390 55 H190Z" />
      </g>

      <g className="daylight-clouds weather-cloud-layer weather-cloud-near">
        <path d="M-30 110 Q10 83 45 102 Q68 65 104 101 Q146 88 180 117 H-30Z" />

        <path d="M180 65 Q210 43 239 61 Q268 33 292 60 Q325 48 365 78 H180Z" />
      </g>
    </>
  );
}

function renderWeatherGrass() {
  return (
    <>
      {Array.from({ length: 9 }, (_, index) => (
        <g
          key={index}
          transform={`translate(${index * 43 - 8} ${260 + (index % 3) * 12})`}
        >
          <path
            className="daylight-grass"
            style={{
              animationDelay: `${-(index % 5)}s`,
            }}
            d="M0 65 Q-4 24 0 0 M0 32 Q-14 14 -18 17 M0 22 Q12 5 16 8"
            fill="none"
            strokeWidth="1.3"
          />
        </g>
      ))}
    </>
  );
}

function renderWeatherLandscape() {
  return (
    <>
      <g className="daylight-depth daylight-depth-far">
        <path
          className="weather-landscape-far"
          d="M-20 197 Q60 137 125 183 T235 163 T380 179 V360 H-20Z"
        />
      </g>

      <g className="daylight-depth daylight-depth-mid">
        <path
          className="weather-landscape-mid"
          d="M-20 224 Q65 176 143 217 T380 191 V360 H-20Z"
        />
      </g>

      <g className="daylight-depth daylight-depth-near">
        <path
          className="weather-landscape-near"
          d="M-20 256 Q87 201 173 246 T380 226 V360 H-20Z"
        />

        {renderWeatherGrass()}
      </g>
    </>
  );
}

function renderWeatherMist() {
  return (
    <g className="weather-mist">
      {Array.from({ length: 5 }, (_, index) => (
        <ellipse
          key={index}
          className="weather-mist-layer"
          cx={index % 2 === 0 ? 100 : 280}
          cy={155 + index * 35}
          rx={160 + index * 12}
          ry={9 + index * 3}
          style={{
            animationDelay: `${-index * 3}s`,
          }}
        />
      ))}
    </g>
  );
}

function renderWeatherHeat() {
  return (
    <g className="weather-heat">
      {Array.from({ length: 6 }, (_, index) => (
        <path
          key={index}
          className="weather-heat-wave"
          d={`M${190 + index * 24} 245 q-9 -12 0 -24 t0 -24 t0 -24`}
          style={{
            animationDelay: `${-index * 0.7}s`,
          }}
          fill="none"
          strokeWidth="1.2"
        />
      ))}
    </g>
  );
}

function renderWeatherRainDrop(index: number, slant: number) {
  return (
    <path
      key={index}
      d={`M${((index * 31) % 390) - 15} ${((index * 47) % 460) - 60} l${slant} ${12 + (index % 4) * 3}`}
      strokeWidth={index % 3 === 0 ? 1.3 : 0.8}
      strokeLinecap="round"
    />
  );
}

function renderWeatherRain({
  density,
  slant,
}: {
  density: number;
  slant: number;
}) {
  return (
    <g className="weather-precipitation">
      {getRainPhases(density).map((drops, phase, phases) => (
        <g
          key={phase}
          className="daylight-rain"
          style={{ animationDelay: `${-phase / phases.length}s` }}
        >
          {drops.map((index) => renderWeatherRainDrop(index, slant))}
        </g>
      ))}
    </g>
  );
}

function renderWeatherSnow() {
  return (
    <g className="weather-snow">
      {Array.from({ length: 38 }, (_, index) => (
        <circle
          key={index}
          className="weather-snowflake"
          cx={(index * 53) % 360}
          cy={((index * 71) % 400) - 30}
          r={index % 3 === 0 ? 2 : 1}
          style={{
            animationDelay: `${-(index % 11)}s`,
            animationDuration: `${8 + (index % 6)}s`,
          }}
        />
      ))}
    </g>
  );
}

function renderWeatherLightning() {
  return (
    <g className="weather-lightning">
      <path
        d="M265 18 L243 68 L264 64 L238 124 L290 49 L268 54 L285 18Z"
        fill="#e7e9ff"
      />
    </g>
  );
}

function renderWeatherAtmosphere({ model }: { model: WeatherModel }) {
  const showMist = model.condition === "fog" || model.humidityOpacity > 0.04;

  const showHeat =
    model.heatOpacity > 0 &&
    model.condition !== "snow" &&
    model.condition !== "storm";

  return (
    <>
      {showMist && renderWeatherMist()}

      {showHeat && renderWeatherHeat()}

      {model.rainDensity > 0 &&
        renderWeatherRain({
          density: model.rainDensity,
          slant: model.rainSlant,
        })}

      {model.condition === "snow" && renderWeatherSnow()}

      {model.condition === "storm" && renderWeatherLightning()}
    </>
  );
}

export function WeatherArtwork({
  model,
  gradientId,
  moonMaskId,
}: {
  model: WeatherModel;
  gradientId: string;
  moonMaskId: string;
}) {
  const showStars =
    model.period === "night" &&
    (model.condition === "clear" || model.condition === "partly-cloudy");

  return (
    <svg
      viewBox="0 0 360 340"
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      {renderWeatherDefinitions({
        gradientId: gradientId,
        moonMaskId: moonMaskId,
      })}

      {showStars && renderWeatherStars()}

      {renderWeatherCelestial({
        model: model,
        gradientId: gradientId,
        moonMaskId: moonMaskId,
      })}

      {renderWeatherClouds()}

      {renderWeatherLandscape()}

      {renderWeatherAtmosphere({ model: model })}
    </svg>
  );
}
