// Sizes in, counts out. The page uses it straight away, the 3D drawing uses it later.
export const RISE_MAX = 7.75, GUARD_FROM = 30;

export function count({ width, depth, height, rail, stairs }) {
  const guard = height >= GUARD_FROM, railed = guard || rail !== 'none', risers = Math.ceil(height / RISE_MAX), hasStairs = stairs !== 'none';
  return {
    area: width * depth,
    joists: Math.ceil((width * 12) / 16) + 1,
    boards: Math.ceil((depth * 12) / 5.7) * width,
    rail: railed ? width + 2 * depth - (hasStairs ? 4 : 0) : 0,
    risers: hasStairs ? risers : 0,
    rise: height / risers,
    guard,
    // Denver Community Planning and Development, residential decks page
    denver: height >= 30 ? 'Zoning permit and building permit' : height >= 12 ? 'Zoning permit' : 'Under both permit heights',
  };
}

export const feet = (n) => { const f = Math.floor(n / 12), i = n % 12; return n < 24 ? `${n} in.` : `${f} ft${i ? ` ${i} in.` : ''}`; };
