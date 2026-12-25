// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
	ssr: false,
	modules: ['@nuxt/eslint', '@nuxt/icon/module', '@nuxt/hints', '@pinia/nuxt', 'nuxt-echarts'],
	compatibilityDate: '2025-07-15',
	devtools: { enabled: true },
	css: [
		'@mdi/font/css/materialdesignicons.min.css',
		'~/assets/styles/global.scss'
	],
	app: {
		head: {
		title: 'Карточка абонента',
		},
	},
	runtimeConfig: {
		public: {
		API_TOKEN: process.env.NUXT_PUBLIC_API_TOKEN,
		API_BASE_URL: process.env.NUXT_PUBLIC_API_BASE_URL ?? 'http://192.168.50.83:3333/api', // шлюз внутри сети: у операторов нет доступа во внешку
		FACILITY_HANDLER_URL: process.env.NUXT_PUBLIC_FACILITY_HANDLER_URL ?? 'http://10.14.188.202:6002/api',
		PAYMENT_HANDLER_URL: process.env.NUXT_PUBLIC_PAYMENT_HANDLER_URL ?? 'http://10.14.188.202:6001/api'
		},
	},
	echarts: {
		renderer: 'canvas',
		charts: ['LineChart'],
		components: ['TooltipComponent', 'GridComponent', 'LegendComponent'],
	},
	// Сборка для Jira-плагина (npm run dev живёт на "/" без этих настроек)
	$production: {
		app: {
			baseURL: '/secure', // префикс роутера: /secure/profile/{account} (routing в atlassian-plugin.xml)
			cdnURL: '/download/resources/kg.gazprom.profiles/dist/', // откуда Jira отдаёт статику плагина
			head: {
				meta: [
					{ name: 'decorator', content: 'atl.general' }, // оборачиваем страницу в layout Jira (шапка, меню)
				],
			},
		},
	},
})
