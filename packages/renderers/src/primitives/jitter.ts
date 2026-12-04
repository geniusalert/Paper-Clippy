export interface Point {
  x: number;
  y: number;
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

export function jitterPoint(point: Point, amplitude: number, seed: number): Point {
  const random = seededRandom(seed);
  const boundedAmplitude = Math.max(0, Number.isFinite(amplitude) ? amplitude : 0);
  return {
    x: point.x + (random() * 2 - 1) * boundedAmplitude,
    y: point.y + (random() * 2 - 1) * boundedAmplitude,
  };
}

export function jitterPoints(points: readonly Point[], amplitude: number, seed: number): Point[] {
  const random = seededRandom(seed);
  const boundedAmplitude = Math.max(0, Number.isFinite(amplitude) ? amplitude : 0);
  return points.map(({ x, y }) => ({
    x: x + (random() * 2 - 1) * boundedAmplitude,
    y: y + (random() * 2 - 1) * boundedAmplitude,
  }));
}

export function pointsToPath(points: readonly Point[]): string {
  if (!points.length) return '';
  const [first, ...rest] = points;
  return `M ${first!.x.toFixed(2)} ${first!.y.toFixed(2)}${rest.map((point) => ` L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join('')}`;
}
