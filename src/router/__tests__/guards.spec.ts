import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { SituacaoUsuario, UsuarioSessao } from '@/modules/auth/types/session'
import { entradaLoginTeste, guardaDeRota, router } from '@/router'
import { http } from '@/services/http'
import { useSessionStore } from '@/stores/session'
import { type PerfilDeTeste, usuarioDeTeste } from '@/test/sessaoDeTeste'

function entrarComo(perfil: PerfilDeTeste, situacao: SituacaoUsuario = 'ATIVO', extra: Partial<UsuarioSessao> = {}) {
  const usuario = usuarioDeTeste(perfil, { situacao, ...extra })
  useSessionStore().$patch({ token: 'jwt', usuario, expiraEm: Date.now() + 60_000 })
}

// Resolving never loads the lazy view components, so the guard is exercised without rendering.
function destino(path: string): string | true {
  const resultado = guardaDeRota(router.resolve(path))
  if (resultado === true) return true
  return typeof resultado === 'string' ? resultado : (resultado as { path: string }).path
}

describe('guardas de rota', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('pendente e redirecionado para /aguardando-aprovacao', () => {
    entrarComo('TECNICO', 'PENDENTE_VINCULACAO')

    expect(destino('/inicio')).toBe('/aguardando-aprovacao')
    expect(destino('/dashboard')).toBe('/aguardando-aprovacao')
    expect(destino('/login')).toBe('/aguardando-aprovacao')
    expect(destino('/aguardando-aprovacao')).toBe(true)
  })

  it('ativo nao acessa /aguardando-aprovacao', () => {
    entrarComo('TECNICO')
    expect(destino('/aguardando-aprovacao')).toBe('/inicio')

    entrarComo('GESTOR')
    expect(destino('/aguardando-aprovacao')).toBe('/dashboard')
  })

  it('sem sessao /aguardando-aprovacao leva ao login', () => {
    expect(destino('/aguardando-aprovacao')).toBe('/login')
  })

  it('administrador geral acessa rotas de gestao e de admin', () => {
    entrarComo('ADMINISTRADOR_GERAL')

    expect(destino('/dashboard')).toBe(true)
    expect(destino('/administracao/cadastros/vinculos')).toBe(true)
    expect(destino('/administracao/cadastros')).toBe(true)
    expect(destino('/login')).toBe('/dashboard')
  })

  it('gestor que tambem e responsavel entra na gestao', () => {
    entrarComo('GESTOR', 'ATIVO', {
      categoriaCargo: 'PESQUISADOR',
      responsavelPor: [{ id: 'lab-1', nome: 'Lab', ativo: true }],
    })

    expect(destino('/dashboard')).toBe(true)
    expect(destino('/login')).toBe('/dashboard')
  })

  it('gestor que tambem e administrador local acessa rotas de admin', () => {
    entrarComo('GESTOR', 'ATIVO', { papeis: ['GESTOR', 'ADMINISTRADOR_LOCAL'] })

    expect(destino('/administracao/cadastros')).toBe(true)
  })

  it('quem nao tem papel nao acessa cadastros', () => {
    entrarComo('PESQUISADOR')

    expect(destino('/administracao/cadastros')).toBe('/inicio')
  })

  it('gestor continua fora das rotas de solicitante nesta fase', () => {
    entrarComo('GESTOR')

    expect(destino('/inicio')).toBe('/dashboard')
  })

  it('responsavel sem papel abre Meu laboratorio na area de solicitante', () => {
    entrarComo('PESQUISADOR', 'ATIVO', { responsavelPor: [{ id: 'lab-1', nome: 'Lab', ativo: true }] })

    expect(destino('/meu-laboratorio')).toBe(true)
  })

  it('membro de laboratório não abre inventário nem ficha de equipamento', () => {
    entrarComo('PESQUISADOR', 'ATIVO', { laboratorios: [{ id: 'lab-1', nome: 'Lab', ativo: true }] })

    expect(destino('/meus-laboratorios/equipamentos')).toBe('/inicio')
    expect(destino('/meus-laboratorios/equipamentos/eq-1')).toBe('/inicio')
    expect(destino('/meu-laboratorio')).toBe('/inicio')
  })

  it('responsável abre inventário, ficha e relatórios dos próprios laboratórios', () => {
    entrarComo('PESQUISADOR', 'ATIVO', { responsavelPor: [{ id: 'lab-1', nome: 'Lab', ativo: true }] })

    expect(destino('/meus-laboratorios/equipamentos')).toBe(true)
    expect(destino('/meus-laboratorios/equipamentos/eq-1')).toBe(true)
    expect(router.resolve('/meus-laboratorios/equipamentos/relatorios').name).toBe('solicitante-relatorio-equipamentos')
    expect(destino('/meus-laboratorios/equipamentos/relatorios')).toBe(true)
  })

  it('gestor mantém acesso à tela de equipamentos pela área de gestão', () => {
    entrarComo('GESTOR')
    expect(destino('/equipamentos')).toBe(true)
  })

  it('membro não abre os relatorios de equipamentos', () => {
    entrarComo('PESQUISADOR', 'ATIVO', { laboratorios: [{ id: 'lab-1', nome: 'Lab', ativo: true }] })

    expect(router.resolve('/meus-laboratorios/equipamentos/relatorios').name).toBe('solicitante-relatorio-equipamentos')
    expect(destino('/meus-laboratorios/equipamentos/relatorios')).toBe('/inicio')
  })

  it('quem nao tem laboratorio nao abre os relatorios de equipamentos', () => {
    entrarComo('PESQUISADOR')

    expect(destino('/meus-laboratorios/equipamentos/relatorios')).toBe('/inicio')
  })

  it('gestao tem rota propria para os relatorios de equipamentos', () => {
    expect(router.resolve('/equipamentos/relatorios').name).toBe('gestao-relatorio-equipamentos')
  })

  it('quem nao trabalha em nenhum laboratorio nao abre os equipamentos', () => {
    entrarComo('PESQUISADOR')

    expect(destino('/meus-laboratorios/equipamentos')).toBe('/inicio')
  })

  it('solicitante que nao e responsavel nao abre Meu laboratorio', () => {
    entrarComo('PESQUISADOR')

    expect(destino('/meu-laboratorio')).toBe('/inicio')
  })

  it('gestor sozinho nao abre a equipe do laboratorio nem os vinculos', () => {
    entrarComo('GESTOR')

    expect(destino('/equipe-do-laboratorio')).toBe('/dashboard')
    expect(destino('/administracao/cadastros/vinculos')).toBe('/dashboard')
  })

  it('gestor que e responsavel abre a equipe do laboratorio na gestao', () => {
    entrarComo('GESTOR', 'ATIVO', { responsavelPor: [{ id: 'lab-1', nome: 'Lab', ativo: true }] })

    expect(destino('/equipe-do-laboratorio')).toBe(true)
  })

  it('administrador local abre a equipe do laboratorio e os vinculos', () => {
    entrarComo('ADMINISTRADOR')

    expect(destino('/equipe-do-laboratorio')).toBe(true)
    expect(destino('/administracao/cadastros/vinculos')).toBe(true)
  })

  it('gestor nao acessa rotas de admin', () => {
    entrarComo('GESTOR')

    expect(destino('/administracao/cadastros')).toBe('/dashboard')
  })

  it('ajuda is public for anonymous users', () => {
    expect(destino('/ajuda')).toBe(true)
    expect(destino('/ajuda/informar-um-residuo')).toBe(true)
  })

  it('pending user can open ajuda', () => {
    entrarComo('TECNICO', 'PENDENTE_VINCULACAO')

    expect(destino('/ajuda')).toBe(true)
    expect(destino('/ajuda/informar-um-residuo')).toBe(true)
    expect(destino('/inicio')).toBe('/aguardando-aprovacao')
  })

  it('logged-in user stays on ajuda', () => {
    entrarComo('GESTOR')
    expect(destino('/ajuda/analisar-pedido')).toBe(true)
  })

  it('unknown task goes back to ajuda', async () => {
    await router.push('/ajuda/nao-existe')
    expect(router.currentRoute.value.path).toBe('/ajuda')
  })

  it('faq route is valid', async () => {
    await router.push('/ajuda/perguntas-frequentes')
    expect(router.currentRoute.value.path).toBe('/ajuda/perguntas-frequentes')
  })

  describe('entradaLoginTeste', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('entradaLoginTeste_devLoginInativo_redirecionaLogin', async () => {
      vi.spyOn(http, 'get').mockResolvedValue({ data: { devLoginAtivo: false } })

      await expect(entradaLoginTeste()).resolves.toBe('/login')
      expect(http.get).toHaveBeenCalledWith('/v1/auth/config')
    })

    it('entradaLoginTeste_erro_redirecionaLogin', async () => {
      vi.spyOn(http, 'get').mockRejectedValue(new Error('offline'))

      await expect(entradaLoginTeste()).resolves.toBe('/login')
    })

    it('entradaLoginTeste_ativoComSessao_encerraSessao', async () => {
      vi.spyOn(http, 'get').mockResolvedValue({ data: { devLoginAtivo: true } })
      entrarComo('GESTOR')

      await expect(entradaLoginTeste()).resolves.toBe(true)
      expect(useSessionStore().autenticado).toBe(false)
    })

    it('entradaLoginTeste_ativoSemSessao_permite', async () => {
      vi.spyOn(http, 'get').mockResolvedValue({ data: { devLoginAtivo: true } })

      await expect(entradaLoginTeste()).resolves.toBe(true)
    })
  })

  it('qualquer usuario ativo abre as reservas (sem precisar de laboratorio)', () => {
    entrarComo('PESQUISADOR')
    expect(router.resolve('/reservas').name).toBe('solicitante-reservas')
    expect(destino('/reservas')).toBe(true)
    expect(destino('/minhas-reservas')).toBe(true)
  })

  it('gestao tem as reservas dentro de equipamentos (nao a ficha :id)', () => {
    expect(router.resolve('/equipamentos/reservas').name).toBe('gestao-reservas')
    expect(router.resolve('/equipamentos/minhas-reservas').name).toBe('gestao-minhas-reservas')
  })
})
