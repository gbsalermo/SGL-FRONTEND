<script setup lang="ts">
// Minhas reservas: as próximas reservas da pessoa, com a opção de cancelar (com confirmação).
import { onMounted, ref } from 'vue'

import { mensagemDeErro } from '@/modules/equipe/mensagemDeErro'
import { reservaService } from '@/modules/reservas/services/reservaService'
import type { Reserva } from '@/modules/reservas/types/reserva'

const reservas = ref<Reserva[]>([])
const carregando = ref(true)
const erro = ref('')
const cancelando = ref<string | null>(null) // reserva aguardando confirmação
const enviando = ref(false)

async function carregar() {
  carregando.value = true
  try {
    reservas.value = await reservaService.minhas()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível carregar suas reservas.')
  } finally {
    carregando.value = false
  }
}

async function confirmar(id: string) {
  enviando.value = true
  erro.value = ''
  try {
    await reservaService.cancelar(id)
    cancelando.value = null
    await carregar()
  } catch (e) {
    erro.value = mensagemDeErro(e, 'Não foi possível cancelar a reserva.')
  } finally {
    enviando.value = false
  }
}

const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
function periodo(r: Reserva) {
  const [a, m, d] = r.inicio.slice(0, 10).split('-').map(Number)
  const dia = `${NOMES_DIA[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
  return `${dia}, ${r.inicio.slice(11, 16)}–${r.fim.slice(11, 16)}`
}

onMounted(carregar)
</script>

<template>
  <section class="minhas">
    <h1>Minhas reservas</h1>
    <p v-if="erro" class="minhas__erro" role="alert">{{ erro }}</p>
    <p v-if="carregando">Carregando...</p>
    <p v-else-if="reservas.length === 0" class="minhas__vazio">Você não tem reservas futuras.</p>
    <ul v-else class="minhas__lista">
      <li v-for="r in reservas" :key="r.id" class="minhas__item">
        <div>
          <strong>{{ r.equipamentoNome }}</strong> <small>{{ r.laboratorioNome }}</small>
          <p>{{ periodo(r) }}<template v-if="r.observacao"> · {{ r.observacao }}</template></p>
          <p v-if="r.conflitaComManutencao" class="minhas__erro">Conflita com uma manutenção do equipamento.</p>
        </div>
        <div v-if="r.podeCancelar" class="minhas__acoes">
          <button v-if="cancelando !== r.id" type="button" data-test="cancelar" @click="cancelando = r.id">Cancelar</button>
          <template v-else>
            <button type="button" :disabled="enviando" @click="cancelando = null">Voltar</button>
            <button type="button" class="btn-perigo" data-test="confirmar-cancelamento" :disabled="enviando" @click="confirmar(r.id)">
              Confirmar cancelamento
            </button>
          </template>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* Cores só por tokens --sgl-*: funcionam nos temas claro e escuro. */
.minhas { display: flex; flex-direction: column; gap: 12px; color: var(--sgl-text); }
.minhas h1 { margin: 0; font-size: 22px; }
.minhas__lista { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.minhas__item { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; padding: 12px; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface); }
.minhas__item p { margin: 4px 0 0; font-size: 14px; }
.minhas__item small { color: var(--sgl-text-muted); }
.minhas__acoes { display: flex; gap: 8px; align-items: center; }
.minhas__acoes button { padding: 6px 12px; border: 1px solid var(--sgl-border-strong); border-radius: 8px; background: var(--sgl-surface); color: var(--sgl-text); cursor: pointer; }
.minhas__acoes .btn-perigo { border-color: var(--sgl-error); color: var(--sgl-error); }
.minhas__erro { color: var(--sgl-error); }
.minhas__vazio { padding: 20px; border: 1px dashed var(--sgl-border-strong); border-radius: 10px; text-align: center; color: var(--sgl-text-muted); }
</style>
