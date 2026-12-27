/** Enregistre un fichier : téléchargement classique, ou capacité « downloads » dans la version artifact. */
export async function saveFile(name: string, type: string, text: string): Promise<void> {
  const blob = new Blob([text], { type })
  if (__SINGLE__) {
    const c = (window as unknown as { claude?: { use(n: string): Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> } }).claude
    const dl = await c?.use('downloads')
    if (!dl) throw new Error('Téléchargement indisponible dans cette vue.')
    await dl.save({ filename: name, data: text }); return
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
