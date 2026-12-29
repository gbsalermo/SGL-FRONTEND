import { type ComAcesso, ehAdmin, ehGestao, ehResponsavel } from '@/modules/auth/papeis'

/** Laboratório como vem na sessão: id e, quando disponível, o nome. */
interface LaboratorioDaSessao {
  id: string
  nome?: string | null
}

/** O usuário da sessão com laboratórios vinculados e laboratórios pelos quais responde. */
type ComLaboratorios = ComAcesso & {
  laboratorios?: readonly LaboratorioDaSessao[] | null
  responsavelPor?: readonly LaboratorioDaSessao[] | null
}

/**
 * Quem pode cadastrar/editar equipamentos e manutenções de um laboratório:
 * a gestão (qualquer laboratório) ou o responsável por aquele laboratório.
 * Só esconde botões na tela; quem decide de verdade é a API.
 */
export function podeGerirLaboratorio(usuario: ComAcesso | null | undefined, laboratorioId: string): boolean {
  return ehGestao(usuario) || ehResponsavel(usuario, laboratorioId)
}

/**
 * Laboratórios que o responsável pode gerir fora da área de gestão.
 * Vínculo como membro não abre a interface de inventário de equipamentos.
 */
export function laboratoriosDoResponsavel(usuario: ComLaboratorios | null | undefined): { id: string; nome: string }[] {
  const todos = [...(usuario?.responsavelPor ?? [])]
  const vistos = new Set<string>()
  const resultado: { id: string; nome: string }[] = []
  for (const lab of todos) {
    if (vistos.has(lab.id)) continue
    vistos.add(lab.id)
    resultado.push({ id: lab.id, nome: lab.nome ?? lab.id })
  }
  return resultado
}

/** Laboratórios relacionados à pessoa, usados apenas para ordenar opções na tela de reservas. */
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

/** Mostra a interface de inventário para gestão e responsáveis, não para membros/estagiários. */
export function podeVerEquipamentos(usuario: ComLaboratorios | null | undefined): boolean {
  return ehAdmin(usuario) || ehResponsavel(usuario)
}
