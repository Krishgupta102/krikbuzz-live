export type Delivery = { runs: number; extras: number; extraType: string | null; isLegal: boolean; isWicket: boolean };
export function generateDelivery(random = Math.random): Delivery {
  const n = random();
  const base = { extras: 0, extraType: null, isLegal: true, isWicket: false };
  if (n < .045) return { ...base, runs: 0, extras: 1, extraType: 'wide', isLegal: false };
  if (n < .10) return { ...base, runs: 0, isWicket: true };
  const runs = n < .36 ? 0 : n < .67 ? 1 : n < .77 ? 2 : n < .79 ? 3 : n < .94 ? 4 : 6;
  return { ...base, runs };
}
export function describeDelivery(d: Delivery): string {
  if (d.extraType) return 'Wide ball. An extra run added.';
  if (d.isWicket) return 'Wicket! The batting side loses a player.';
  if (d.runs === 4) return 'Four runs from the delivery.';
  if (d.runs === 6) return 'Six runs from the delivery.';
  if (!d.runs) return 'Dot ball. No runs added.';
  return d.runs + (d.runs === 1 ? ' run scored.' : ' runs scored.');
}
