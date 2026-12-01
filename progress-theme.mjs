// Default colors from claude-code-task-progress, shared by the terminal and the inline card.
export const colors = Object.freeze({
  completed: '#48bb78',
  in_progress: '#ecc94b',
  pending: '#718096',
  track: '#2d3748',
});

export function duration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m${seconds % 60 ? `${seconds % 60}s` : ''}`;
  return `${Math.floor(minutes / 60)}h${minutes % 60 ? `${minutes % 60}m` : ''}`;
}
