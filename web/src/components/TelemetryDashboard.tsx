"use client";

import { useCallback, useEffect, useState } from "react";

interface SensorReading {
  _id: string;
  temperature: number;
  humidity: number;
  soilMoisture: number;
  light: number;
  hasInvalidSensor?: boolean;
  invalidFields?: string[];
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

function isFieldInvalid(reading: SensorReading | null, field: string) {
  return Boolean(reading?.invalidFields?.includes(field));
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

  // Hibás (0-ra cserélt) mérések kiszűrése szenzoronként a grafikonokhoz/átlagokhoz
  const validTempReadings = readings.filter(
    (r) => !r.invalidFields?.includes("temperature")
  );
  const validHumidityReadings = readings.filter(
    (r) => !r.invalidFields?.includes("humidity")
  );
  const validSoilReadings = readings.filter(
    (r) => !r.invalidFields?.includes("soilMoisture")
  );
  const validLightReadings = readings.filter(
    (r) => !r.invalidFields?.includes("light")
  );

  // Használatra kész szűrt sorozatok (ha később grafikont kötsz be)
  void validTempReadings;
  void validHumidityReadings;
  void validSoilReadings;
  void validLightReadings;

  return (
    <section className="mx-auto max-w-4xl space-y-6 p-6 text-[#1E2621]">
      {/* Fejléc blokk */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#1E2621] bg-[#E8EFE9] p-5 shadow-[3px_3px_0px_#1E2621]">
        <div className="space-y-1">
          <span className="inline-block rounded-lg border border-[#1E2621] bg-[#D5E4D8] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#23382B]">
            ESP32 // 15M CIKLUS
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2621]">
            Növény-monitor telemetria
          </h1>
          <p className="text-xs font-medium text-[#47564C]">
            {latest
              ? `Utolsó mérés: ${formatDateTime(latest.recordedAt)}`
              : "Még nincs rögzített mérés"}
          </p>
        </div>

        <button
          type="button"
          onClick={loadTelemetry}
          className="cursor-pointer rounded-xl border-2 border-[#1E2621] bg-[#F4F2EC] px-4 py-2 text-sm font-semibold text-[#1E2621] shadow-[2px_2px_0px_#1E2621] transition hover:bg-[#DCE9DE] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
        >
          Frissítés
        </button>
      </div>

      {loading && (
        <div className="rounded-xl border-2 border-[#1E2621] bg-[#FAF9F5] p-4 text-sm font-medium text-[#47564C]">
          Szenzoradatok betöltése...
        </div>
      )}

      {error && (
        <div className="rounded-xl border-2 border-[#1E2621] bg-[#F7DFDA] p-4 text-sm font-semibold text-[#5C1D16] shadow-[2px_2px_0px_#1E2621]">
          Hiba a lekérés során: {error}
        </div>
      )}

      {/* 4 fő mutatókártya */}
      {latest && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border-2 border-[#1E2621] bg-[#FAF9F5] p-4 shadow-[3px_3px_0px_#1E2621]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F6155]">
              Hőmérséklet
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E2621]">
              {isFieldInvalid(latest, "temperature")
                ? "Hibás (0)"
                : `${latest.temperature.toFixed(1)} °C`}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#1E2621] bg-[#FAF9F5] p-4 shadow-[3px_3px_0px_#1E2621]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F6155]">
              Páratartalom
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E2621]">
              {isFieldInvalid(latest, "humidity")
                ? "Hibás (0)"
                : `${latest.humidity.toFixed(1)} %`}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#1E2621] bg-[#FAF9F5] p-4 shadow-[3px_3px_0px_#1E2621]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F6155]">
              Talajnedvesség
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E2621]">
              {isFieldInvalid(latest, "soilMoisture")
                ? "Hibás (0)"
                : `${latest.soilMoisture}`}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#1E2621] bg-[#FAF9F5] p-4 shadow-[3px_3px_0px_#1E2621]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#4F6155]">
              Fényerő
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E2621]">
              {isFieldInvalid(latest, "light")
                ? "Hibás (0)"
                : `${latest.light.toFixed(1)} lx`}
            </p>
          </div>
        </div>
      )}

      {/* Legutóbbi mérések táblázata */}
      {readings.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border-2 border-[#1E2621] bg-[#FAF9F5] shadow-[3px_3px_0px_#1E2621]">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="border-b-2 border-[#1E2621] bg-[#E8EFE9] text-xs font-semibold uppercase tracking-wider text-[#23382B]">
              <tr>
                <th className="px-4 py-3">Időpont</th>
                <th className="px-4 py-3">Hőm.</th>
                <th className="px-4 py-3">Pára</th>
                <th className="px-4 py-3">Talaj</th>
                <th className="px-4 py-3">Fény</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2621]/15">
              {readings.map((item) => (
                <tr
                  key={item._id}
                  className={
                    item.hasInvalidSensor
                      ? "bg-[#EFF4EE]/70 text-[#68756C]"
                      : "transition hover:bg-[#E8EFE9]/50"
                  }
                >
                  <td className="px-4 py-2.5 font-medium text-[#2E3A32]">
                    {formatDateTime(item.recordedAt)}
                  </td>
                  <td className="px-4 py-2.5">
                    {isFieldInvalid(item, "temperature")
                      ? "0 (hibás)"
                      : `${item.temperature.toFixed(1)} °C`}
                  </td>
                  <td className="px-4 py-2.5">
                    {isFieldInvalid(item, "humidity")
                      ? "0 (hibás)"
                      : `${item.humidity.toFixed(1)} %`}
                  </td>
                  <td className="px-4 py-2.5">
                    {isFieldInvalid(item, "soilMoisture")
                      ? "0 (hibás)"
                      : `${item.soilMoisture}`}
                  </td>
                  <td className="px-4 py-2.5">
                    {isFieldInvalid(item, "light")
                      ? "0 (hibás)"
                      : `${item.light.toFixed(1)} lx`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}