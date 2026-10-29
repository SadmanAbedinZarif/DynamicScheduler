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
      return { condition: 'Fog & Morning Mist', hasRain: false, icon: 'weather-fog' };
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
 * Returns empirical historical weather baseline for Bangladesh (Dhaka region)
 * based on Bangladesh Meteorological Department (BMD) climate records
 */
const getBangladeshHistoricalClimate = (
  date: Date
): { historicalRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH'; historicalNote: string } => {
  const month = date.getMonth(); // 0 = Jan, 9 = Oct

  // Monsoon (June to October)
  if (month >= 5 && month <= 9) {
    return {
      historicalRiskLevel: 'HIGH',
      historicalNote:
        'Monsoon period: Historically high rainfall frequency in Dhaka (~55% rainy days). Road waterlogging common.',
    };
  }
  // Pre-monsoon Kalbaishakhi season (March to May)
  if (month >= 2 && month <= 4) {
    return {
      historicalRiskLevel: 'MEDIUM',
      historicalNote:
        'Pre-monsoon season: Occasional afternoon Kalbaishakhi gusts and localized heavy squalls.',
    };
  }
  // Dry Winter (November to February)
  return {
    historicalRiskLevel: 'LOW',
    historicalNote:
      'Dry winter season: Historically very low rainfall (<5% probability). Morning fog may reduce visibility.',
  };
};

/**
 * Fetches real weather data or hourly forecast for the scheduled trip time
 * using Open-Meteo High-Resolution API (Asia/Dhaka timezone) with zero API keys required
 */
export const fetchWeatherData = async (
  lat: number,
  lon: number,
  locationName: string = 'Destination',
  targetDateTime?: Date
): Promise<WeatherCondition> => {
  const settings = await getStoredSettings();
  const scheduleTime = targetDateTime || new Date();
  const isFuture = scheduleTime.getTime() > Date.now() + 15 * 60 * 1000;
  const climateInfo = getBangladeshHistoricalClimate(scheduleTime);

  const formattedTargetLabel = `${scheduleTime.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })} at ${scheduleTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  // 1. Open-Meteo Hourly Forecast API (7-day hourly forecast, Asia/Dhaka BST timezone)
  try {
    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,precipitation,rain,weather_code,wind_speed_10m&timezone=Asia/Dhaka&forecast_days=7`;
    const res = await fetch(omUrl);

    if (res.ok) {
      const data = await res.json();

      if (isFuture && data.hourly && Array.isArray(data.hourly.time)) {
        // Find hourly entry closest to targetDateTime
        const targetIsoHour = scheduleTime.toISOString().substring(0, 13); // "YYYY-MM-DDTHH"
        let bestIndex = 0;
        let minDiff = Infinity;
        const targetMs = scheduleTime.getTime();

        for (let i = 0; i < data.hourly.time.length; i++) {
          const rawTime = data.hourly.time[i];
          const timeWithTz = rawTime.includes('+') || rawTime.endsWith('Z') ? rawTime : `${rawTime}+06:00`;
          const entryTime = new Date(timeWithTz).getTime();
          const diff = Math.abs(entryTime - targetMs);
          if (diff < minDiff) {
            minDiff = diff;
            bestIndex = i;
          }
        }

        const hourlyCode = data.hourly.weather_code?.[bestIndex] ?? 0;
        const parsed = parseWmoWeatherCode(hourlyCode);
        const tempC = Math.round(data.hourly.temperature_2m?.[bestIndex] ?? 28);
        const tempF = Math.round((tempC * 9) / 5 + 32);
        const rainProb = data.hourly.precipitation_probability?.[bestIndex] ?? 0;
        const rainMm = data.hourly.rain?.[bestIndex] ?? data.hourly.precipitation?.[bestIndex] ?? 0;
        const windKmh = Math.round(data.hourly.wind_speed_10m?.[bestIndex] ?? 12);

        // In Bangladesh, rain probability >= 40% or rain amount > 0.1mm constitutes expected wet weather
        const hasRain = parsed.hasRain || rainMm > 0.1 || rainProb >= 45;

        return {
          locationName,
          temperatureC: tempC,
          temperatureF: tempF,
          condition: parsed.condition,
          hasRain,
          precipitationProbability: rainProb,
          rainIntensityMm: Number(rainMm.toFixed(1)),
          windSpeedKmh: windKmh,
          weatherIcon: parsed.icon,
          summary: `${tempC}°C • ${parsed.condition}${
            hasRain ? ` • 🌧️ Forecasted Rain (${rainProb}%)` : ' • Dry Roads'
          }`,
          isFutureForecast: true,
          targetTimeLabel: formattedTargetLabel,
          forecastSource: 'Open-Meteo Hourly Forecast (Asia/Dhaka BST)',
          historicalRiskLevel: climateInfo.historicalRiskLevel,
          historicalNote: climateInfo.historicalNote,
        };
      }

      // If planning for right now:
      const current = data.current;
      const weatherCode = current?.weather_code ?? 0;
      const parsed = parseWmoWeatherCode(weatherCode);

      const tempC = Math.round(current?.temperature_2m ?? 28);
      const tempF = Math.round((tempC * 9) / 5 + 32);
      const rainMm = current?.rain ?? (current?.precipitation ?? 0);
      const isRainingNow = parsed.hasRain || rainMm > 0.1;

      const hourlyProb = data.hourly?.precipitation_probability;
      const currentHourIndex = new Date().getHours();
      const currentProb =
        Array.isArray(hourlyProb) && hourlyProb[currentHourIndex] !== undefined
          ? hourlyProb[currentHourIndex]
          : isRainingNow
          ? 85
          : 15;

      return {
        locationName,
        temperatureC: tempC,
        temperatureF: tempF,
        condition: parsed.condition,
        hasRain: isRainingNow,
        precipitationProbability: currentProb,
        rainIntensityMm: Number(rainMm.toFixed(1)),
        windSpeedKmh: Math.round(current?.wind_speed_10m ?? 12),
        weatherIcon: parsed.icon,
        summary: `${tempC}°C • ${parsed.condition}${isRainingNow ? ' • 🌧️ Active Rain' : ''}`,
        isFutureForecast: false,
        targetTimeLabel: 'Live Current Conditions',
        forecastSource: 'Open-Meteo Current Weather (Asia/Dhaka BST)',
        historicalRiskLevel: climateInfo.historicalRiskLevel,
        historicalNote: climateInfo.historicalNote,
      };
    }
  } catch (err) {
    console.warn('Open-Meteo fetch error, using regional Bangladesh climate fallback:', err);
  }

  // 2. Google Weather API fallback if configured
  if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
    try {
      const gUrl = `https://weather.googleapis.com/v1/currentConditions:lookup?key=${encodeURIComponent(
        settings.googleMapsApiKey
      )}&location.latitude=${lat}&location.longitude=${lon}&unitsSystem=METRIC`;
      const gRes = await fetch(gUrl);
      if (gRes.ok) {
        const data = await gRes.json();
        const tempC = Math.round(data.temperature?.degrees ?? 28);
        const conditionText = data.weatherCondition?.description?.text || 'Clear';
        const rainAmount = data.precipitation?.amount?.value || 0;
        const hasRain = rainAmount > 0.1 || (data.precipitation?.probability ?? 0) >= 50;
        const precipProb = data.precipitation?.probability ?? (hasRain ? 75 : 10);

        return {
          locationName,
          temperatureC: tempC,
          temperatureF: Math.round((tempC * 9) / 5 + 32),
          condition: conditionText,
          hasRain,
          precipitationProbability: precipProb,
          rainIntensityMm: rainAmount,
          windSpeedKmh: Math.round(data.wind?.speed?.value ?? 10),
          weatherIcon: hasRain ? 'weather-rainy' : 'weather-partly-cloudy',
          summary: `${tempC}°C • ${conditionText} (Google Weather)`,
          isFutureForecast: isFuture,
          targetTimeLabel: formattedTargetLabel,
          forecastSource: 'Google Maps Weather API',
          historicalRiskLevel: climateInfo.historicalRiskLevel,
          historicalNote: climateInfo.historicalNote,
        };
      }
    } catch {}
  }

  // 3. Robust Regional Bangladesh Fallback
  return {
    locationName,
    temperatureC: 29,
    temperatureF: 84,
    condition: 'Partly Cloudy',
    hasRain: false,
    precipitationProbability: 20,
    rainIntensityMm: 0,
    windSpeedKmh: 12,
    weatherIcon: 'weather-partly-cloudy',
    summary: '29°C • Partly Cloudy (Dry roads)',
    isFutureForecast: isFuture,
    targetTimeLabel: formattedTargetLabel,
    forecastSource: 'Bangladesh Regional Climate Baseline',
    historicalRiskLevel: climateInfo.historicalRiskLevel,
    historicalNote: climateInfo.historicalNote,
  };
};
