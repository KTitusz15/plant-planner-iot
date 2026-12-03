#include <Arduino.h>
#include <DHT.h>
#include <WiFi.h>
#include <Wire.h>
#include <BH1750.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <time.h>

#define DHTPIN 4
#define DHTTYPE DHT22
#define SOIL_PIN 36

DHT dht(DHTPIN, DHTTYPE);
BH1750 lightMeter;

const char* ssid = "Pookie wifi yettel";
const char* password = "pookiemookie";

const char* serverName = "https://plant-planner-iot-beta.vercel.app/api/telemetry";
const char* apiKey = "8c8a687b07a05965b9b90f182ee81a84ca3c851783841bfe";

// Magyarország időzóna
const char* tzInfo = "CET-1CEST,M3.5.0,M10.5.0/3";

unsigned long previousMillis = 0;
const unsigned long timerInterval = 900000UL; // 15 perc

bool isQuietHoursLocal(int* outHour = nullptr) {
  struct tm timeinfo;
  if (!getLocalTime(&timeinfo, 2000)) {
    return false;
  }
  if (outHour != nullptr) {
    *outHour = timeinfo.tm_hour;
  }
  return (timeinfo.tm_hour >= 22 || timeinfo.tm_hour < 6);
}

void ensureWiFiConnected() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.println("Wi-Fi csatlakozás / újracsatlakozás...");
  WiFi.disconnect();
  WiFi.begin(ssid, password);

  unsigned long startAttempt = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - startAttempt < 12000UL) {
    delay(500);
    Serial.print(".");
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Wi-Fi csatlakoztatva! IP: " + WiFi.localIP().toString());
    configTzTime(tzInfo, "pool.ntp.org", "time.google.com");
  }
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  dht.begin();
  lightMeter.begin();

  Serial.println("\n--- ESP32 indul ---");
  ensureWiFiConnected();

  struct tm timeinfo;
  if (getLocalTime(&timeinfo, 5000)) {
    Serial.printf("Helyi idő szinkronizálva: %02d:%02d:%02d\n",
                  timeinfo.tm_hour, timeinfo.tm_min, timeinfo.tm_sec);
  }
  Serial.println("----------------------------------\n");
}

void loop() {
  unsigned long currentMillis = millis();

  if (currentMillis - previousMillis >= timerInterval) {
    previousMillis = currentMillis;

    ensureWiFiConnected();

    int localHour = -1;
    if (isQuietHoursLocal(&localHour)) {
      Serial.printf("Éjszakai szünet (22:00-06:00), aktuális óra: %02d — küldés kihagyva.\n", localHour);
      Serial.println("----------------------------------");
      return;
    }

    float rawHumidity = dht.readHumidity();
    float rawTemperature = dht.readTemperature();
    int rawSoilMoisture = analogRead(SOIL_PIN);
    float rawLux = lightMeter.readLightLevel();

    Serial.printf(
      "Nyers -> Hő: %.2f °C | Pára: %.2f %% | Talaj: %d | Fény: %.2f lx\n",
      rawTemperature,
      rawHumidity,
      rawSoilMoisture,
      rawLux
    );

    bool tempOk = isfinite(rawTemperature);
    bool humOk = isfinite(rawHumidity);
    bool soilOk = rawSoilMoisture >= 0;
    bool lightOk = isfinite(rawLux) && rawLux >= 0.0f;

    float temperature = tempOk ? rawTemperature : 0.0f;
    float humidity = humOk ? rawHumidity : 0.0f;
    int soilMoisture = soilOk ? rawSoilMoisture : 0;
    float light = lightOk ? rawLux : 0.0f;

    if (!tempOk || !humOk || !soilOk || !lightOk) {
      Serial.println("Figyelem: Hibás szenzorérték észlelve, 0-ra cserélve.");
    }

    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;

      http.begin(serverName);
      http.addHeader("Content-Type", "application/json");
      http.addHeader("x-api-key", apiKey);

      StaticJsonDocument<200> doc;
      doc["temperature"] = temperature;
      doc["humidity"] = humidity;
      doc["soilMoisture"] = soilMoisture;
      doc["light"] = light;

      String requestBody;
      serializeJson(doc, requestBody);

      Serial.print("JSON payload: ");
      Serial.println(requestBody);

      Serial.println("Adatok küldése a szerverre...");
      int httpResponseCode = http.POST(requestBody);

      if (httpResponseCode > 0) {
        Serial.print("HTTP kód: ");
        Serial.println(httpResponseCode);
        Serial.println(http.getString());
      } else {
        Serial.print("Hiba a küldés során. Hibakód: ");
        Serial.println(httpResponseCode);
      }

      http.end();
      Serial.println("----------------------------------");
    } else {
      Serial.println("Hiba: Nincs Wi-Fi kapcsolat!");
      Serial.println("----------------------------------");
    }
  }
}