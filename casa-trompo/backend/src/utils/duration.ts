const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 60 * 60 * 24,
};

/** Convierte "15m", "1h" o "7d" a segundos. El formato ya viene validado por env.ts. */
export function durationToSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`Duración inválida: ${value}`);
  const amount = Number(match[1]);
  const unit = UNIT_SECONDS[match[2] as string];
  if (unit === undefined) throw new Error(`Unidad inválida: ${value}`);
  return amount * unit;
}
