export function channelDisplayName(name: string): string {
  const idx = name.indexOf(':');
  return idx > 0 ? name.slice(idx + 1) : name;
}
