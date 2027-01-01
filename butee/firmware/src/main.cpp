// Butée automatique : le téléphone donne une longueur, la carte dit à quelle place poser l'outil, le reconnaît par sa puce, et amène le bras.
// Compilé, jamais chargé sur une carte ni essayé. Rien ne bouge sans un appui, et tout s'arrête si le téléphone se tait.
#include <Arduino.h>
#include <MFRC522.h>
#include <Preferences.h>
#include <SPI.h>
#include <WebServer.h>
#include <WiFi.h>
#include "page.h"
#include "places.h"

// ---- branchement ----
const int STEP = 26, DIR = 27, ENABLE = 25;
// Contact fermé au repos, entre la broche et G : un fil coupé arrête tout.
const int LIMIT = 33;
const int RFID_SS = 5, RFID_RST = 22; // SCK 18, MISO 19, MOSI 23 ; en 3,3 V, jamais 5 V

// ---- réglages ----
const float STEPS = 800;                                   // pas par mm : 200 pas, 1/8, vis de 2 mm par tour
const bool REVERSED = false;                               // à changer si le bras part du mauvais côté
const float FAST = 15, SLOW = 5, TOUCH = 1, ACCEL = 100;   // mm/s, mm/s²
const float BACKLASH = 1;                                  // dernier millimètre toujours vers la lame
const uint32_t SILENCE = 1500;                             // ms sans téléphone : arrêt

enum Order { NOTHING, GO, GO_HOME };
volatile Order order = NOTHING;
volatile bool halt = false, moving = false, homed = false, ready = false;
volatile int place = -1;
volatile bool tagSeen = false;
volatile uint32_t heard = 0;
volatile float wanted = 0;
volatile int32_t at = 0; // pas, depuis le milieu de l'outil
const char* volatile trouble = "";

Preferences store;
WebServer web(80);
MFRC522 rfid(RFID_SS, RFID_RST);
String tags[COUNT], tag;
float fix[COUNT];
bool known[COUNT];
SemaphoreHandle_t lock; // puces et corrections, lues par deux cœurs

float arm() { return at / STEPS; }
bool limitHit() { return digitalRead(LIMIT) == HIGH; }

enum Reason { ARRIVED, HALTED, TOUCHED };
/** Va en `goal`, en freinant toujours en douceur, sauf au contact. `until` : s'arrête quand le contact prend cet état. */
Reason travel(float goal, float speed, int until = -1) {
  const int32_t end = lroundf(goal * STEPS);
  const int way = end > at ? 1 : -1;
  digitalWrite(DIR, (way > 0) != REVERSED);
  delayMicroseconds(20);
  const float top = speed * STEPS, gain = 2 * ACCEL * STEPS, start = 0.5f * STEPS;
  int32_t left = abs(end - at), done = 0;
  bool stopped = false;
  uint32_t last = micros();
  while (left > 0) {
    const bool hit = limitHit();
    if (until >= 0 && hit == (until == 1)) return TOUCHED;
    // le contact ne doit jamais être touché en travail : la position est fausse
    if (until < 0 && hit) return TOUCHED;
    float now = min(top, sqrtf(start * start + gain * min(done, left)));
    if (!stopped && (halt || millis() - heard > SILENCE)) {
      stopped = true;
      left = min(left, (int32_t)((now * now - start * start) / gain) + 1);
      now = min(top, sqrtf(start * start + gain * min(done, left)));
    }
    const uint32_t gap = 1e6f / now;
    while (micros() - last < gap) {}
    last = micros();
    digitalWrite(STEP, HIGH);
    delayMicroseconds(3);
    digitalWrite(STEP, LOW);
    at = at + way;
    done++;
    left--;
  }
  return stopped ? HALTED : ARRIVED;
}

void fail(const char* why, bool lost) {
  trouble = why;
  if (lost) homed = false;
}

void goHome() {
  homed = false;
  at = 0;
  if (limitHit()) {
    const Reason off = travel(8, SLOW, 0);
    if (off == HALTED) return fail("Arrêté. Refais le retour au départ.", true);
    if (off == ARRIVED) return fail("Contact de départ : fil coupé, ou coincé.", true);
  }
  for (const float speed : {SLOW, TOUCH}) {
    const Reason hit = travel(arm() - 300, speed, 1);
    if (hit == HALTED) return fail("Arrêté. Refais le retour au départ.", true);
    if (hit == ARRIVED) return fail("Contact de départ jamais touché.", true);
    at = lroundf(HOME * STEPS);
    if (travel(HOME + 8, SLOW, 0) != TOUCHED) return fail("Contact de départ coincé.", true);
  }
  if (travel(TRAVEL_MIN, SLOW) != ARRIVED) return fail("Contact encore touché : règle-le.", true);
  homed = true;
}

void goTo(float u) {
  // la lame est toujours à droite
  const float before = u - BACKLASH;
  for (const float goal : {before, u}) {
    const Reason end = travel(goal, goal == u ? SLOW : FAST);
    if (end == TOUCHED) return fail("Contact touché : refais le retour au départ.", true);
    if (end == HALTED) return fail("Arrêté.", false);
  }
  ready = true;
}

// ---- puce ----
void readTag() {
  static int missed = 0;
  byte answer[2], size = sizeof(answer);
  const MFRC522::StatusCode woken = rfid.PICC_WakeupA(answer, &size);
  const bool seen = (woken == MFRC522::STATUS_OK || woken == MFRC522::STATUS_COLLISION) && rfid.PICC_ReadCardSerial();
  String id;
  if (seen) {
    for (byte i = 0; i < rfid.uid.size; i++) id += String(rfid.uid.uidByte[i] < 16 ? "0" : "") + String(rfid.uid.uidByte[i], HEX);
    rfid.PICC_HaltA();
    missed = 0;
  } else if (++missed < 3) return;
  xSemaphoreTake(lock, portMAX_DELAY);
  const bool changed = id != tag;
  tag = id;
  int found = -1;
  for (int i = 0; seen && i < COUNT; i++) if (tags[i] == id) found = i;
  xSemaphoreGive(lock);
  if (changed) ready = false;
  tagSeen = seen;
  place = found;
}

// ---- téléphone ----
int placeNamed(const String& id) {
  for (int i = 0; i < COUNT; i++) if (id == PLACES[i].id) return i;
  return -1;
}
/** Seule la page de la carte peut commander : une autre page du téléphone n'a pas le droit d'envoyer cet en-tête. */
bool allowed() {
  if (web.header("X-Butee") == "1") return true;
  web.send(403, "text/plain; charset=utf-8", "Refusé");
  return false;
}
void answer(const char* why) { web.send(*why ? 409 : 200, "text/plain; charset=utf-8", why); }

void sendState() {
  heard = millis();
  const float length = web.arg("mm").toFloat();
  String ask;
  xSemaphoreTake(lock, portMAX_DELAY);
  // la place où il reste le plus de course d'abord
  bool used[COUNT] = {};
  for (int n = 0; length > 0 && n < COUNT; n++) {
    int best = -1;
    float most = 0;
    for (int i = 0; i < COUNT; i++) {
      const float room = roomFor(i, length - fix[i]);
      if (!used[i] && room >= most) { best = i; most = room; }
    }
    if (best < 0) break;
    used[best] = true;
    ask += String(ask.isEmpty() ? "" : ",") + "\"" + PLACES[best].id + "\"";
  }
  const int p = place;
  const float now = p < 0 ? 0 : lengthAt(p, arm()) + fix[p];
  const bool sure = p >= 0 && known[p];
  xSemaphoreGive(lock);
  String all;
  for (int i = 0; i < COUNT; i++) all += String(i ? "," : "") + "\"" + PLACES[i].id + "\"";
  const auto yes = [](bool v) { return v ? "true" : "false"; };
  web.send(200, "application/json", String("{\"ask\":[") + ask + "],\"places\":[" + all + "],\"place\":\"" + (p < 0 ? "" : PLACES[p].id) + "\",\"tag\":" + yes(tagSeen) + ",\"homed\":" + yes(homed) + ",\"moving\":" + yes(moving) + ",\"ready\":" + yes(ready) + ",\"known\":" + yes(sure) + ",\"length\":" + String(now, 2) + ",\"error\":\"" + trouble + "\"}");
}
const char* begin(Order what) {
  if (moving || order != NOTHING) return "Il bouge déjà.";
  if (place < 0) return "Outil pas posé, ou puce inconnue.";
  halt = false;
  ready = false;
  trouble = "";
  heard = millis();
  order = what;
  return "";
}
void askGo() {
  if (!allowed()) return;
  const float length = web.arg("mm").toFloat();
  const int p = place;
  if (!homed) return answer("Fais d’abord le retour au départ.");
  if (p < 0) return answer("Outil pas posé, ou puce inconnue.");
  xSemaphoreTake(lock, portMAX_DELAY);
  const float nominal = length - fix[p];
  xSemaphoreGive(lock);
  if (!(length > 0) || !(roomFor(p, nominal) >= 0)) return answer("Cette longueur ne passe pas à cette place.");
  if (moving || order != NOTHING) return answer("Il bouge déjà.");
  wanted = armFor(p, nominal);
  answer(begin(GO));
}
void learn() {
  if (!allowed()) return;
  const int p = placeNamed(web.arg("place"));
  if (p < 0 || !tagSeen || moving) return answer("Puce pas lue.");
  xSemaphoreTake(lock, portMAX_DELAY);
  for (int i = 0; i < COUNT; i++) if (i != p && tags[i] == tag) { tags[i] = ""; store.remove((String("t") + PLACES[i].id).c_str()); }
  tags[p] = tag;
  store.putString((String("t") + PLACES[p].id).c_str(), tag);
  xSemaphoreGive(lock);
  answer("");
}
void calibrate() {
  if (!allowed()) return;
  const float real = web.arg("mm").toFloat();
  const int p = place;
  if (moving || !homed || p < 0) return answer("Pose l’outil et fais le retour au départ.");
  const float off = real - lengthAt(p, arm());
  if (!(fabsf(off) <= 20)) return answer("Plus de 2 cm d’écart : vérifie la place et la mesure.");
  xSemaphoreTake(lock, portMAX_DELAY);
  fix[p] = off;
  known[p] = true;
  store.putFloat((String("f") + PLACES[p].id).c_str(), off);
  xSemaphoreGive(lock);
  ready = false;
  answer("");
}
void serve(void*) {
  for (;;) {
    web.handleClient();
    delay(2);
  }
}

void setup() {
  Serial.begin(115200);
  digitalWrite(ENABLE, HIGH);
  for (const int pin : {STEP, DIR, ENABLE}) pinMode(pin, OUTPUT);
  pinMode(LIMIT, INPUT_PULLUP);
  lock = xSemaphoreCreateMutex();
  store.begin("butee");
  for (int i = 0; i < COUNT; i++) {
    const String id = PLACES[i].id;
    tags[i] = store.getString(("t" + id).c_str(), "");
    known[i] = store.isKey(("f" + id).c_str());
    fix[i] = store.getFloat(("f" + id).c_str(), 0);
  }
  SPI.begin();
  rfid.PCD_Init();
  // mot de passe tiré au sort une fois, jamais écrit dans le programme
  WiFi.mode(WIFI_AP);
  String pass = store.getString("pass", "");
  if (pass.length() < 8) {
    for (int i = 0; i < 10; i++) pass += char('0' + esp_random() % 10);
    store.putString("pass", pass);
  }
  WiFi.softAP("Butee-scie", pass.c_str(), 1, 0, 1);
  Serial.printf("Wi-Fi Butee-scie, mot de passe %s, puis http://192.168.4.1\n", pass.c_str());
  const char* wantedHeaders[] = {"X-Butee"};
  web.collectHeaders(wantedHeaders, 1);
  web.on("/", HTTP_GET, [] { web.send_P(200, "text/html; charset=utf-8", PAGE); });
  web.on("/state", HTTP_GET, sendState);
  web.on("/go", HTTP_POST, askGo);
  web.on("/home", HTTP_POST, [] { if (allowed()) answer(begin(GO_HOME)); });
  web.on("/stop", HTTP_POST, [] { halt = true; web.send(200, "text/plain", ""); });
  web.on("/learn", HTTP_POST, learn);
  web.on("/cal", HTTP_POST, calibrate);
  web.begin();
  // la page sur un cœur, le moteur sur l'autre : elle répond pendant qu'il tourne
  xTaskCreatePinnedToCore(serve, "page", 8192, nullptr, 1, nullptr, 0);
}

void loop() {
  if (order != NOTHING) {
    moving = true;
    digitalWrite(ENABLE, LOW);
    delay(5);
    if (order == GO_HOME) goHome();
    else goTo(wanted);
    moving = false;
    order = NOTHING;
    return;
  }
  static uint32_t last = 0;
  if (millis() - last > 300) {
    last = millis();
    readTag();
  }
  delay(5);
}
