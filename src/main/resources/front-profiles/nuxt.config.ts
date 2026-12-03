// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/icon/module', '@nuxt/hints', '@pinia/nuxt', 'nuxt-echarts'],
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: [
    '@mdi/font/css/materialdesignicons.min.css',
    '~/assets/styles/global.scss'
  ],
  echarts: {
    renderer: 'canvas',
    charts: ['LineChart'],
    components: ['TooltipComponent', 'GridComponent', 'LegendComponent'],
  }
})
