// Tipos dos relatórios de equipamentos e manutenções (espelham os DTOs do sgl-api).
import type {
  ExecutorManutencao,
  SituacaoEquipamento,
  SituacaoPrazo,
  StatusManutencao,
  TipoManutencao,
} from '@/modules/equipamentos/types/equipamento'

export type AgrupamentoRelatorioManutencao = 'EQUIPAMENTO' | 'LABORATORIO'

export interface ItemRelatorioEquipamento {
  id: string
  nome: string
  marca: string | null
  modelo: string | null
  anoFabricacao: number | null
  numeroSerie: string | null
  patrimonio: string | null
  laboratorioNome: string
  situacao: SituacaoEquipamento
  ultimaManutencao: string | null
  proximaDataPrevista: string | null
  situacaoPrazo: SituacaoPrazo | null
}

export interface RelatorioEquipamentosResponse {
  geradoEm: string
  /** null = todos os laboratórios da unidade */
  laboratorioNome: string | null
  situacao: SituacaoEquipamento | null
  total: number
  porSituacao: Record<SituacaoEquipamento, number>
  itens: ItemRelatorioEquipamento[]
}

export interface ItemRelatorioManutencao {
  id: string
  equipamentoNome: string
  laboratorioNome: string
  tipo: TipoManutencao
  status: StatusManutencao
  dataPrevista: string | null
  dataAbertura: string | null
  dataConclusao: string | null
  equipamentoParado: boolean
  diasParado: number
  custo: number | null
  executorTipo: ExecutorManutencao | null
  empresaExecutora: string | null
  numeroOsNf: string | null
  situacaoPrazo: SituacaoPrazo | null
  concluidaNoPrazo: boolean | null
}

export interface GrupoRelatorioManutencao {
  /** id do equipamento ou do laboratório do grupo; null no total geral */
  id: string | null
  /** rótulo (no equipamento, com patrimônio ou nº de série quando houver) */
  nome: string
  quantidade: number
  quantidadePorTipo: Record<TipoManutencao, number>
  custoTotal: number
  diasParado: number
  /** null quando o grupo não tem preventiva/calibração concluída para comparar */
  percentualNoPrazo: number | null
  itens: ItemRelatorioManutencao[]
}

export interface RelatorioManutencoesResponse {
  geradoEm: string
  inicio: string | null
  fim: string | null
  laboratorioNome: string | null
  equipamentoNome: string | null
  tipo: TipoManutencao | null
  status: StatusManutencao | null
  situacaoPrazo: SituacaoPrazo | null
  agrupamento: AgrupamentoRelatorioManutencao
  total: GrupoRelatorioManutencao
  grupos: GrupoRelatorioManutencao[]
}

export interface RelatorioEquipamentosFiltros {
  laboratorioId?: string
  situacao?: SituacaoEquipamento
}

export interface RelatorioManutencoesFiltros {
  inicio?: string
  fim?: string
  laboratorioId?: string
  equipamentoId?: string
  tipo?: TipoManutencao
  status?: StatusManutencao
  situacaoPrazo?: SituacaoPrazo
  agrupamento?: AgrupamentoRelatorioManutencao
}
