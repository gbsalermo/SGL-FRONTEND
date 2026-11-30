/** Data de hoje no fuso local, no formato ISO (AAAA-MM-DD) que o <input type="date"> e a API usam. */
export function hojeIso(): string {
  return new Date().toLocaleDateString('en-CA')
}

/** '2026-11-30' vira '30/11/2026'. Quebra o texto em vez de usar Date para não sofrer com fuso horário. */
export function formatarData(iso: string | null | undefined): string {
  if (!iso) return '—'
  const [ano, mes, dia] = iso.slice(0, 10).split('-')
  return `${dia}/${mes}/${ano}`
}

/** Valor em reais para exibição; vazio vira traço. */
export function formatarCusto(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—'
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
