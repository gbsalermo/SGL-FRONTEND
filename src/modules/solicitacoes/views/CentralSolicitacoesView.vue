<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, type RouteLocationRaw } from 'vue-router'

type Atalho = { titulo: string; descricao: string; destino: RouteLocationRaw }
type Servico = { nome: string; icone: string; novo: Atalho; acompanhar?: Atalho }

const route = useRoute()
const acompanhar = ref(false)
const areaGestao = computed(() => route.path === '/solicitacoes')

const servicos = computed<Servico[]>(() => areaGestao.value ? [
  { nome: 'Pedido', icone: '▤', novo: { titulo: 'Fazer um pedido', descricao: 'Solicite produtos e materiais ao laboratório.', destino: '/solicitacoes/novo' }, acompanhar: { titulo: 'Meus pedidos', descricao: 'Consulte o andamento dos pedidos que você abriu.', destino: '/solicitacoes/meus-pedidos' } },
  { nome: 'Solução', icone: '⚗', novo: { titulo: 'Solicitar solução', descricao: 'Registre uma nova solicitação de solução.', destino: { path: '/solucoes/nova', query: { nova: '1' } } }, acompanhar: { titulo: 'Minhas soluções', descricao: 'Acompanhe suas solicitações e entregas.', destino: '/solicitacoes/minhas-solucoes' } },
  { nome: 'Resíduo', icone: '♲', novo: { titulo: 'Informar resíduo', descricao: 'Informe um resíduo gerado para análise.', destino: '/residuos/informar' }, acompanhar: { titulo: 'Meus resíduos', descricao: 'Consulte os resíduos que você informou.', destino: '/solicitacoes/meus-residuos' } },
  { nome: 'Equipamento', icone: '▣', novo: { titulo: 'Reservar equipamento', descricao: 'Consulte a disponibilidade e solicite um horário.', destino: '/equipamentos/reservas' }, acompanhar: { titulo: 'Minhas reservas', descricao: 'Consulte ou cancele suas reservas futuras.', destino: '/equipamentos/minhas-reservas' } },
] : [
  { nome: 'Pedido', icone: '▤', novo: { titulo: 'Fazer um pedido', descricao: 'Solicite produtos e materiais ao laboratório.', destino: '/pedidos/novo' }, acompanhar: { titulo: 'Meus pedidos', descricao: 'Consulte o andamento dos pedidos que você abriu.', destino: '/meus-pedidos' } },
  { nome: 'Solução', icone: '⚗', novo: { titulo: 'Solicitar solução', descricao: 'Registre uma nova solicitação de solução.', destino: { path: '/solucoes/solicitar', query: { nova: '1' } } }, acompanhar: { titulo: 'Minhas soluções', descricao: 'Acompanhe suas solicitações e entregas.', destino: '/minhas-solucoes' } },
  { nome: 'Resíduo', icone: '♲', novo: { titulo: 'Informar resíduo', descricao: 'Informe um resíduo gerado para análise.', destino: '/residuos/novo' }, acompanhar: { titulo: 'Meus resíduos', descricao: 'Consulte os resíduos que você informou.', destino: '/meus-residuos' } },
  { nome: 'Equipamento', icone: '▣', novo: { titulo: 'Reservar equipamento', descricao: 'Consulte a disponibilidade e solicite um horário.', destino: '/reservas' }, acompanhar: { titulo: 'Minhas reservas', descricao: 'Consulte ou cancele suas reservas futuras.', destino: '/minhas-reservas' } },
])

const opcoesVisiveis = computed(() => servicos.value.map((servico) => acompanhar.value ? servico.acompanhar : servico.novo).filter((atalho): atalho is Atalho => Boolean(atalho)))
</script>

<template>
  <main class="central-solicitacoes">
    <header class="central-solicitacoes__header">
      <div>
        <p class="central-solicitacoes__eyebrow">PARA VOCÊ</p>
        <h1>Central de solicitações</h1>
        <p>Abra uma solicitação ou acompanhe o que você já enviou.</p>
      </div>
    </header>

    <div class="central-solicitacoes__tabs" role="group" aria-label="Tipo de acesso">
      <button type="button" :aria-pressed="!acompanhar" :class="{ 'is-active': !acompanhar }" @click="acompanhar = false">Nova solicitação</button>
      <button type="button" :aria-pressed="acompanhar" :class="{ 'is-active': acompanhar }" @click="acompanhar = true">Acompanhar</button>
    </div>

    <section class="central-solicitacoes__grid" :aria-label="acompanhar ? 'Acompanhar solicitações' : 'Nova solicitação'">
      <article v-for="(atalho, index) in opcoesVisiveis" :key="servicos[index]?.nome" class="central-solicitacoes__card">
        <span class="central-solicitacoes__icon" aria-hidden="true">{{ servicos[index]?.icone }}</span>
        <div class="central-solicitacoes__copy">
          <h2>{{ atalho.titulo }}</h2>
          <p>{{ atalho.descricao }}</p>
        </div>
        <router-link class="central-solicitacoes__link" :to="atalho.destino">{{ acompanhar ? 'Ver' : 'Abrir' }}<span aria-hidden="true"> →</span></router-link>
      </article>
    </section>
  </main>
</template>

<style scoped>
.central-solicitacoes { max-width: 1120px; margin: 0 auto; padding: 4px 0 28px; color: var(--sgl-text); }
.central-solicitacoes__header { margin-bottom: 22px; }
.central-solicitacoes__eyebrow { margin: 0 0 5px; color: var(--sgl-primary); font-size: 11px; font-weight: 700; letter-spacing: .08em; }
.central-solicitacoes h1 { margin: 0; font-size: 24px; }
.central-solicitacoes__header p:last-child { margin: 7px 0 0; color: var(--sgl-text-muted); }
.central-solicitacoes__tabs { display: inline-flex; gap: 4px; margin-bottom: 18px; padding: 4px; border: 1px solid var(--sgl-border); border-radius: 10px; background: var(--sgl-surface); }
.central-solicitacoes__tabs button { min-height: 36px; padding: 0 14px; border: 0; border-radius: 7px; background: transparent; color: var(--sgl-text-muted); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
.central-solicitacoes__tabs button.is-active { background: var(--sgl-primary); color: #fff; }
.central-solicitacoes__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.central-solicitacoes__card { min-width: 0; display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: center; gap: 13px; padding: 17px; border: 1px solid var(--sgl-border); border-radius: 12px; background: var(--sgl-surface); }
.central-solicitacoes__icon { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 10px; background: color-mix(in srgb, var(--sgl-primary) 10%, var(--sgl-surface)); color: var(--sgl-primary); font-size: 20px; }
.central-solicitacoes__copy { min-width: 0; }
.central-solicitacoes__copy h2 { margin: 0; font-size: 15px; }
.central-solicitacoes__copy p { margin: 5px 0 0; color: var(--sgl-text-muted); font-size: 12px; line-height: 1.45; }
.central-solicitacoes__link { white-space: nowrap; color: var(--sgl-primary); font-size: 13px; font-weight: 700; text-decoration: none; }
.central-solicitacoes__link:hover { text-decoration: underline; }
@media (max-width: 720px) { .central-solicitacoes { padding: 0 0 24px; } .central-solicitacoes__grid { grid-template-columns: 1fr; } }
@media (max-width: 460px) { .central-solicitacoes__card { grid-template-columns: 36px minmax(0, 1fr); gap: 10px; padding: 13px; } .central-solicitacoes__icon { width: 36px; height: 36px; } .central-solicitacoes__link { grid-column: 2; } }
</style>
