import type { Notificacao } from '@/modules/notificacoes/types/notificacao'
import { http } from '@/services/http'

export interface ListarNotificacoesParams {
  somenteNaoLidas?: boolean
  page?: number
  size?: number
}

// The `http` client already prefixes "/api", so the routes start at "/v1".
export const notificacaoService = {
  async listar(params?: ListarNotificacoesParams) {
    const { data } = await http.get<Notificacao[]>('/v1/notificacoes', { params })
    return data
  },

  async contagem() {
    const { data } = await http.get<{ naoLidas: number }>('/v1/notificacoes/contagem')
    return data.naoLidas
  },

  async marcarComoLida(id: string) {
    await http.post(`/v1/notificacoes/${id}/leitura`)
  },

  async marcarTodasComoLidas() {
    const { data } = await http.post<{ marcadas: number }>('/v1/notificacoes/leitura')
    return data.marcadas
  },
}
