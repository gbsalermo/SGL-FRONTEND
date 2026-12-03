// Lógica da grade de reservas, sem tela: blocos de 30 min, estado de cada bloco e seleção.
// Funções puras (só recebem dados e devolvem dados), fáceis de testar.
//
// Datas são textos locais: dia "2026-12-03", hora "11:30", data-hora "2026-12-03T11:30:00".
// Comparar esses textos em ordem alfabética dá a mesma ordem das datas, o que simplifica tudo.
import type { AgendaEquipamento, Reserva } from '@/modules/reservas/types/reserva'

export const MINUTOS_BLOCO = 30

export type EstadoBloco = 'livre' | 'minha' | 'ocupado' | 'bloqueado' | 'passado' | 'foraDaJanela'

export interface EstadoDoBloco {
  estado: EstadoBloco
  /** A reserva que ocupa o bloco, quando houver (para mostrar quem reservou ou cancelar). */
  reserva?: Reserva
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

function paraMinutos(hora: string) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

function paraHora(minutos: number) {
  return `${doisDigitos(Math.floor(minutos / 60))}:${doisDigitos(minutos % 60)}`
}

/** "yyyy-mm-dd" de uma data local (sem passar por UTC, que mudaria o dia à noite). */
export function diaIso(data: Date) {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`
}

/** Hora de início de cada bloco do dia, na ordem: ["07:30", "08:00", ..., "16:30"]. */
export function blocosDoDia(turnos: string[]): string[] {
  const blocos: string[] = []
  for (const turno of turnos) {
    const [inicio, fim] = turno.split('-').map(paraMinutos)
    for (let m = inicio; m + MINUTOS_BLOCO <= fim; m += MINUTOS_BLOCO) blocos.push(paraHora(m))
  }
  return blocos
}

/** Hora em que um bloco termina ("14:30" → "15:00"). */
export function fimDoBloco(hora: string) {
  return paraHora(paraMinutos(hora) + MINUTOS_BLOCO)
}

/** Estado de um bloco: passado, fora da janela, bloqueado por manutenção, reservado ou livre. */
export function estadoDoBloco(dia: string, hora: string, agenda: AgendaEquipamento, agora: Date): EstadoDoBloco {
  const inicio = `${dia}T${hora}:00`
  const agoraIso = `${diaIso(agora)}T${doisDigitos(agora.getHours())}:${doisDigitos(agora.getMinutes())}:00`
  if (inicio <= agoraIso) return { estado: 'passado' }

  const limite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + agenda.diasAntecedencia)
  if (dia > diaIso(limite)) return { estado: 'foraDaJanela' }

  // A reserva cobre o bloco se começa até ele e termina depois do começo dele.
  const reserva = agenda.reservas.find((r) => r.inicio <= inicio && r.fim > inicio)
  if (reserva) return { estado: reserva.minha ? 'minha' : 'ocupado', reserva }

  if (agenda.bloqueios.some((b) => dia >= b.de && (b.ate === null || dia <= b.ate))) return { estado: 'bloqueado' }
  return { estado: 'livre' }
}

/**
 * Seleção feita arrastando de "horaA" até "horaB" no mesmo dia (em qualquer direção). Anda pelos
 * blocos do dia — o almoço não é um bloco, então a seleção o atravessa sozinha — e para no último
 * bloco livre contíguo. Se o primeiro bloco não está livre, não há seleção.
 */
export function selecionar(
  dia: string,
  horaA: string,
  horaB: string,
  turnos: string[],
  estados: Record<string, EstadoBloco>,
): { inicio: string; fim: string } | null {
  const blocos = blocosDoDia(turnos)
  let a = blocos.indexOf(horaA)
  let b = blocos.indexOf(horaB)
  if (a < 0 || b < 0) return null
  if (a > b) [a, b] = [b, a]
  if (estados[blocos[a]] !== 'livre') return null
  let ultimo = a
  while (ultimo + 1 <= b && estados[blocos[ultimo + 1]] === 'livre') ultimo++
  return { inicio: `${dia}T${blocos[a]}:00`, fim: `${dia}T${fimDoBloco(blocos[ultimo])}:00` }
}

/** Os cinco dias úteis (seg–sex) da semana da data. */
export function semanaDe(data: Date): string[] {
  const deslocamento = (data.getDay() + 6) % 7 // segunda = 0 ... domingo = 6
  const segunda = new Date(data.getFullYear(), data.getMonth(), data.getDate() - deslocamento)
  return Array.from({ length: 5 }, (_, i) =>
    diaIso(new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + i)))
}
