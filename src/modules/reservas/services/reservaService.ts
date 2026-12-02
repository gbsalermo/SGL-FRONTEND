import type { AgendaEquipamento, EquipamentoReservavel, Reserva, ReservaRequest } from '@/modules/reservas/types/reserva'
import { http } from '@/services/http'

// O cliente `http` já prefixa "/api", por isso as rotas começam em "/v1".
export const reservaService = {
  async listarReservaveis(laboratorioId?: string) {
    const { data } = await http.get<EquipamentoReservavel[]>('/v1/reservas/equipamentos', {
      params: laboratorioId ? { laboratorioId } : {},
    })
    return data
  },

  /** Reservas, bloqueios e avisos entre "de" e "ate" (datas yyyy-mm-dd, no máximo 31 dias). */
  async agenda(equipamentoId: string, de: string, ate: string) {
    const { data } = await http.get<AgendaEquipamento>(`/v1/equipamentos/${equipamentoId}/agenda`, { params: { de, ate } })
    return data
  },

  async reservar(equipamentoId: string, pedido: ReservaRequest) {
    const { data } = await http.post<Reserva>(`/v1/equipamentos/${equipamentoId}/reservas`, pedido)
    return data
  },

  async cancelar(reservaId: string) {
    const { data } = await http.post<Reserva>(`/v1/reservas/${reservaId}/cancelamento`)
    return data
  },

  async minhas() {
    const { data } = await http.get<Reserva[]>('/v1/reservas/minhas')
    return data
  },
}
