// src/components/WeatherMetrics.jsx
import { Thermometer, Droplets, Wind, Cloud } from 'lucide-react';
import { formatWithUnit } from '../services/format';

export default function WeatherMetrics({ weather }) {
  if (!weather) return null;

  const metrics = [
    {
      label: 'Feels Like',
      value: formatWithUnit(weather.feelsLike, '°C'),
      Icon: Thermometer,
      accent: '#FF1E27',
    },
    {
      label: 'Humidity',
      value: formatWithUnit(weather.humidity, '%'),
      Icon: Droplets,
      accent: '#00FFCC',
    },
    {
      label: 'Wind',
      value: formatWithUnit(weather.windSpeed, ' m/s', 1),
      Icon: Wind,
      accent: '#7B2CBF',
    },
    {
      label: 'Cloud Cover',
      value: formatWithUnit(weather.cloudCover, '%'),
      Icon: Cloud,
      accent: '#00FFCC',
    },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
      {metrics.map(({ label, value, Icon, accent }) => (
        <div
          key={label}
          className="rounded-xl bg-[#161224] border border-white/10 p-4 flex flex-col items-start gap-3 shadow-lg shadow-black/30"
        >
          <div
            className="rounded-lg p-2"
            style={{ backgroundColor: `${accent}1A`, color: accent }}
          >
            <Icon size={20} />
          </div>
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wider text-[#A0A0B0]">
              {label}
            </p>
            <p className="text-lg font-semibold text-[#E0E0E0]">{value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
