import { type ComAcesso, ehAdmin, ehGestao, ehResponsavel } from '@/modules/auth/papeis'

/** Laboratório como vem na sessão: id e, quando disponível, o nome. */
interface LaboratorioDaSessao {
  id: string
  nome?: string | null
}

/** O usuário da sessão com os laboratórios em que trabalha (vínculo de membro). */
type ComLaboratorios = ComAcesso & { laboratorios?: readonly LaboratorioDaSessao[] | null }

/**
 * Quem pode cadastrar/editar equipamentos e manutenções de um laboratório:
 * a gestão (qualquer laboratório) ou o responsável por aquele laboratório.
 * Só esconde botões na tela; quem decide de verdade é a API.
 */
export function podeGerirLaboratorio(usuario: ComAcesso | null | undefined, laboratorioId: string): boolean {
  return ehGestao(usuario) || ehResponsavel(usuario, laboratorioId)
}

/**
 * Laboratórios cujos equipamentos a pessoa pode VER fora da gestão: aqueles de que é
 * responsável somados àqueles em que trabalha como membro. Um laboratório que aparece nas
 * duas listas entra uma vez só (vale o primeiro, que é o de responsável).
 * Mesma regra da API (AcessoLaboratorioPolicy.podeVer).
 */
export function laboratoriosVisiveis(usuario: ComLaboratorios | null | undefined): { id: string; nome: string }[] {
  const todos = [...(usuario?.responsavelPor ?? []), ...(usuario?.laboratorios ?? [])]
  const vistos = new Set<string>()
  const resultado: { id: string; nome: string }[] = []
  for (const lab of todos) {
    if (vistos.has(lab.id)) continue
    vistos.add(lab.id)
    resultado.push({ id: lab.id, nome: lab.nome ?? lab.id })
  }
  return resultado
}

/** Mostra o menu/rota de equipamentos: administradores ou quem tem algum laboratório visível. */
export function podeVerEquipamentos(usuario: ComLaboratorios | null | undefined): boolean {
  return ehAdmin(usuario) || laboratoriosVisiveis(usuario).length > 0
}
