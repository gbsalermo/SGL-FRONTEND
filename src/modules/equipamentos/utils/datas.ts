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

/**
 * Soma meses a uma data ISO (AAAA-MM-DD) sem usar Date (que sofre com fuso horário).
 * Se o dia não existir no mês de destino, usa o último dia dele, como o plusMonths do Java:
 * '2027-01-31' + 1 mês = '2027-02-28'.
 */
export function somarMeses(iso: string, meses: number): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-').map(Number)
  const total = ano * 12 + (mes - 1) + meses
  const anoFinal = Math.floor(total / 12)
  const mesFinal = (total % 12) + 1
  // Dia 0 do mês seguinte = último dia do mês de destino (calculado em UTC, sem fuso).
  const ultimoDia = new Date(Date.UTC(anoFinal, mesFinal, 0)).getUTCDate()
  const dd = String(Math.min(dia, ultimoDia)).padStart(2, '0')
  return `${String(anoFinal).padStart(4, '0')}-${String(mesFinal).padStart(2, '0')}-${dd}`
}
