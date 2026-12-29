import { describe, expect, it } from 'vitest'

import { laboratoriosDoResponsavel, laboratoriosVisiveis, podeGerirLaboratorio, podeVerEquipamentos } from '@/modules/equipamentos/utils/permissao'

describe('podeGerirLaboratorio', () => {
  it('gestão pode gerir qualquer laboratório', () => {
    expect(podeGerirLaboratorio({ papeis: ['GESTOR'] }, 'lab-1')).toBe(true)
  })

  it('responsável pode gerir apenas o próprio laboratório', () => {
    const usuario = { papeis: [], responsavelPor: [{ id: 'lab-1' }] }
    expect(podeGerirLaboratorio(usuario, 'lab-1')).toBe(true)
    expect(podeGerirLaboratorio(usuario, 'lab-2')).toBe(false)
  })

  it('sem usuário não pode', () => {
    expect(podeGerirLaboratorio(null, 'lab-1')).toBe(false)
  })
})

describe('laboratoriosDoResponsavel', () => {
  it('retorna os laboratórios pelos quais a pessoa responde, sem incluir vínculos de membro', () => {
    const usuario = {
      papeis: [],
      responsavelPor: [{ id: 'lab-1', nome: 'Química' }],
      laboratorios: [{ id: 'lab-1', nome: 'Química' }, { id: 'lab-2', nome: 'Solos' }],
    }
    expect(laboratoriosDoResponsavel(usuario)).toEqual([
      { id: 'lab-1', nome: 'Química' },
    ])
  })

  it('sem usuario nao ve nenhum', () => {
    expect(laboratoriosDoResponsavel(null)).toEqual([])
  })
})

describe('laboratoriosVisiveis', () => {
  it('preserva os vínculos de laboratório para a ordenação da tela de reservas', () => {
    const usuario = {
      papeis: [],
      responsavelPor: [{ id: 'lab-1', nome: 'Química' }],
      laboratorios: [{ id: 'lab-1', nome: 'Química' }, { id: 'lab-2', nome: 'Solos' }],
    }
    expect(laboratoriosVisiveis(usuario)).toEqual([
      { id: 'lab-1', nome: 'Química' },
      { id: 'lab-2', nome: 'Solos' },
    ])
  })
})

describe('podeVerEquipamentos', () => {
  it('membro não abre inventário, mas também não recebe permissão de gestão', () => {
    const membro = { papeis: [], laboratorios: [{ id: 'lab-2', nome: 'Solos' }] }
    expect(podeVerEquipamentos(membro)).toBe(false)
    expect(podeGerirLaboratorio(membro, 'lab-2')).toBe(false)
  })

  it('responsável abre inventário e gere apenas o próprio laboratório', () => {
    const responsavel = { papeis: [], responsavelPor: [{ id: 'lab-1', nome: 'Química' }] }
    expect(podeVerEquipamentos(responsavel)).toBe(true)
    expect(podeGerirLaboratorio(responsavel, 'lab-1')).toBe(true)
    expect(podeGerirLaboratorio(responsavel, 'lab-2')).toBe(false)
  })

  it('gestor abre o inventário pela área de gestão', () => {
    expect(podeVerEquipamentos({ papeis: ['GESTOR'] })).toBe(true)
  })

  it('quem nao tem laboratorio nem papel de administrador nao ve', () => {
    expect(podeVerEquipamentos({ papeis: [], laboratorios: [] })).toBe(false)
  })

  it('administrador ve mesmo sem laboratorio', () => {
    expect(podeVerEquipamentos({ papeis: ['ADMINISTRADOR_LOCAL'] })).toBe(true)
  })
})
