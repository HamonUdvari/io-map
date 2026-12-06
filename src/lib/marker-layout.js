// Push apart the markers that overlap, for one whole zoom level.
//
// Each marker has a true place (its anchor) and a radius. The pass moves the
// markers as little as possible until no two overlap: a pull toward the
// anchor that fades out, then a push out of each overlap. A marker with more
// organisations moves less.
//
// The result must not depend on chance or on the view, or the markers would
// move against the map during a pan: the order is fixed (sorted by id), the
// number of rounds is fixed, and there are no random numbers. The caller
// gives all markers of the level, not only the visible ones.

const TILE = 256; // px: the size of the world at zoom level 0

// Web Mercator, in px of the world at the whole zoom level `z` (y down).
export function worldPx([lon, lat], z) {
  const size = TILE * 2 ** z;
  const y =
    0.5 -
    Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  return [((lon + 180) / 360) * size, y * size];
}

// Two markers at exactly one place part in a fixed direction: by category
// when the categories differ, else by their order.
const KIND_ANGLE = {
  pr: 210,
  ngo: 330,
  io: 90,
  special: 30,
  neutral: 150,
  cluster: 270,
};
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// px: an overlap smaller than this is no overlap. Without it the push never
// ends: three circles in a row pass an ever smaller rest to each other.
const SETTLED = 0.01;
// The limit of the rounds that only push. A small marker between two large
// clusters needs many: the clusters move little for each push. On the real
// data the longest case took fewer than 400.
const SETTLE_ROUNDS = 1500;

/**
 * @param {{id: string, x: number, y: number, r: number, weight: number, kind: string, dx?: number, dy?: number}[]} markers
 *   x, y: the true place in px; r: the drawn radius; weight: the number of
 *   organisations; kind: the category key, or "cluster" for a mixed cluster;
 *   dx, dy: where the marker starts, as an offset from the true place (the
 *   dots of one address start in a small cloud)
 * @param {{gap?: number, rounds?: number, pull?: number}} [options]
 *   gap: the smallest distance between two circles, in px
 * @returns {Map<string, [number, number]>} id -> the offset from the true place
 */
export function pushApart(markers, { gap = 1, rounds = 60, pull = 0.12 } = {}) {
  const bodies = markers
    .map((m) => ({
      ...m,
      ax: m.x,
      ay: m.y,
      x: m.x + (m.dx ?? 0),
      y: m.y + (m.dy ?? 0),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((body, order) => ({ ...body, order }));
  const n = bodies.length;

  // Only neighbours can overlap. The bodies are kept in the order of x, and a
  // body is tested against the next ones up to this distance in x. That
  // makes a round about as cheap as the number of bodies, not its square.
  const reach = 2 * Math.max(0, ...bodies.map((b) => b.r)) + gap;
  const byX = [...bodies];
  // Insertion sort: the order changes little from one round to the next.
  // Bodies with the same x keep their order, so the result has no chance in
  // it.
  const sortByX = () => {
    for (let i = 1; i < n; i++) {
      const body = byX[i];
      let j = i - 1;
      for (; j >= 0 && byX[j].x > body.x; j--) byX[j + 1] = byX[j];
      byX[j + 1] = body;
    }
  };

  // One round of pushes. A push can move a body out of the order of x; the
  // next round sorts again and finds a pair that this round missed. A round
  // without a push moved nothing, so its "no overlap" is exact.
  const resolve = () => {
    sortByX();
    let hits = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n && byX[j].x - byX[i].x < reach; j++) {
        // a: the first of the two in the fixed order (by id)
        const [a, b] =
          byX[i].order < byX[j].order ? [byX[i], byX[j]] : [byX[j], byX[i]];
        const min = a.r + b.r + gap;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (dx >= min || dx <= -min || dy >= min || dy <= -min) continue;
        let d = Math.hypot(dx, dy);
        if (d >= min - SETTLED) continue;
        // at exactly one place: part by the full distance, in a fixed direction
        const same = d < 1e-6;
        if (same) {
          const angle =
            a.kind !== b.kind
              ? ((KIND_ANGLE[b.kind] ?? 0) * Math.PI) / 180
              : GOLDEN * (a.order * 7 + b.order);
          dx = Math.cos(angle);
          dy = -Math.sin(angle);
          d = 1;
        }
        const push = same ? min : min - d;
        const ux = dx / d;
        const uy = dy / d;
        // the heavier marker moves less
        const share = b.weight / (a.weight + b.weight);
        a.x -= ux * push * share;
        a.y -= uy * push * share;
        b.x += ux * push * (1 - share);
        b.y += uy * push * (1 - share);
        hits++;
      }
    }
    return hits;
  };

  for (let round = 0; round < rounds; round++) {
    const k = pull * (1 - round / rounds);
    for (const b of bodies) {
      b.x += (b.ax - b.x) * k;
      b.y += (b.ay - b.y) * k;
    }
    resolve();
  }
  // then only pushes, until a round finds no overlap
  for (let round = 0; round < SETTLE_ROUNDS; round++)
    if (resolve() === 0) break;

  return new Map(bodies.map((b) => [b.id, [b.x - b.ax, b.y - b.ay]]));
}
