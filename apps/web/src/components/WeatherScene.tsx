import { useId } from "react";
import { WeatherArtwork } from "./WeatherSceneArtwork";
import { WeatherIndicators } from "./WeatherSceneIndicators";
import {
  getSceneStyle,
  getWeatherModel,
  type WeatherForecast,
} from "./WeatherSceneModel";
import "./weather-scene.css";
import "./weather-glass.css";

export {
  getThermalAppearance,
  getThermalLevel,
  getWeatherCondition,
  getWeatherConditionIcon,
} from "./WeatherSceneModel";

interface WeatherSceneProps {
  forecast?: WeatherForecast;
  showIndicators?: boolean;
}

export function WeatherScene({
  forecast,
  showIndicators = false,
}: WeatherSceneProps) {
  const id = useId();

  const gradientId = `${id}-solar-halo`;
  const moonMaskId = `${id}-moon-mask`;

  const model = getWeatherModel(forecast);

  return (
    <>
      <div
        className="daylight-scene"
        data-scene={model.period}
        data-period={model.period}
        data-condition={model.condition}
        data-thermal={model.thermal}
        style={getSceneStyle(model)}
        aria-hidden="true"
      >
        <WeatherArtwork
          model={model}
          gradientId={gradientId}
          moonMaskId={moonMaskId}
        />
      </div>

      {forecast && showIndicators && <WeatherIndicators model={model} />}
    </>
  );
}
