<template>
	<section id="profile-page">
		<BaseIsland v-if="accountStore.loading && !accountData" style="margin-top:1em;">
			Загрузка данных абонента...
		</BaseIsland>

		<BaseIsland v-else-if="accountStore.error && !accountData" style="margin-top:1em;">
			Не удалось загрузить данные абонента.
		</BaseIsland>

		<template v-else-if="accountData">
		<section class="profile-head">
			<section class="ph-user">
				<Avatar size="80px" :name="accountData.name || '?'"/>
				<div>
					<h2 style="margin:0; color:#171717;">{{ accountData.name || 'Абонент' }}</h2>
					<div style="color:#737373;">
						<span>Лицевой счет: </span>
						<span>{{ accountData.account }}</span>
						<span style="padding:0 .3em; user-select:none;">·</span>
						<span style="color:#157f3d; font-weight:700;">{{ 'Подключен' }}</span>
					</div>
				</div>
			</section>
		</section>

		<section class="statistics" style="display:flex; gap:1em; flex-wrap:wrap; margin-top:1em;">
			<template
				v-for="item of statsTiles" :key="item.title">
				<BaseIsland
					:class="['statistic-tile', [item.classes || []]]"
					:style="{ '--bg': item.bg, '--color': item.color }"
				>
					<section>
						<div style="padding:1em; border-radius:12px; color: var(--color); background-color:color-mix(in srgb, var(--bg) 8%, #fff);">
							<BaseIcon :name="item.icon" :size="'1.5em'" :color="item.color"/>
						</div>
					</section>
					<section>
						<div style="color:#737373;">{{ item.title }}</div>
						<div style="font-size:1.1em; font-weight:700;">{{ item.text }}</div>
					</section>
				</BaseIsland>
			</template>
		</section>

		<section style="margin-top:1em;">
			<BaseIsland title="Контактная информация" prependIcon="mdi-card-account-details" class="col-6">
				 <table class="contact-info-table">
					<tbody>
						<tr>
							<td>ФИО</td>
							<td>{{ accountData.name || 'Не указано' }}</td>
						</tr>
						<tr>
							<td>Лицевой счет</td>
							<td>
								<div style="display:inline-flex; gap:.4em; align-items:center; cursor:pointer;">
									{{ accountData.account }}
									<BaseIcon @click="copy(accountData.account)" name="mdi-content-copy" style="color:#737373"/>
								</div>
							</td>
						</tr>
						<tr>
							<td>Адрес</td>
							<td>{{ accountData.address || 'Не указан' }}</td>
						</tr>
						<tr>
							<td>Статус</td>
							<td style="color:#157f3d; font-weight:700;">{{ 'Подключён' }}</td>
						</tr>
						<tr>
							<td>Телефон</td>
							<td>{{ accountData.contacts.filter(c => c.type.toUpperCase().includes('PHONE')).map(c => c.value).join(', ') || 'Не указан' }}</td>
						</tr>
						<tr>
							<td>Email</td>
							<td>{{ accountData.contacts.filter(c => c.type.toUpperCase().includes('EMAIL')).map(c => c.value).join(', ') || 'Не указан' }}</td>
						</tr>
						<tr>
							<td>Счетчик</td>
							<td>
								<div><span>Модель: </span><span>{{ accountData.equipment?.model || 'Не указана' }}</span></div>
								<div><span>Номер: </span><span>{{ accountData.equipment?.number || 'Не указан' }}</span></div>
							</td>
						</tr>
						<tr>
							<td>Тип</td>
							<td>{{ accountStore.prettyType }}</td>
						</tr>

						<template v-if="accountData.ul">
							<tr>
								<td colspan="2" style="font-weight:700;">
									<BaseIcon name="mdi-information" style="color:#2563ea; margin-right:.4em;"/>
									<span>Сведения о дороговоре</span>
								</td>
							</tr>
							<tr>
								<td>Номер</td>
								<td>{{ accountData.ul.agreementNumber ?? 'Не указан' }}</td>
							</tr>
							<tr>
								<td>Дата заключения</td>
								<td>{{ accountData.ul.agreementDate ?? `Не указана` }}</td>
							</tr>
							<tr>
								<td>Тип деятельности</td>
								<td>{{ accountData.ul.typeOfActivity ?? `Не указана` }}</td>
							</tr>
							<tr>
								<td>Статус</td>
								<td>Действителен</td>
							</tr>
						</template>
					</tbody>
				 </table>
			</BaseIsland>
			<BaseIsland title="Финансовые данные" prependIcon="mdi-wallet-bifold" class="col-6">
				<section style="display:flex; gap:1em; flex-wrap:wrap;">
					<div :class="[`tile`, { red: accountData.balance < 0 }]">
						<div style="font-size:.9em;">Текущий баланс</div>
						<div style="font-size:1.4em; font-weight:700; line-height:1.6em;">{{ accountData.balance ?? '0.00' }} сом</div>
						<!-- <div style="font-size:.9em;">{{ accountData.balance > 0 ? `Долг` : `Предоплата` }}</div> -->
					</div>
					<div :class="[`tile`, { red: !accountData.bill }]">
						<div style="font-size:1.4em; font-weight:700; line-height:1.6em;">Квитанция</div>
						<div v-if="accountData.bill" style="font-size:.9em;">за {{ billMonthText }}</div>
						<div v-else style="font-size:.9em;">нету</div>
					</div>
				</section>
				<section v-if="Array.isArray(accountData?.payments)">
					<div style="font-weight:700; margin-top:1em;">Последние оплаты</div>
					<div v-if="!accountData.payments.length" style="font-weight:700; margin:2em 0 0 0; text-align:center; color:#737373; font-size:.9em;">Нет данных</div>
					<section v-else style="max-height:350px; overflow:auto;">
						<div v-for="(payment, index) of accountData.payments" :key="index" style="display:flex; gap:.5em; margin-top:.5em; background:#fafafa; padding:1em; border-radius:12px;">
							<div style="flex:33% 1 1; text-align:center;">
								<div style="font-weight:700; color:forestgreen;">{{ payment.amount }}</div>
								<div style="font-size:.9em; color:#737373;">{{ toLocaleDate(payment.created) }}</div>
							</div>
							<div style="flex:33% 1 1; padding:0 1em; font-size:.8em; text-align:center; border-width:0 1px 0 1px; border-style:solid; border-color:#e5e5e5;">
								<div :style="{color: payment.service.id === 2 ? '#659df2' : '#fe9f4d'}">{{ payment.service.name }}</div>
							</div>
							<div style="flex:33% 1 1; text-align:center; font-size:.9em; color:#525252;">{{ payment.supplier.name ?? 'Не указано' }}</div>
						</div>
					</section>
				</section>
			</BaseIsland>
		</section>

		<section style="margin-top:1em;">
			<BaseIsland v-if="accountData?.readings" title="История показаний" prependIcon="mdi-clipboard-list-outline" class="col-6">
				<section style="display:flex; flex-direction:column; gap:.5em;">
					<div style="font-size:.9em; display:flex; gap:.6em;">
						<div style="color:#737373;">Расчётный период:</div>
						<div style="color:#171717; font-weight:700;">Январь 2024</div>
					</div>

					<BaseTable :columns="[
						{ label: 'Дата', key: 'created' },
						{ label: 'Показание, м³', key: 'reading' },
						{ label: 'Расход', key: 'consumption' },
						{ label: 'Источник', key: 'supplier.name' },
						{ label: 'Статус', key: 'status' },
					]" :rows="readingsWithStatus">
						<template #cell.created="{ row, column }">{{ toLocaleDate( String(row[column.key]) ) }}</template>
						<template #cell.status="{ row, column }">
							<div :style="{ color: row?.status === 'Аномалия' ? '#b81c1d' : '#157f3d', fontWeight: '700' }">
								{{ row.status }}
							</div>
						</template>
					</BaseTable>
					<InfoBox
						v-if="abnormalReadings.length"
						type="warning"
						title="Внимание"
						:message="`Найдено аномальных показаний: ${abnormalReadings.length}. Проверьте резкие скачки расхода.`"
					/>
				</section>
			</BaseIsland>
			<BaseIsland title="Анализ потребления" prependIcon="mdi-chart-line" class="col-6">
				<section class="consumption-analytics">
					<div v-if="!consumptionDiagram.length" class="ca-state">Нет данных</div>
					<VChart v-else :option="dualLineChartOption" class="chart-small"/>
				</section>
			</BaseIsland>
		</section>
		</template>
	</section>
</template>

<script lang="ts" setup>
import Avatar from '~/components/common/Avatar.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import BaseIsland from '~/components/common/base/BaseIsland.vue';
import BaseTable from '~/components/common/base/BaseTable.vue';
import InfoBox from '~/components/common/InfoBox.vue';
import { formatMonth, toLocaleDate } from '~/utils/format';
const route = useRoute();
const appStore = useAppStore();
const accountStore = useAccountStore();
const accountData = computed(() => accountStore.accountData);
const applicationsText = computed(() => {
	const count = accountData.value?.applications?.length || 0;
	if (!count) return 'Нет заявок';
	if (count === 1) return '1 заявка';
	if (count > 1 && count < 5) return `${count} заявки`;
	return `${count} заявок`;
});
const tariff = computed(() => appStore.getTariff(accountData.value?.account));
const statsTiles = computed(() => [
	{ bg: '#2563ea', color: '#2863e4', title: 'Отключение в районе', 	icon: 'mdi-lightning-bolt', 				text: 'Плановое 18.01 - ул. Ленина', classes: [`no-api`] },
	{ bg: '#2563ea', color: '#2863e4', title: 'Текущий тариф', 			icon: 'mdi-currency-usd', 					text: tariff.value !== null ? `${tariff.value} сом/м³`: 'Не указан', },
	{ bg: '#2563ea', color: '#2863e4', title: 'Заявки', 				icon: 'mdi-file-document-multiple-outline', text: applicationsText.value, },
]);
const billMonthText = computed(() => {
	const bill = accountData.value?.bill;
	return bill ? (formatMonth(bill.accrualMonth) || bill.accrualMonth || 'период не указан') : '';
});
const readingsWithStatus = computed(() => {
	const readings = accountData.value?.readings || [];
	let normalConsumptionSum = 0;
	let normalConsumptionCount = 0;

	return readings.map((reading, index) => {
		const consumption = Number(reading.consumption);
		const averageConsumption = normalConsumptionCount
			? normalConsumptionSum / normalConsumptionCount
			: 0;
		const isAbnormal = Number.isFinite(consumption) && averageConsumption > 0 && Math.abs(consumption - averageConsumption) > 100;

		if (!isAbnormal && Number.isFinite(consumption) && consumption > 0) {
			normalConsumptionSum += consumption;
			normalConsumptionCount++;
		}

		return {
			...reading,
			status: isAbnormal && index !== 0 ? 'Аномалия' : 'Норма',
		};
	});
});
const abnormalReadings = computed(() => {
	return readingsWithStatus.value.filter(reading => reading.status === 'Аномалия');
});
const consumptionDiagram = computed(() => {
	return [...(accountData.value?.consumptionDiagram || [])].sort((a, b) => {
		return new Date(a.date).getTime() - new Date(b.date).getTime();
	});
});
const dualLineChartOption = computed(() => {
	const dates = consumptionDiagram.value.map(item => formatMonth(item.date) || toLocaleDate(item.date) || item.date);
	const consumption = consumptionDiagram.value.map(item => item.value);
	const temperature = consumptionDiagram.value.map(item => item.temperature);

	return {
		tooltip: {
			trigger: 'axis',
			backgroundColor: '#171717',
			borderWidth: 0,
			textStyle: { color: '#ffffff' }
		},
		legend: {
			top: 8,
			textStyle: { color: '#525252' },
			data: ['Расход', 'Температура']
		},
		grid: {
			left: 18,
			right: 18,
			top: 48,
			bottom: 24,
			containLabel: true
		},
		xAxis: {
			type: 'category',
			boundaryGap: false,
			data: dates,
			axisTick: { show: false },
			axisLine: { lineStyle: { color: '#d4d4d4' } },
			axisLabel: { color: '#737373' }
		},
		yAxis: [
			{
				type: 'value',
				axisLabel: { color: '#737373' },
				splitLine: { lineStyle: { color: '#eef2ff' } }
			},
			{
				type: 'value',
				axisLabel: { color: '#737373', formatter: '{value}°' },
				splitLine: { show: false }
			}
		],
		series: [
			{
				name: 'Расход',
				type: 'line',
				data: consumption,
				smooth: true,
				symbol: 'none',
				lineStyle: { width: 4, color: '#2563ea' },
				areaStyle: {
					color: 'rgba(37, 99, 234, 0.10)'
				}
			},
			{
				name: 'Температура',
				type: 'line',
				yAxisIndex: 1,
				data: temperature,
				smooth: true,
				symbolSize: 7,
				lineStyle: { width: 3, color: '#f97316', type: 'dashed' },
				itemStyle: { color: '#f97316' }
			}
		]
	};
});

onMounted(() => {
	checkAccountParam();
	appStore.ensureTariffs();
});

watch(() => route.params.account, () => {
	checkAccountParam();
});


const copy = async (text: string) => {
	if (navigator.clipboard)
		navigator.clipboard.writeText(text);
};

function checkAccountParam() {
	const account = Array.isArray(route.params.account) ? route.params.account[0] : route.params.account;
	if (!account) return;
	// Если аккаунт отличается от предыдущего
	if (accountStore.account !== account) {
		accountStore.setActiveAccount(account);
		return;
	}

	accountStore.fetchAccountData();
}
</script>

<style lang="scss">
#profile-page {
	.base-island .bi-title .base-icon {
		opacity: 1 !important;
		color: #2563ea;
	}

	.profile-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1em;
		margin-top: 1em;

		.ph-user {
			display: flex;
			align-items: center;
			gap: 1em;
		}
	}

	.tile {
		flex:auto 1 1;
		background:#e9effd;
		color:#2b63dd;
		padding:1em;
		border-radius:12px;
		text-align:center;

		&.red {
			background:#fef2f2;
			color:#dc2625;
		}
	}

	.statistics {
		.statistic-tile {
			display: flex;
			align-items: center;
			flex: 1 1 200px;
			flex-wrap: nowrap;
			gap: 1em;
		}
	}

	.contact-info-table {
		border-collapse: collapse;
		width: 100%;
		font-size:.9em;
		tr {
			&:not(:last-child) {
				td {
					border-bottom: 1px solid rgba(148, 163, 184, 0.18);
				}
			}
		}

		td {
			padding:.8em;

			&:first-child {
				color: #64748b;
			}
			&:last-child {
				color: #111827;
				font-weight: 600;
			}
		}
	}

	.consumption-analytics {
		display: flex;
		flex-direction: column;
		gap: 1rem;

		.ca-state {
			padding: 2em 0;
			color: #737373;
			font-size: .9em;
			font-weight: 700;
			text-align: center;
		}

		.chart-small {
			width: 100%;
			min-height: 380px;
			min-width:500px;
		}
	}
}
</style>
