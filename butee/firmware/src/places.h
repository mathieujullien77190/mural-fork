// Cotes de butee/src/sizes.ts, recopiées ; `npm run check:butee` dit si elles changent. En mm.
#pragma once
#include <math.h>

struct Place { const char* id; float x; };
const Place PLACES[] = {{"G1", -650}, {"G2", -903}, {"G3", -1156}, {"G4", -1409}, {"G5", -1662}, {"G6", -1915}, {"G7", -2168}, {"G8", -2421}, {"G9", -2674}};
const int COUNT = sizeof(PLACES) / sizeof(PLACES[0]);
const float TRAVEL_MIN = -68, TRAVEL_MAX = 215, HOME = -70;
const float HALF = 40, KERF = 2.6;

// Longueur coupée, bras en `u`, sans la correction de la place.
inline float lengthAt(int p, float u) { return -(PLACES[p].x + u + HALF) - KERF / 2; }
inline float armFor(int p, float length) { return -(length + KERF / 2 + HALF) - PLACES[p].x; }
// Course qui reste du côté le plus court ; négative : cette longueur ne passe pas.
inline float roomFor(int p, float length) {
  const float u = armFor(p, length);
  return fminf(u - TRAVEL_MIN, TRAVEL_MAX - u);
}
