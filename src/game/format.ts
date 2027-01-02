// Compact Japanese large-number formatter (supports up to 1e308 smoothly!)
const JP_UNITS = ['', '万', '億', '兆', '京', '垓', '𥝱', '穣', '溝', '澗', '正', '載', '極'];

export function formatNum(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs < 10000) {
    return `${sign}${Math.round(abs).toLocaleString('en-US')}`;
  }
  const tier = Math.min(JP_UNITS.length - 1, Math.floor(Math.log10(abs) / 4));
  if (tier >= JP_UNITS.length - 1 && abs >= 1e52) {
    return `${sign}${abs.toExponential(2)}`;
  }
  const scaled = abs / Math.pow(10000, tier);
  const digits = scaled >= 100 ? 1 : scaled >= 10 ? 2 : 2;
  return `${sign}${scaled.toFixed(digits).replace(/\.?0+$/, '')}${JP_UNITS[tier]}`;
}

export function formatPct(pctValue: number): string {
  if (!Number.isFinite(pctValue)) return '∞%';
  const abs = Math.abs(pctValue);
  if (abs < 10000) {
    return `${pctValue.toFixed(abs >= 100 ? 0 : 1)}%`;
  }
  return `${formatNum(pctValue)}%`;
}
