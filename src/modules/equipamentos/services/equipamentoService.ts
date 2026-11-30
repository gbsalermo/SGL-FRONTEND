import type {
  BaixaEquipamentoRequest,
  CancelamentoManutencaoRequest,
  ConclusaoManutencaoRequest,
  EquipamentoRequest,
  EquipamentoResponse,
  ManutencaoRequest,
  ManutencaoResponse,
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
}
