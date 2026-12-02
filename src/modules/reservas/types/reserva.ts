// Tipos da reserva de equipamentos (espelham os DTOs do sgl-api).
// Datas e horas vêm SEM fuso, no horário local de São Paulo: "2026-12-03T11:30:00".

export interface EquipamentoReservavel {
  id: string
  nome: string
  patrimonio: string | null
  laboratorioId: string
  laboratorioNome: string
}

export interface Reserva {
  id: string
  equipamentoId: string
  equipamentoNome: string
  laboratorioNome: string
  inicio: string
  fim: string
  usuarioNome: string
  /** A reserva é da pessoa logada. */
  minha: boolean
  /** A pessoa logada pode cancelar agora (dona, responsável ou gestão; antes do início). */
  podeCancelar: boolean
  observacao: string | null
  /** Caiu num dia em que o equipamento ficou parado em manutenção. */
  conflitaComManutencao: boolean
}

/** Dias sem reserva por manutenção com o equipamento parado; ate = null: até concluir. */
export interface BloqueioManutencao {
  de: string
  ate: string | null
}

export interface AvisoManutencao {
  data: string
  descricao: string
}

export interface AgendaEquipamento {
  equipamentoId: string
  equipamentoNome: string
  laboratorioNome: string
  /** Turnos de funcionamento, ex.: ["07:30-12:00", "13:30-17:00"]. */
  turnos: string[]
  /** Dias da semana com funcionamento, ex.: ["MONDAY", ...]. */
  dias: string[]
  diasAntecedencia: number
  reservas: Reserva[]
  bloqueios: BloqueioManutencao[]
  avisos: AvisoManutencao[]
}

export interface ReservaRequest {
  inicio: string
  fim: string
  observacao: string | null
}
