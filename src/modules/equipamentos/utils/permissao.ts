import { type ComAcesso, ehGestao, ehResponsavel } from '@/modules/auth/papeis'

/**
 * Quem pode cadastrar/editar equipamentos e manutenções de um laboratório:
 * a gestão (qualquer laboratório) ou o responsável por aquele laboratório.
 * Só esconde botões na tela; quem decide de verdade é a API.
 */
export function podeGerirLaboratorio(usuario: ComAcesso | null | undefined, laboratorioId: string): boolean {
  return ehGestao(usuario) || ehResponsavel(usuario, laboratorioId)
}
