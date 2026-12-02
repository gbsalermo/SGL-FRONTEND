// Tipos que espelham os DTOs da API de equipamentos e manutenções.
// Datas viajam como texto ISO ('2026-11-30'); o custo (BigDecimal no Java) chega como número.
// Os ids expostos pela API são sempre UUIDs (publicId), nunca o id numérico.

export type SituacaoEquipamento = 'EM_USO' | 'EM_MANUTENCAO' | 'INATIVO'
export type TipoManutencao = 'PREVENTIVA' | 'CORRETIVA' | 'CALIBRACAO' | 'VERIFICACAO'
export type StatusManutencao = 'AGENDADA' | 'ABERTA' | 'CONCLUIDA' | 'CANCELADA'
export type ExecutorManutencao = 'INTERNO' | 'EXTERNO'
// Situação do prazo de uma manutenção pendente (calculada pela API; "hoje" é o de São Paulo).
export type SituacaoPrazo = 'NO_PRAZO' | 'PROXIMA' | 'ATRASADA'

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
  /** Disponível para reserva por qualquer pessoa da unidade. */
  reservavel?: boolean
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
  /** Aparece na tela de reserva para toda a unidade. */
  reservavel: boolean
  dataBaixa: string | null
  motivoBaixa: string | null
  // Nulos nas respostas de criar/atualizar/baixar (só a listagem e a busca calculam o prazo).
  proximaDataPrevista: string | null
  situacaoPrazo: SituacaoPrazo | null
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
  /** Plano periódico que originou a manutenção; nulo nas avulsas. */
  planoId: string | null
  /** Só existe em manutenções pendentes (agendada/aberta). */
  situacaoPrazo: SituacaoPrazo | null
}

/** Corpo de POST /v1/manutencoes-equipamento/{id}/conclusao. */
export interface ConclusaoManutencaoRequest {
  dataConclusao: string
  /** Só vale ao concluir uma AGENDADA; se omitida, a API usa a dataConclusao. */
  dataAbertura?: string | null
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

/** Corpo de POST/PUT de plano de manutenção periódica. */
export interface PlanoManutencaoRequest {
  /** Corretiva não é aceita em plano; o tipo não muda depois de criado. */
  tipo: TipoManutencao
  periodicidadeMeses: number
  /** Vazio = 30 dias. */
  antecedenciaAvisoDias?: number | null
  descricao?: string | null
  /** Obrigatória só na criação. */
  primeiraDataPrevista?: string | null
}

export interface PlanoManutencaoResponse {
  id: string
  equipamentoId: string
  tipo: TipoManutencao
  periodicidadeMeses: number
  antecedenciaAvisoDias: number
  descricao: string | null
  ativo: boolean
  /** Data da manutenção AGENDADA do plano; nulo se não houver. */
  proximaDataPrevista: string | null
}

/** Corpo de POST /v1/planos-manutencao/{id}/reativacao. */
export interface ReativacaoPlanoRequest {
  proximaDataPrevista: string
}

/** Corpo de POST /v1/equipamentos/{id}/agendamentos (manutenção avulsa). */
export interface AgendamentoManutencaoRequest {
  tipo: TipoManutencao
  dataPrevista: string
  descricaoProblema?: string | null
}

/** Corpo de POST /v1/manutencoes-equipamento/{id}/inicio. */
export interface InicioManutencaoRequest {
  dataAbertura: string
  equipamentoParado: boolean
  descricaoProblema?: string | null
}

/** Corpo de POST /v1/manutencoes-equipamento/{id}/reagendamento. */
export interface ReagendamentoManutencaoRequest {
  dataPrevista: string
}

/** Uma manutenção pendente exibida no painel. */
export interface ItemPainelManutencao {
  manutencaoId: string
  equipamentoId: string
  equipamentoNome: string
  laboratorioId: string
  laboratorioNome: string
  tipo: TipoManutencao
  status: StatusManutencao
  dataPrevista: string
  /** Dias entre hoje e a data prevista; negativo significa atraso. */
  dias: number
}

export interface PainelManutencoes {
  atrasadas: ItemPainelManutencao[]
  proximas: ItemPainelManutencao[]
}

/** Arquivo anexado a uma manutenção (certificado, laudo, nota). */
export interface AnexoManutencao {
  id: string
  nomeOriginal: string
  contentType: string
  tamanhoBytes: number
  enviadoPorNome: string | null
  enviadoEm: string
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

export const ROTULO_SITUACAO_PRAZO: Record<SituacaoPrazo, string> = {
  NO_PRAZO: 'No prazo',
  PROXIMA: 'Próxima',
  ATRASADA: 'Atrasada',
}
