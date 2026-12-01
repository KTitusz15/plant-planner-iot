"use client";

import { useCallback, useEffect, useState } from "react";

interface SensorReading {
  _id: string;
  temperature: number;
  humidity: number;
  soilMoisture: number;
  light: number;
  recordedAt: string;
}

interface TelemetryResponse {
  count: number;
  latest: SensorReading | null;
  readings: SensorReading[];
}

function formatDateTime(isoString: string) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString("hu-HU", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function TelemetryDashboard() {
  const [data, setData] = useState<TelemetryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTelemetry = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/telemetry?limit=15", {
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const json: TelemetryResponse = await res.json();
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Nem sikerült betölteni az adatokat."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTelemetry();
  }, [loadTelemetry]);

  const latest = data?.latest ?? null;
  const readings = data?.readings ?? [];

  return (
    <section className="mx-auto max-w-4xl space-y-6 p-6 text-stone-100">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Növény-monitor telemetria
          </h1>
          <p className="text-sm text-stone-400">
            {latest
              ? `Utolsó mérés: ${formatDateTime(latest.recordedAt)} (15 perces ciklus)`
              : "Még nincs rögzített mérés"}
          </p>
        </div>

        <button
          type="button"
          onClick={loadTelemetry}
          className="rounded-lg border border-stone-700 bg-stone-900 px-3.5 py-2 text-sm font-medium text-stone-100 transition hover:bg-stone-800"
        >
          Frissítés
        </button>
      </div>

      {loading && (
        <p className="text-sm text-stone-400">Szenzoradatok betöltése...</p>
      )}

      {error && (
        <div className="rounded-xl border border-red-800/70 bg-red-950/50 p-4 text-sm text-red-200">
          Hiba a lekérés során: {error}
        </div>
      )}

      {latest && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Hőmérséklet
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {latest.temperature.toFixed(1)} °C
            </p>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Páratartalom
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {latest.humidity.toFixed(1)} %
            </p>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Talajnedvesség
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {latest.soilMoisture} %
            </p>
          </div>

          <div className="rounded-xl border border-stone-800 bg-stone-900/80 p-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Fényerő
            </p>
            <p className="mt-1 text-2xl font-semibold">
              {latest.light.toFixed(1)} lx
            </p>
          </div>
        </div>
      )}

      {readings.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-stone-800 bg-stone-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-800 text-xs uppercase text-stone-400">
              <tr>
                <th className="px-4 py-3">Időpont</th>
                <th className="px-4 py-3">Hőm.</th>
                <th className="px-4 py-3">Pára</th>
                <th className="px-4 py-3">Talaj</th>
                <th className="px-4 py-3">Fény</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {readings.map((item) => (
                <tr key={item._id} className="hover:bg-stone-800/30">
                  <td className="px-4 py-2.5 text-stone-300">
                    {formatDateTime(item.recordedAt)}
                  </td>
                  <td className="px-4 py-2.5">{item.temperature.toFixed(1)} °C</td>
                  <td className="px-4 py-2.5">{item.humidity.toFixed(1)} %</td>
                  <td className="px-4 py-2.5">{item.soilMoisture} %</td>
                  <td className="px-4 py-2.5">{item.light.toFixed(1)} lx</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}