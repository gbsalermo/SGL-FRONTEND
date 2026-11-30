<script setup lang="ts">
import './dialogo.css'

// Suspender cancela a manutenção agendada do plano; por isso pede confirmação antes.
defineProps<{ aberto: boolean; enviando?: boolean }>()

const emit = defineEmits<{
  (event: 'fechar'): void
  (event: 'confirmar'): void
}>()
</script>

<template>
  <div v-if="aberto" class="eq-backdrop" @click.self="!enviando && emit('fechar')">
    <section class="eq-card" role="dialog" aria-modal="true" aria-label="Suspender plano">
      <h2>Suspender o plano?</h2>
      <p>A manutenção agendada dele será cancelada. Você pode reativá-lo depois.</p>
      <footer>
        <button type="button" data-test="voltar" :disabled="enviando" @click="emit('fechar')">Voltar</button>
        <button type="button" data-test="confirmar" :disabled="enviando" @click="emit('confirmar')">
          {{ enviando ? 'Suspendendo...' : 'Confirmar' }}
        </button>
      </footer>
    </section>
  </div>
</template>
