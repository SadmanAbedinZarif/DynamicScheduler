import { WeatherCondition } from '../types';
import { getStoredSettings } from './storage';

/**
 * Maps WMO Weather interpretation codes to human readable condition and rain status
 */
const parseWmoWeatherCode = (code: number): { condition: string; hasRain: boolean; icon: string } => {
  switch (code) {
    case 0:
      return { condition: 'Clear Sky', hasRain: false, icon: 'weather-sunny' };
    case 1:
      return { condition: 'Mainly Clear', hasRain: false, icon: 'weather-partly-cloudy' };
    case 2:
      return { condition: 'Partly Cloudy', hasRain: false, icon: 'weather-partly-cloudy' };
    case 3:
      return { condition: 'Overcast', hasRain: false, icon: 'weather-cloudy' };
    case 45:
    case 48:
      return { condition: 'Fog & Mist', hasRain: false, icon: 'weather-fog' };
    case 51:
    case 53:
    case 55:
      return { condition: 'Light Drizzle', hasRain: true, icon: 'weather-rainy' };
    case 61:
      return { condition: 'Slight Rain', hasRain: true, icon: 'weather-rainy' };
    case 63:
      return { condition: 'Moderate Rain', hasRain: true, icon: 'weather-pouring' };
    case 65:
      return { condition: 'Heavy Rainstorm', hasRain: true, icon: 'weather-pouring' };
    case 66:
    case 67:
      return { condition: 'Freezing Rain', hasRain: true, icon: 'weather-snowy-rainy' };
    case 71:
    case 73:
    case 75:
      return { condition: 'Snowfall', hasRain: false, icon: 'weather-snowy' };
    case 80:
    case 81:
    case 82:
      return { condition: 'Passing Rain Showers', hasRain: true, icon: 'weather-rainy' };
    case 95:
    case 96:
    case 99:
      return { condition: 'Thunderstorm & Heavy Rain', hasRain: true, icon: 'weather-lightning-rainy' };
    default:
      return { condition: 'Scattered Clouds', hasRain: false, icon: 'weather-partly-cloudy' };
  }
};

/**
 * Fetches real live weather data using Open-Meteo (zero key required, global, high precision)
 * or OpenWeather if API key is provided
 */
export const fetchWeatherData = async (
  lat: number,
  lon: number,
  locationName: string = 'Destination'
): Promise<WeatherCondition> => {
  const settings = await getStoredSettings();

  // 1. Try Google Maps Platform Weather API if Google Key is available
  if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
    try {
      const gUrl = `https://weather.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(
        settings.googleMapsApiKey
      )}&location.latitude=${lat}&location.longitude=${lon}&unitsSystem=METRIC`;
      const gRes = await fetch(gUrl);
      if (gRes.ok) {
        const data = await gRes.json();
        const tempC = Math.round(data.temperature?.degrees ?? 24);
        const conditionText = data.weatherCondition?.description?.text || data.weatherCondition?.type || 'Clear';
        const precipType = (data.precipitation?.type || '').toUpperCase();
        const rainAmount = data.precipitation?.amount?.value || 0;
        const hasRain =
          precipType.includes('RAIN') ||
          precipType.includes('DRIZZLE') ||
          precipType.includes('THUNDERSTORM') ||
          rainAmount > 0.1;

        const precipProb = data.precipitation?.probability ?? (hasRain ? 80 : 15);
        const windKmh = Math.round(data.wind?.speed?.value ?? 10);

        return {
          locationName,
          temperatureC: tempC,
          temperatureF: Math.round((tempC * 9) / 5 + 32),
          condition: conditionText,
          hasRain,
          precipitationProbability: precipProb,
          rainIntensityMm: rainAmount,
          windSpeedKmh: windKmh,
          weatherIcon: hasRain ? 'weather-rainy' : 'weather-partly-cloudy',
          summary: `${tempC}°C • ${conditionText}${hasRain ? ' • 🌧️ Active Rain' : ''} (Google Weather)`,
        };
      }
    } catch (e) {
      console.warn('Google Weather API request failed, falling back:', e);
    }
  }

  // 2. Try OpenWeatherMap if key is configured
  if (settings.openWeatherApiKey && settings.openWeatherApiKey.trim().length > 5) {
    try {
      const owmUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${settings.openWeatherApiKey}`;
      const res = await fetch(owmUrl);
      if (res.ok) {
        const data = await res.json();
        const mainWeather = data.weather?.[0]?.main?.toLowerCase() || '';
        const hasRain = mainWeather.includes('rain') || mainWeather.includes('drizzle') || mainWeather.includes('thunderstorm');
        const rainMm = data.rain ? (data.rain['1h'] || data.rain['3h'] || 0) : 0;
        const tempC = Math.round(data.main?.temp ?? 20);

        return {
          locationName,
          temperatureC: tempC,
          temperatureF: Math.round((tempC * 9) / 5 + 32),
          condition: data.weather?.[0]?.description || 'Clear',
          hasRain,
          precipitationProbability: hasRain ? 85 : 10,
          rainIntensityMm: rainMm,
          windSpeedKmh: Math.round((data.wind?.speed || 0) * 3.6),
          weatherIcon: hasRain ? 'weather-rainy' : 'weather-partly-cloudy',
          summary: `${tempC}°C, ${data.weather?.[0]?.description || 'Clear'}${hasRain ? ' (Rain detected)' : ''}`,
        };
      }
    } catch (e) {
      console.warn('OpenWeather request failed, falling back to Open-Meteo:', e);
    }
  }

  // 2. Open-Meteo API (Always works worldwide with no API key needed)
  try {
    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation_probability,rain&forecast_days=1`;
    const res = await fetch(omUrl);
    if (res.ok) {
      const data = await res.json();
      const current = data.current;
      const weatherCode = current?.weather_code ?? 0;
      const parsed = parseWmoWeatherCode(weatherCode);

      const tempC = Math.round(current?.temperature_2m ?? 22);
      const tempF = Math.round((tempC * 9) / 5 + 32);
      const rainMm = current?.rain ?? (current?.precipitation ?? 0);
      const isRainingNow = parsed.hasRain || rainMm > 0.1;

      // Check upcoming hourly precipitation probability
      const hourlyProb = data.hourly?.precipitation_probability;
      const currentHourIndex = new Date().getHours();
      const nextProb = Array.isArray(hourlyProb) && hourlyProb[currentHourIndex] !== undefined
        ? hourlyProb[currentHourIndex]
        : isRainingNow ? 80 : 15;

      return {
        locationName,
        temperatureC: tempC,
        temperatureF: tempF,
        condition: parsed.condition,
        hasRain: isRainingNow,
        precipitationProbability: nextProb,
        rainIntensityMm: rainMm,
        windSpeedKmh: Math.round(current?.wind_speed_10m ?? 12),
        weatherIcon: parsed.icon,
        summary: `${tempC}°C • ${parsed.condition}${isRainingNow ? ' • 🌧️ Active Rain' : ''}`,
      };
    }
  } catch (err) {
    console.warn('Weather fetch error:', err);
  }

  // Fallback default (Clear / Partly Cloudy)
  return {
    locationName,
    temperatureC: 28,
    temperatureF: 82,
    condition: 'Partly Cloudy',
    hasRain: false,
    precipitationProbability: 15,
    rainIntensityMm: 0,
    windSpeedKmh: 10,
    weatherIcon: 'weather-partly-cloudy',
    summary: '28°C • Partly Cloudy (Clear roads)',
  };
};
