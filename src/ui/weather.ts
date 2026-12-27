/** Température maximale du jour via Open-Meteo (gratuit, sans clé). Position arrondie à ~10 km, jamais conservée. */
export async function fetchMaxTemp(): Promise<number> {
  if (!navigator.geolocation) throw new Error('La localisation n’est pas disponible sur cet appareil.')
  const pos = await new Promise<GeolocationPosition>((ok, ko) => navigator.geolocation.getCurrentPosition(ok, () => ko(new Error('Localisation refusée : saisis la température à la main.')), { timeout: 10000, maximumAge: 36e5 }))
  const q = new URLSearchParams({ latitude: pos.coords.latitude.toFixed(1), longitude: pos.coords.longitude.toFixed(1), daily: 'temperature_2m_max', forecast_days: '1', timezone: 'auto' })
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`).catch(() => null)
  const t = r?.ok ? ((await r.json()) as { daily?: { temperature_2m_max?: number[] } }).daily?.temperature_2m_max?.[0] : undefined
  if (typeof t !== 'number') throw new Error('Météo indisponible : saisis la température à la main.')
  return Math.round(t)
}
