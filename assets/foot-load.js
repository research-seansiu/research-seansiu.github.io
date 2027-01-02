// Illustrative sole coordinates [forward, lateral] in mm. The load acts along +y.
export const sole = [[-52, -38], [137, -55], [185, 0], [137, 55], [-52, 38]];
const corners = [sole[0], sole[1], sole[3], sole[4]];
const withCenter = [[0, 0], sole[1], sole[2], sole[3]];
const load = 400; // N

// A convex combination of the center and three toe sites gives both the
// requested path and an exact load split. The last two segments follow edges.
const frames = [
  [0,    [1, 0,   0,   0]],
  [0.5,  [0, 0.5, 0.5, 0]],
  [0.78, [0, 0,   1,   0]],
  [1,    [0, 0,   0.5, 0.5]]
];

function request(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const end = frames.findIndex(([time]) => time >= p && time > 0);
  const [startTime, a] = frames[end - 1];
  const [endTime, b] = frames[end];
  const t = (p - startTime) / (endTime - startTime);
  const u = t * t * (3 - 2 * t);
  const weights = a.map((w, i) => w + u * (b[i] - w));
  const target = [0, 1].map(axis =>
    weights.reduce((sum, w, i) => sum + w * withCenter[i][axis], 0)
  );
  return {target, weights};
}

export function pathAt(progress) {
  return request(progress).target;
}

function cornerWeights([x, z]) {
  const [heelX, heelWidth] = sole[4];
  const [toeX, toeWidth] = sole[3];
  const toe = (x - heelX) / (toeX - heelX);
  const halfWidth = (1 - toe) * heelWidth + toe * toeWidth;
  const near = (1 + z / halfWidth) / 2;
  return [(1 - toe) * (1 - near), toe * (1 - near), toe * near, (1 - toe) * near];
}

export function sample(progress, virtual = false) {
  const {target, weights} = request(progress);
  const [x, z] = target;
  // |z| stays below the narrower heel half-width. Only the front edge
  // can limit the four corners, so projection preserves the lateral offset.
  const achieved = virtual ? target : [Math.min(x, sole[1][0]), z];
  const sites = virtual ? withCenter : corners;
  const forces = (virtual ? weights : cornerWeights(achieved)).map(w => load * w);
  const error = x - achieved[0];
  const torque = load * error / 1000; // residual moment magnitude in N·m
  return {sites, target, achieved, forces, error, torque};
}
