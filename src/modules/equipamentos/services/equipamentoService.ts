import type {
  AnexoManutencao,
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

// Arquivos de até 10 MB numa conexão lenta passam do limite padrão do cliente (15 s); anexos usam
// o mesmo tempo do nginx do sgl-web (120 s).
const TEMPO_LIMITE_ARQUIVO = 120_000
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

  // ---- Anexos das manutenções ----
  async listarAnexos(manutencaoId: string) {
    const { data } = await http.get<AnexoManutencao[]>(`/v1/manutencoes-equipamento/${manutencaoId}/anexos`)
    return data
  },

  async enviarAnexo(manutencaoId: string, arquivo: File) {
    // multipart/form-data: o navegador monta o cabeçalho (com o "boundary") a partir do FormData.
    const formulario = new FormData()
    formulario.append('arquivo', arquivo)
    // O cliente http fixa "application/json"; com ele o axios converteria o FormData em JSON.
    // Declarar multipart evita isso, e o navegador completa o cabeçalho com o "boundary".
    const { data } = await http.post<AnexoManutencao>(`/v1/manutencoes-equipamento/${manutencaoId}/anexos`, formulario, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: TEMPO_LIMITE_ARQUIVO,
    })
    return data
  },

  async baixarAnexo(anexoId: string, nomePadrao: string) {
    const response = await http.get<Blob>(`/v1/anexos-manutencao/${anexoId}/conteudo`, {
      responseType: 'blob',
      timeout: TEMPO_LIMITE_ARQUIVO,
    })
    return { blob: response.data, nomeArquivo: nomeDoArquivo(response.headers['content-disposition'], nomePadrao) }
  },

  async removerAnexo(anexoId: string) {
    await http.delete(`/v1/anexos-manutencao/${anexoId}`)
  },
}

/** Lê o nome do Content-Disposition (preferindo o filename* em UTF-8); sem ele, usa o padrão. */
function nomeDoArquivo(contentDisposition: string | undefined, padrao: string) {
  const utf8 = contentDisposition?.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8?.[1]) return decodeURIComponent(utf8[1])
  const simples = contentDisposition?.match(/filename="?([^";]+)"?/i)
  return simples?.[1] ?? padrao
}
