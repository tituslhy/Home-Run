// MET ranges for recorded workouts. Shared by the offline app and the MCP connector.
const MET = {
  gym: [3.5, 5],
  home: [3, 5],
  girls: [3, 3.5],
  walk: [3, 4.8],
  // 2024 Adult Compendium, stationary cycling: 01214 (50 W, light, 4.0 MET)
  // to 01216 (60 W, light to moderate, 5.0 MET). https://pacompendium.com/bicycling/
  bike: [4, 5],
};

export const validWeight = (kg) => Number.isFinite(kg) && kg > 0;

/** Keep the original weight on new records. Older records have no snapshot. */
export function calories(gig, currentKg) {
  const kg = gig.weightKg ?? currentKg, type = gig.kind ?? gig.place;
  if (!validWeight(kg) || !Number.isFinite(gig.seconds) || gig.seconds <= 0 || !Object.hasOwn(MET, type)) return null;
  const actualMinutes = gig.seconds / 60; // gig.minutes is the plan for strength workouts
  return MET[type].map((met) => met * kg * actualMinutes / 60);
}

/** Round only for display, after adding any ranges. Keep a range even for a short workout. */
export function aboutKcal(range) {
  if (!range) return '';
  let [low, high] = range.map((n) => Math.round(n / 10) * 10);
  if (low === high) {
    if (low > 0 && (range[0] + range[1]) / 2 < low) low -= 10;
    else high += 10;
  }
  return `about ${low} to ${high} kcal`;
}
