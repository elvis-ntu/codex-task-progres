export function taskPercent({ status, count }) {
  if (status === 'completed') return 100;
  if (status === 'pending') return 0;
  if (!count) return null;
  return Math.min(99, Math.floor(100 * (count.done / count.total)));
}
