// Tipos que espelham os DTOs da API de equipamentos e manutenções.
// Datas viajam como texto ISO ('2026-11-30'); o custo (BigDecimal no Java) chega como número.
// Os ids expostos pela API são sempre UUIDs (publicId), nunca o id numérico.

export type SituacaoEquipamento = 'EM_USO' | 'EM_MANUTENCAO' | 'INATIVO'
export type TipoManutencao = 'PREVENTIVA' | 'CORRETIVA' | 'CALIBRACAO' | 'VERIFICACAO'
// AGENDADA já existe no enum da API, mas a fase 1 ainda não a utiliza.
export type StatusManutencao = 'AGENDADA' | 'ABERTA' | 'CONCLUIDA' | 'CANCELADA'
export type ExecutorManutencao = 'INTERNO' | 'EXTERNO'

/** Corpo de POST/PUT /v1/equipamentos. */
export interface EquipamentoRequest {
  laboratorioId: string
  nome: string
  marca?: string | null
  modelo?: string | null
  numeroSerie?: string | null
  anoFabricacao?: number | null
  patrimonio?: string | null
  observacao?: string | null
}

export interface EquipamentoResponse {
  id: string
  laboratorioId: string
  laboratorioNome: string
  nome: string
  marca: string | null
  modelo: string | null
  anoFabricacao: number | null
  numeroSerie: string | null
  patrimonio: string | null
  situacao: SituacaoEquipamento
  observacao: string | null
  dataBaixa: string | null
  motivoBaixa: string | null
}

/** Corpo de POST /v1/equipamentos/{id}/baixa. */
export interface BaixaEquipamentoRequest {
  dataBaixa: string
  motivo: string
}

/** Corpo de POST/PUT de manutenção. Com dataConclusao preenchida é um registro retroativo (exige servicoRealizado). */
export interface ManutencaoRequest {
  tipo: TipoManutencao
  dataAbertura: string
  dataConclusao?: string | null
  equipamentoParado: boolean
  descricaoProblema?: string | null
  servicoRealizado?: string | null
  executorTipo?: ExecutorManutencao | null
  empresaExecutora?: string | null
  tecnico?: string | null
  numeroOsNf?: string | null
  custo?: number | null
}

export interface ManutencaoResponse {
  id: string
  equipamentoId: string
  laboratorioId: string
  tipo: TipoManutencao
  status: StatusManutencao
  dataPrevista: string | null
  dataAbertura: string | null
  dataConclusao: string | null
  equipamentoParado: boolean
  descricaoProblema: string | null
  servicoRealizado: string | null
  executorTipo: ExecutorManutencao | null
  empresaExecutora: string | null
  tecnico: string | null
  numeroOsNf: string | null
  custo: number | null
  motivoCancelamento: string | null
  registradoPorNome: string | null
  criadoEm: string
  atualizadoEm: string
  /** Só existe quando o equipamento parou e a manutenção já foi concluída. */
  diasParado: number | null
}

/** Corpo de POST /v1/manutencoes-equipamento/{id}/conclusao. */
export interface ConclusaoManutencaoRequest {
  dataConclusao: string
  servicoRealizado: string
  executorTipo?: ExecutorManutencao | null
  empresaExecutora?: string | null
  tecnico?: string | null
  numeroOsNf?: string | null
  custo?: number | null
}

/** Corpo de POST /v1/manutencoes-equipamento/{id}/cancelamento. */
export interface CancelamentoManutencaoRequest {
  motivo: string
}

// Rótulos em português para exibir na tela.
export const ROTULO_SITUACAO: Record<SituacaoEquipamento, string> = {
  EM_USO: 'Em uso',
  EM_MANUTENCAO: 'Em manutenção',
  INATIVO: 'Inativo',
}

export const ROTULO_TIPO_MANUTENCAO: Record<TipoManutencao, string> = {
  PREVENTIVA: 'Preventiva',
  CORRETIVA: 'Corretiva',
  CALIBRACAO: 'Calibração',
  VERIFICACAO: 'Verificação',
}

export const ROTULO_STATUS_MANUTENCAO: Record<StatusManutencao, string> = {
  AGENDADA: 'Agendada',
  ABERTA: 'Aberta',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
}
