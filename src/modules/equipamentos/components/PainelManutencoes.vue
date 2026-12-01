<script setup lang="ts">
// Painel das páginas iniciais: manutenções atrasadas e próximas dos equipamentos.
// O componente busca os próprios dados; se a API falhar, mostra só um aviso discreto
// para não quebrar o resto da página inicial.
import { onMounted, ref } from 'vue'

import PrazoChip from '@/modules/equipamentos/components/PrazoChip.vue'
import { equipamentoService } from '@/modules/equipamentos/services/equipamentoService'
import {
  ROTULO_TIPO_MANUTENCAO,
  type ItemPainelManutencao,
  type PainelManutencoes,
} from '@/modules/equipamentos/types/equipamento'
import { formatarData } from '@/modules/equipamentos/utils/datas'

// Cada página inicial passa o nome da rota de detalhe do seu próprio perfil.
defineProps<{ rotaDetalhe: 'gestao-equipamento-detalhe' | 'solicitante-equipamento-detalhe' }>()

const painel = ref<PainelManutencoes | null>(null)
const carregando = ref(true)
const erro = ref(false)

/** "há N dias" (atrasada), "hoje" ou "em N dias" (próxima), com singular para 1 dia. */
function textoPrazo(dias: number): string {
  if (dias === 0) return 'hoje'
  const n = Math.abs(dias)
  const unidade = n === 1 ? 'dia' : 'dias'
  return dias < 0 ? `há ${n} ${unidade}` : `em ${n} ${unidade}`
}

onMounted(async () => {
  try {
    painel.value = await equipamentoService.painelManutencoes()
  } catch {
    erro.value = true
  } finally {
    carregando.value = false
  }
})

/**
 * Silent reload used by the home page's auto-refresh: no "Carregando..." flash, and a failed
 * request keeps the list already on screen instead of replacing it with an error.
 */
async function recarregar() {
  try {
    painel.value = await equipamentoService.painelManutencoes()
    erro.value = false
  } catch {
    // Keep whatever is displayed; the next refresh will try again.
  }
}

defineExpose({ recarregar })

const grupos = (p: PainelManutencoes): { titulo: string; situacao: 'ATRASADA' | 'PROXIMA'; itens: ItemPainelManutencao[] }[] => [
  { titulo: 'Atrasadas', situacao: 'ATRASADA', itens: p.atrasadas },
  { titulo: 'Próximas', situacao: 'PROXIMA', itens: p.proximas },
]
</script>

<template>
  <section class="painel-manut" aria-label="Manutenções de equipamentos">
    <h2 class="painel-manut__titulo">Manutenções de equipamentos</h2>

    <p v-if="carregando" class="painel-manut__aviso">Carregando manutenções...</p>
    <p v-else-if="erro" class="painel-manut__aviso" role="status">Não foi possível carregar as manutenções.</p>
    <p v-else-if="painel && !painel.atrasadas.length && !painel.proximas.length" class="painel-manut__aviso">
      Nenhuma manutenção atrasada ou próxima.
    </p>

    <template v-else-if="painel">
      <template v-for="grupo in grupos(painel)" :key="grupo.titulo">
        <div v-if="grupo.itens.length">
          <h3 class="painel-manut__grupo">{{ grupo.titulo }} ({{ grupo.itens.length }})</h3>
          <ul class="painel-manut__lista">
            <li v-for="i in grupo.itens" :key="i.manutencaoId" class="painel-manut__item">
              <router-link :to="{ name: rotaDetalhe, params: { id: i.equipamentoId } }" class="painel-manut__nome">
                {{ i.equipamentoNome }}
              </router-link>
              <span class="painel-manut__meta">
                {{ i.laboratorioNome }} · {{ ROTULO_TIPO_MANUTENCAO[i.tipo] }} · {{ formatarData(i.dataPrevista) }}
              </span>
              <PrazoChip :situacao="grupo.situacao" />
              <strong class="painel-manut__prazo">{{ textoPrazo(i.dias) }}</strong>
            </li>
          </ul>
        </div>
      </template>
    </template>
  </section>
</template>

<style scoped>
/* Cores só por tokens --sgl-*, que já trocam entre tema claro e escuro. */
.painel-manut {
  background: var(--sgl-surface);
  border: 1px solid var(--sgl-border);
  border-radius: 12px;
  padding: 16px;
  color: var(--sgl-text);
}
.painel-manut__titulo { margin: 0 0 8px; font-size: 16px; }
.painel-manut__grupo { margin: 12px 0 6px; font-size: 14px; }
.painel-manut__aviso { margin: 0; font-size: 14px; color: var(--sgl-text-muted, var(--sgl-text)); }
.painel-manut__lista { list-style: none; margin: 0; padding: 0; }
.painel-manut__item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  padding: 6px 0;
  border-top: 1px solid var(--sgl-border);
}
.painel-manut__nome { font-weight: 600; color: var(--sgl-text); }
.painel-manut__meta { font-size: 13px; flex: 1 1 200px; }
.painel-manut__prazo { font-size: 13px; }
</style>
