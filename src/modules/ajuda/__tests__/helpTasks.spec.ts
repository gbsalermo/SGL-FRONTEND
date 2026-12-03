import { describe, expect, it } from 'vitest'
import {
  FEATURED_TASK_IDS,
  HELP_GROUPS,
  HELP_TASKS,
  findHelpTask,
  posterUrl,
  searchHelpTasks,
  videoUrl,
  type HelpTask,
} from '../helpTasks'

const ids = (tasks: { id: string }[]) => tasks.map((t) => t.id)

describe('helpTasks', () => {
  it('has the 23 tasks of the spec with unique ids', () => {
    expect(HELP_TASKS).toHaveLength(23)
    expect(new Set(ids(HELP_TASKS)).size).toBe(23)
    for (const task of HELP_TASKS) {
      if (!task.video) continue // text-only task
      expect(task.video).toMatch(/^\d{2}-/)
      expect(task.video.endsWith(task.id)).toBe(true)
    }
  })

  it('puts every task in a known group', () => {
    const groupIds = HELP_GROUPS.map((g) => g.id) as string[]
    for (const task of HELP_TASKS) {
      expect(groupIds, task.id).toContain(task.group)
    }
  })

  it('keeps the menu order of the spec', () => {
    const requester = HELP_TASKS.filter((t) => t.group === 'solicitante')
    expect(ids(requester)).toEqual([
      'fazer-um-pedido-e-acompanhar',
      'pedido-em-qualquer-laboratorio',
      'pedido-do-estagiario',
      'solicitar-uma-solucao',
      'informar-um-residuo',
      'pedidos-dos-orientandos',
      'notificacoes-e-alertas-de-manutencao',
      'equipamentos-e-manutencoes',
      'reservar-um-equipamento',
    ])
  })

  it('search ignores accents and case', () => {
    for (const q of ['residuo', 'RESÍDUO', 'resíduo']) {
      expect(ids(searchHelpTasks(q))).toContain('informar-um-residuo')
    }
  })

  it('search matches keywords', () => {
    expect(ids(searchHelpTasks('lote'))).toContain('estoque-e-lotes')
  })

  it('empty search returns all', () => {
    expect(searchHelpTasks('  ')).toHaveLength(HELP_TASKS.length)
  })

  it('featured ids exist', () => {
    for (const id of FEATURED_TASK_IDS) expect(findHelpTask(id)).toBeDefined()
  })

  it('builds media urls', () => {
    const task = findHelpTask('informar-um-residuo')!
    expect(videoUrl(task)).toBe('/ajuda/videos/08-informar-um-residuo.mp4')
    expect(posterUrl(task)).toBe('/ajuda/posters/informar-um-residuo.jpg')
  })

  it('equipment and reservation tasks have their videos', () => {
    expect(findHelpTask('equipamentos-e-manutencoes')?.video).toBe('21-equipamentos-e-manutencoes')
    expect(findHelpTask('reservar-um-equipamento')?.video).toBe('22-reservar-um-equipamento')
  })

  it('videoUrl is null for a text-only task', () => {
    const task: HelpTask = { id: 'x', title: 'X', group: 'solicitante', roles: '', keywords: [] }
    expect(videoUrl(task)).toBeNull()
  })
})
