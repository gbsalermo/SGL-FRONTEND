import type {
  BaixaEquipamentoRequest,
  CancelamentoManutencaoRequest,
  ConclusaoManutencaoRequest,
  AgendamentoManutencaoRequest,
  EquipamentoRequest,
  EquipamentoResponse,
  ManutencaoRequest,
  InicioManutencaoRequest,
  ManutencaoResponse,
  PainelManutencoes,
  PlanoManutencaoRequest,
  PlanoManutencaoResponse,
  ReagendamentoManutencaoRequest,
  ReativacaoPlanoRequest,
} from '@/modules/equipamentos/types/equipamento'
import { http } from '@/services/http'

// O cliente `http` já prefixa "/api", por isso as rotas começam em "/v1".
export const equipamentoService = {
  async listarPorLaboratorio(laboratorioId: string) {
    const { data } = await http.get<EquipamentoResponse[]>('/v1/equipamentos', { params: { laboratorioId } })
    return data
  },

  async buscar(id: string) {
    const { data } = await http.get<EquipamentoResponse>(`/v1/equipamentos/${id}`)
    return data
  },

  async criar(payload: EquipamentoRequest) {
    const { data } = await http.post<EquipamentoResponse>('/v1/equipamentos', payload)
    return data
  },

  async atualizar(id: string, payload: EquipamentoRequest) {
    const { data } = await http.put<EquipamentoResponse>(`/v1/equipamentos/${id}`, payload)
    return data
  },

  async baixar(id: string, payload: BaixaEquipamentoRequest) {
    const { data } = await http.post<EquipamentoResponse>(`/v1/equipamentos/${id}/baixa`, payload)
    return data
  },

  async excluir(id: string) {
    await http.delete(`/v1/equipamentos/${id}`)
  },

  async listarManutencoes(equipamentoId: string) {
    const { data } = await http.get<ManutencaoResponse[]>(`/v1/equipamentos/${equipamentoId}/manutencoes`)
    return data
  },

  async registrarManutencao(equipamentoId: string, payload: ManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/equipamentos/${equipamentoId}/manutencoes`, payload)
    return data
  },

  async atualizarManutencao(id: string, payload: ManutencaoRequest) {
    const { data } = await http.put<ManutencaoResponse>(`/v1/manutencoes-equipamento/${id}`, payload)
    return data
  },

  async concluirManutencao(id: string, payload: ConclusaoManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/manutencoes-equipamento/${id}/conclusao`, payload)
    return data
  },

  async cancelarManutencao(id: string, payload: CancelamentoManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/manutencoes-equipamento/${id}/cancelamento`, payload)
    return data
  },

  // ----- Planos de manutenção periódica -----
  async listarPlanos(equipamentoId: string) {
    const { data } = await http.get<PlanoManutencaoResponse[]>(`/v1/equipamentos/${equipamentoId}/planos-manutencao`)
    return data
  },

  async criarPlano(equipamentoId: string, payload: PlanoManutencaoRequest) {
    const { data } = await http.post<PlanoManutencaoResponse>(`/v1/equipamentos/${equipamentoId}/planos-manutencao`, payload)
    return data
  },

  async atualizarPlano(id: string, payload: PlanoManutencaoRequest) {
    const { data } = await http.put<PlanoManutencaoResponse>(`/v1/planos-manutencao/${id}`, payload)
    return data
  },

  async desativarPlano(id: string) {
    const { data } = await http.post<PlanoManutencaoResponse>(`/v1/planos-manutencao/${id}/desativacao`)
    return data
  },

  async reativarPlano(id: string, payload: ReativacaoPlanoRequest) {
    const { data } = await http.post<PlanoManutencaoResponse>(`/v1/planos-manutencao/${id}/reativacao`, payload)
    return data
  },

  // ----- Agenda de manutenções -----
  async agendarManutencao(equipamentoId: string, payload: AgendamentoManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/equipamentos/${equipamentoId}/agendamentos`, payload)
    return data
  },

  async iniciarManutencao(id: string, payload: InicioManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/manutencoes-equipamento/${id}/inicio`, payload)
    return data
  },

  async reagendarManutencao(id: string, payload: ReagendamentoManutencaoRequest) {
    const { data } = await http.post<ManutencaoResponse>(`/v1/manutencoes-equipamento/${id}/reagendamento`, payload)
    return data
  },

  // Sem laboratorioId, a API devolve o painel de todos os laboratórios que o usuário enxerga.
  async painelManutencoes(laboratorioId?: string) {
    const { data } = await http.get<PainelManutencoes>('/v1/manutencoes-equipamento/painel', {
      params: laboratorioId ? { laboratorioId } : undefined,
    })
    return data
  },
}
