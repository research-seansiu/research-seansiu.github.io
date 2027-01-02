// A classroom example with a centered vertical push. Coordinates are in
// drawing units. The dashed mid-heel mark represents two equal reactions.
export const sole = [[-52,-38], [137,-55], [185,0], [137,55], [-52,38]];
const [back, front, tip, otherFront, otherBack] = sole;
const midpoint = [back[0], 0];
const layouts = [
  [back, front, otherFront, otherBack],
  [midpoint, front, tip, otherFront]
];

// The two sides carry equal shares. Balance a unit push between adjacent
// rows of supports. Once the front row is saturated, it cannot pull the
// heel down. A free end then tends to tip about that row.
export function sample(progress, includeToe) {
  const p = Math.min(1, Math.max(0, progress));
  const x = back[0] + p * (tip[0] - back[0]);
  const forward = Math.min(1, (x - back[0]) / (front[0] - back[0]));
  const rear = 1 - forward;
  const beyond = Math.max(0, x - front[0]) / (tip[0] - front[0]);
  const toe = includeToe ? beyond : 0;
  const each = (forward - toe) / 2;
  const shares = includeToe ? [rear, each, toe, each] : [rear/2, each, each, rear/2];
  // Exaggerate the tipping direction for visibility. This is a comparison
  // of flat poses, not a time integration or an equilibrium angle.
  const tilt = includeToe ? 0 : 0.225 * beyond;
  return {x, tilt, shares, sites: layouts[Number(includeToe)], includeToe};
}
