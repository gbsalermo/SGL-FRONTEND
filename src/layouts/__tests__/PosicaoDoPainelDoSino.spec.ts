import { describe, expect, it } from 'vitest'

import gestao from '@/layouts/GestaoLayout.vue?raw'
import solicitante from '@/layouts/SolicitanteLayout.vue?raw'
import sino from '@/modules/notificacoes/components/NotificacoesSino.vue?raw'

// jsdom cannot compute layout, so these guard the contract instead of the pixels: the panel is placed
// by custom properties that each layout sets on its own topbar, never by :deep overrides or `fixed`.
describe('posição do painel do sino', () => {
  it('nenhumLayoutSobrescreveOPainelComDeep', () => {
    expect(gestao).not.toContain('.sino-painel')
    expect(solicitante).not.toContain('.sino-painel')
  })

  it('componenteNaoUsaPosicaoFixaNemTopFixoDe72px', () => {
    expect(sino).not.toMatch(/position:\s*fixed/)
    expect(sino).not.toContain('top: 72px')
  })

  it('componenteExpoeAsPropriedadesDePosicionamento', () => {
    for (const prop of ['--sino-ancora', '--sino-painel-top', '--sino-painel-left', '--sino-painel-right', '--sino-painel-width']) {
      expect(sino).toContain(prop)
    }
  })

  it.each([['gestao', gestao], ['solicitante', solicitante]])('%sAncoraOPainelNoTopbarEmTelaEstreita', (_nome, fonte) => {
    expect(fonte).toContain('--sino-ancora: static')
    expect(fonte).toContain('--sino-painel-top: 100%')
  })

  it('solicitanteTopbarViraRelativeEmTelaEstreita', () => {
    expect(solicitante).toMatch(/\.solicitante-topbar \{\s*position: relative;/)
  })
})
