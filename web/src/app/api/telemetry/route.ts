import { NextRequest, NextResponse } from "next/server";
import clientPromise from "@/lib/mongodb";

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

    const client = await clientPromise;
    const db = client.db("plant_monitor");
    const collection = db.collection("sensor_readings");

    const readingDocument = {
      temperature,
      humidity,
      soilMoisture,
      light,
      recordedAt: new Date(),
    };

    const insertResult = await collection.insertOne(readingDocument);

    return NextResponse.json(
      {
        message: "Szenzoradat sikeresen elmentve",
        insertedId: insertResult.insertedId,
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