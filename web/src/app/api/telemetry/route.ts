import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

export const dynamic = "force-dynamic";

function isQuietHoursBudapest(date = new Date()): boolean {
  const hourStr = new Intl.DateTimeFormat("hu-HU", {
    timeZone: "Europe/Budapest",
    hour: "2-digit",
    hour12: false,
  }).format(date);

  const hour = Number(hourStr);
  return Number.isFinite(hour) && (hour >= 22 || hour < 6);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawLimit = Number(searchParams.get("limit") ?? "20");
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 500)
      : 20;

    const client = await clientPromise;
    const db = client.db("plant_monitor");
    const collection = db.collection("sensor_readings");

    const readings = await collection
      .find({})
      .sort({ recordedAt: -1, _id: -1 })
      .limit(limit)
      .toArray();

    return NextResponse.json(
      {
        count: readings.length,
        latest: readings[0] ?? null,
        readings,
        quietHoursActive: isQuietHoursBudapest(),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Hiba a /api/telemetry GET végponton:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get("x-api-key");
    const expectedKey = process.env.IOT_API_KEY;

    if (!expectedKey || apiKey !== expectedKey) {
      return NextResponse.json(
        { error: "Unauthorized: érvénytelen vagy hiányzó API kulcs" },
        { status: 401 }
      );
    }

    if (isQuietHoursBudapest()) {
      return NextResponse.json(
        {
          message: "Éjszakai szünet (22:00–06:00), mérés nem került mentésre",
          skipped: true,
        },
        { status: 200 }
      );
    }

    const body = await req.json();
    const { temperature, humidity, soilMoisture, light } = body;

    const numbersValid =
      typeof temperature === "number" &&
      Number.isFinite(temperature) &&
      typeof humidity === "number" &&
      Number.isFinite(humidity) &&
      typeof soilMoisture === "number" &&
      Number.isFinite(soilMoisture) &&
      typeof light === "number" &&
      Number.isFinite(light);

    if (!numbersValid) {
      return NextResponse.json(
        { error: "Bad Request: a szenzorértékeknek érvényes számoknak kell lenniük" },
        { status: 400 }
      );
    }

    const invalidFields: string[] = [];
    if (temperature === 0) invalidFields.push("temperature");
    if (humidity === 0) invalidFields.push("humidity");
    if (soilMoisture === 0) invalidFields.push("soilMoisture");
    if (light === 0) invalidFields.push("light");

    const client = await clientPromise;
    const db = client.db("plant_monitor");
    const collection = db.collection("sensor_readings");

    const readingDocument = {
      temperature,
      humidity,
      soilMoisture,
      light,
      hasInvalidSensor: invalidFields.length > 0,
      invalidFields,
      recordedAt: new Date(),
    };

    const insertResult = await collection.insertOne(readingDocument);

    return NextResponse.json(
      {
        message: "Szenzoradat sikeresen elmentve",
        insertedId: insertResult.insertedId,
        invalidFields,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Hiba a /api/telemetry POST végponton:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}