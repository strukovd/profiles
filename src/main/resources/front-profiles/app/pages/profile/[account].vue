<template>
	<section id="profile-page">
		<div v-if="accountStore.loading && !accountData" class="j-empty">Загрузка данных абонента...</div>

		<InfoBox v-else-if="accountStore.error && !accountData" type="error" title="Ошибка" message="Не удалось загрузить данные абонента."/>

		<template v-else-if="accountData">
		<section class="profile-head">
			<Avatar size="48px" :name="accountData.name || '?'"/>
			<div>
				<h1 class="ph-name">{{ accountData.name || 'Абонент' }}</h1>
				<div class="ph-meta">
					<span>Лицевой счет {{ accountData.account }}</span>
					<span class="ph-dot">·</span>
					<span class="j-lozenge success">Подключён</span>
				</div>
			</div>
		</section>

		<section class="statistics">
			<BaseIsland
				v-for="item of statsTiles" :key="item.title"
				:class="['statistic-tile', `j-tone-${item.tone}`, { clckble: item.action }]"
				@click="item.action?.()"
			>
				<div class="st-icon"><BaseIcon :name="item.icon" size="20px"/></div>
				<div>
					<div class="st-label">{{ item.title }}</div>
					<div class="st-value">{{ item.text }}</div>
				</div>
				<BaseIcon v-if="item.action" :name="item.expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="20px" class="st-chevron"/>
			</BaseIsland>
		</section>

		<!-- Заявки абонента, разворачиваются по клику на плитку «Заявки» -->
		<BaseIsland v-if="applicationsOpen && applications.length" title="Заявки абонента" prependIcon="mdi-file-document-multiple-outline" class="applications">
			<BaseTable :columns="[
				{ label: 'Ключ', key: 'issueKey' },
				{ label: 'Описание', key: 'summary' },
				{ label: 'Статус', key: 'status.name' },
				{ label: 'Проект', key: 'project.name' },
				{ label: 'Исполнитель', key: 'assignee' },
				{ label: 'Создана', key: 'created' },
			]" :rows="applications">
				<template #cell.issueKey="{ value }">
					<a :href="issueUrl(String(value))" class="ap-key">{{ value }}</a>
				</template>
				<template #cell.summary="{ value }">
					<div class="ap-summary">{{ value || 'Без описания' }}</div>
				</template>
				<template #cell.status.name="{ value }">
					<span :class="['j-lozenge', isDoneStatus(value) ? 'success' : 'complete']">{{ value || 'Без статуса' }}</span>
				</template>
				<template #cell.assignee="{ value }">{{ value || 'Не назначен' }}</template>
				<template #cell.created="{ value }">{{ toLocaleDate(String(value)) }}</template>
			</BaseTable>
		</BaseIsland>

		<section class="profile-row">
			<BaseIsland title="Контактная информация" prependIcon="mdi-card-account-details" class="col-6">
				<!-- Редактирование юр. лица: только admin2 и только для UL -->
				<template v-if="canEditCounterparty && !editing" #actions>
					<button type="button" class="j-link-button" @click="startEdit">
						<BaseIcon name="mdi-pencil-outline" size="16px"/> Редактировать
					</button>
				</template>
				<table :class="['contact-info-table', { editing }]">
					<tbody>
						<tr>
							<td>{{ isUL ? 'Наименование' : 'ФИО' }}</td>
							<td>
								<BaseTextBox v-if="editing" v-model="form.name" :error="formErrors.name" :disabled="saving" placeholder="Наименование организации"/>
								<template v-else>{{ accountData.name || 'Не указано' }}</template>
							</td>
						</tr>
						<tr v-if="isUL">
							<td>ИНН</td>
							<td>
								<BaseTextBox v-if="editing" v-model="form.inn" :error="formErrors.inn" :disabled="saving" placeholder="Только цифры"/>
								<template v-else>{{ accountData.ul?.inn || 'Не указан' }}</template>
							</td>
						</tr>
						<tr>
							<td>Лицевой счет</td>
							<td>
								<div class="ci-copy">
									{{ accountData.account }}
									<BaseIcon @click="copy(accountData.account)" name="mdi-content-copy" title="Скопировать"/>
								</div>
							</td>
						</tr>
						<tr>
							<td>Адрес</td>
							<td>
								<BaseTextBox v-if="editing" v-model="form.address" :error="formErrors.address" :disabled="saving" placeholder="Адрес"/>
								<template v-else>{{ accountData.address || 'Не указан' }}</template>
							</td>
						</tr>
						<tr v-if="editing">
							<td></td>
							<td>
								<div class="ci-edit-actions">
									<BaseButton :loading="saving" @click="saveEdit">Сохранить</BaseButton>
									<BaseButton variant="secondary" :disabled="saving" @click="cancelEdit">Отмена</BaseButton>
								</div>
							</td>
						</tr>
						<tr>
							<td>Статус</td>
							<td><span class="j-lozenge success">Подключён</span></td>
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
								<td colspan="2" class="ci-section">Сведения о договоре</td>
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
								<td><span class="j-lozenge success">Действителен</span></td>
							</tr>
						</template>
					</tbody>
				</table>
			</BaseIsland>
			<BaseIsland title="Финансовые данные" prependIcon="mdi-wallet-bifold" class="col-6">
				<section class="finance">
					<div :class="['fi-item', accountData.balance < 0 ? 'j-tone-red' : 'j-tone-blue']">
						<div class="fi-label">Текущий баланс</div>
						<div class="fi-value">{{ accountData.balance ?? '0.00' }} сом</div>
					</div>
					<div
						:class="['fi-item', accountData.bill ? 'j-tone-blue' : 'j-tone-red', { clickable: accountData.bill }]"
						@click="accountData.bill && (billOpen = !billOpen)"
					>
						<div class="fi-label">Квитанция</div>
						<div class="fi-value">{{ accountData.bill ? `за ${billMonthText}` : 'Нет' }}</div>
						<BaseIcon v-if="accountData.bill" :name="billOpen ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="20px" class="fi-chevron"/>
					</div>
				</section>
				<section>
					<div class="sub-title">Последние оплаты</div>
					<!-- Первая загрузка: скелетон. При повторной (после отмены платежа) старый список остаётся на месте -->
					<div v-if="accountStore.paymentsLoading && !accountData.payments" class="payments-skeleton">
						<BaseSkeleton v-for="i of 4" :key="i" height="28px" borderRadius="3px"/>
					</div>
					<div v-else-if="accountStore.paymentsError" class="payments-error">
						<InfoBox type="error" title="Оплаты не загрузились" :message="accountStore.paymentsError"/>
						<button type="button" class="j-link-button" @click="accountStore.fetchPayments()">
							<BaseIcon name="mdi-refresh" size="16px"/> Повторить
						</button>
					</div>
					<div v-else-if="!accountData.payments?.length" class="j-empty">Нет данных</div>
					<div v-else class="payments">
						<BaseTable :columns="paymentColumns" :rows="accountData.payments">
							<template #cell.created="{ row, column }"><span style="color:darkred; font-weight:700;">{{ toLocaleDate( String(row[column.key]) ) }}</span></template>
							<template #cell.txnId="{ value }"><span class="txn-id">{{ value || '—' }}</span></template>
							<template #cell.amount="{ value }"><b style="color:darkgreen;">{{ value }}</b></template>
							<!-- Газ — синий, услуги — жёлто-оранжевый -->
							<template #cell.service.name="{ row, value }">
								<span :class="['j-lozenge', row.type === 'service' ? 'moved' : 'complete']" :title="row.type === 'service' ? 'Оплата за услугу' : 'Оплата за газ'">
									{{ value || (row.type === 'service' ? 'Услуга' : 'Газ') }}
								</span>
							</template>
							<template #cell.supplier.name="{ value }">{{ value || 'Не указано' }}</template>
							<!-- Отменить можно только платёж текущего месяца (ограничение payment-handler) -->
							<template #cell.actions="{ row }">
								<InlineDelete v-if="row.id && isCurrentMonth(row.created)" :title="`Отменить платёж ${row.txnId ?? row.id}`" question="Отменить?"
									:action="() => cancelPayment(row.id as string)"/>
								<span v-else class="no-delete" :title="row.id ? 'Отменить можно только платёж текущего месяца' : 'У платежа нет id — отменить нельзя'">
									<BaseIcon name="mdi-lock-outline" size="16px"/>
								</span>
							</template>
						</BaseTable>
					</div>
				</section>
			</BaseIsland>
			<!-- Детали квитанции, разворачиваются по клику на плитку «Квитанция» -->
			<BaseIsland v-if="billOpen && accountData.bill" :title="`Квитанция за ${billMonthText}`" prependIcon="mdi-receipt-text-outline" class="col-12">
				<BillDetails :bill="accountData.bill"/>
			</BaseIsland>
		</section>

		<section class="profile-row">
			<BaseIsland v-if="accountData?.readings" title="История показаний" prependIcon="mdi-clipboard-list-outline" class="col-6">
				<section class="readings">
					<div class="rd-period">
						<span>Расчётный период:</span>
						<b>Январь 2024</b>
					</div>

					<BaseTable :columns="readingColumns" :rows="readingsWithStatus">
						<template #cell.created="{ row, column }">{{ toLocaleDate( String(row[column.key]) ) }}</template>
						<template #cell.status="{ row }">
							<span :class="['j-lozenge', row?.status === 'Аномалия' ? 'error' : 'success']">{{ row.status }}</span>
						</template>
						<!-- Удалить можно только наши показания: у показаний РНГ и юр. лиц id нет -->
						<template #cell.actions="{ row }">
							<InlineDelete v-if="row.id" title="Удалить показание"
								:action="() => deleteReading(row.id as number)"/>
							<span v-else class="no-delete" title="Показание из РНГ или базы юр. лиц — удалить нельзя (удаляются только показания из нашей базы)">
								<BaseIcon name="mdi-lock-outline" size="16px"/>
							</span>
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
					<div v-if="!consumptionDiagram.length" class="j-empty">Нет данных</div>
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
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import InfoBox from '~/components/common/InfoBox.vue';
import BillDetails from '~/components/BillDetails.vue';
import InlineDelete from '~/components/common/InlineDelete.vue';
import BaseSkeleton from '~/components/common/base/BaseSkeleton.vue';
import { formatMonth, isCurrentMonth, toLocaleDate } from '~/utils/format';
const route = useRoute();
const accountStore = useAccountStore();
const accountData = computed(() => accountStore.accountData);
const applicationsText = computed(() => {
	const count = accountData.value?.applications?.length || 0;
	if (!count) return 'Нет заявок';
	if (count === 1) return '1 заявка';
	if (count > 1 && count < 5) return `${count} заявки`;
	return `${count} заявок`;
});
const tariff = computed(() => accountData.value?.tariff ?? null); // приходит в /info, отдельно не грузим
const statsTiles = computed(() => [
	{ title: 'Текущий тариф', icon: 'mdi-currency-usd', tone: 'teal', text: tariff.value !== null ? `${tariff.value} сом/м³`: 'Не указан', },
	{
		title: 'Заявки', icon: 'mdi-file-document-multiple-outline', tone: 'slate', text: applicationsText.value,
		action: applications.value.length ? () => { applicationsOpen.value = !applicationsOpen.value; } : null,
		expanded: applicationsOpen.value,
	},
]);

// Заявки абонента (задачи Jira)
const applications = computed(() => accountData.value?.applications || []);
const applicationsOpen = ref(false);
const billOpen = ref(false);
watch(() => accountData.value?.account, () => { // при смене абонента сворачиваем
	applicationsOpen.value = false;
	billOpen.value = false;
	editing.value = false;
});

// Редактирование юр. лица (наименование, адрес, ИНН): facility-handler PUT /v1/counterparty
const isUL = computed(() => accountData.value?.type === 'UL');
const canEditCounterparty = computed(() => isUL.value && !!useProfileUser().canEditCounterparty);
const editing = ref(false);
const saving = ref(false);
const form = reactive({ name: '', address: '', inn: '' });
const formErrors = reactive<{ name?: string; address?: string; inn?: string }>({});

function startEdit() {
	const data = accountData.value;
	if (!data) return;
	form.name = data.name || '';
	form.address = data.address || '';
	form.inn = data.ul?.inn || '';
	Object.assign(formErrors, { name: undefined, address: undefined, inn: undefined });
	editing.value = true;
}
function cancelEdit() {
	editing.value = false;
}
function validateForm() {
	formErrors.name = form.name.trim() ? undefined : 'Укажите наименование';
	formErrors.address = form.address.trim() ? undefined : 'Укажите адрес';
	formErrors.inn = /^\d*$/.test(form.inn.trim()) ? undefined : 'Только цифры';
	return !formErrors.name && !formErrors.address && !formErrors.inn;
}
async function saveEdit() {
	if (!validateForm()) return;
	const ul = accountData.value?.ul;
	const inn = form.inn.trim();
	// ИНН отправляем, если бэк его отдаёт (иначе не знаем текущий и можем затереть) или его ввели вручную
	const sendInn = (!!ul && 'inn' in ul) || inn !== '';

	saving.value = true;
	try {
		await accountStore.updateCounterparty({
			name: form.name.trim(),
			address: form.address.trim(),
			...(sendInn ? { inn } : {}),
		});
		editing.value = false;
		$flags.success('Данные юр. лица сохранены', { title: 'Редактирование' });
	}
	catch (error) {
		$flags.error(errorText(error, 'Не удалось сохранить данные'), { title: 'Ошибка сохранения' });
	}
	finally {
		saving.value = false;
	}
}

// Ссылка на задачу в Jira (с учётом context path, если Jira не в корне)
function issueUrl(issueKey: string) {
	const contextPath = import.meta.client ? (window.AJS?.contextPath?.() ?? '') : '';
	return `${contextPath}/browse/${encodeURIComponent(issueKey)}`;
}

// Завершённые статусы определяем по названию: «Архив», «Закрыто», «Завершено», «Выполнено», «Решено»...
function isDoneStatus(name: unknown) {
	return /архив|закры|заверш|выполн|решен|done|closed|resolved/i.test(String(name || ''));
}
// Удаление показаний и отмена оплат — только для групп admin2 / readings-manager / payments-manager (флаги от плагина)
const { $flags } = useNuxtApp();
const profileUser = useProfileUser();
const actionsColumn = { label: '', key: 'actions', width: '1%' };
const readingColumns = computed(() => [
	{ label: 'Дата', key: 'created' },
	{ label: 'Показание, м³', key: 'reading' },
	{ label: 'Расход', key: 'consumption' },
	{ label: 'Источник', key: 'supplier.name' },
	{ label: 'Статус', key: 'status' },
	...(profileUser.canDeleteReadings ? [actionsColumn] : []),
]);
const paymentColumns = computed(() => [
	{ label: 'Дата', key: 'created' },
	{ label: 'ID транзакции', key: 'txnId' },
	{ label: 'Сумма', key: 'amount' },
	{ label: 'Услуга', key: 'service.name' },
	{ label: 'Получатель', key: 'supplier.name' },
	...(profileUser.canDeletePayments ? [actionsColumn] : []),
]);

// Текст ошибки из ответа сервиса (форматы разные, см. utils/apiError.ts)
function errorText(error: unknown, fallback: string) {
	return apiErrorMessage((error as { data?: unknown } | null)?.data) || fallback;
}
async function deleteReading(id: number) {
	try {
		await accountStore.deleteReading(id);
		$flags.success('Показание удалено', { title: 'Удаление показания' });
	}
	catch (error) {
		$flags.error(errorText(error, 'Не удалось удалить показание'), { title: 'Ошибка удаления' });
	}
}
async function cancelPayment(uuid: string) {
	try {
		await accountStore.cancelPayment(uuid);
		$flags.success('Платёж отменён', { title: 'Отмена платежа' });
	}
	catch (error) {
		$flags.error(errorText(error, 'Не удалось отменить платёж'), { title: 'Ошибка отмены' });
	}
}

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
			backgroundColor: '#172b4d',
			borderWidth: 0,
			textStyle: { color: '#ffffff' }
		},
		legend: {
			top: 8,
			textStyle: { color: '#5e6c84' },
			data: ['Расход', 'Температура']
		},
		grid: {
			left: 18,
			right: 18,
			top: 48,
			bottom: 24,
			// containLabel в ECharts 6 без LegacyGridContainLabel не работает, подписи осей и так не обрезаются (outerBounds)
		},
		xAxis: {
			type: 'category',
			boundaryGap: false,
			data: dates,
			axisTick: { show: false },
			axisLine: { lineStyle: { color: '#dfe1e6' } },
			axisLabel: { color: '#6b778c' }
		},
		yAxis: [
			{
				type: 'value',
				axisLabel: { color: '#6b778c' },
				splitLine: { lineStyle: { color: '#ebecf0' } }
			},
			{
				type: 'value',
				axisLabel: { color: '#6b778c', formatter: '{value}°' },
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
				lineStyle: { width: 2, color: '#0052cc' },
				areaStyle: {
					color: 'rgba(0, 82, 204, 0.08)'
				}
			},
			{
				name: 'Температура',
				type: 'line',
				yAxisIndex: 1,
				data: temperature,
				smooth: true,
				symbolSize: 5,
				lineStyle: { width: 2, color: '#ff991f', type: 'dashed' },
				itemStyle: { color: '#ff991f' }
			}
		]
	};
});

onMounted(() => {
	checkAccountParam();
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
// Стили в духе Jira 8 (ADG), токены --j-* объявлены в assets/styles/global.scss
#profile-page {
	.profile-head {
		display: flex;
		align-items: center;
		gap: 12px;

		.ph-name {
			font-size: 24px;
			font-weight: 500;
			line-height: 28px;
		}
		.ph-meta {
			display: flex;
			align-items: center;
			gap: 6px;
			margin-top: 4px;
			color: var(--j-text-subtle);
		}
		.ph-dot {
			user-select: none;
		}
	}

	.statistics {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		margin-top: 20px;

		.statistic-tile {
			display: flex;
			align-items: center;
			gap: 12px;
			flex: 1 1 200px;
			padding: 12px 16px;
		}
		.st-icon {
			display: flex;
			padding: 8px;
			border-radius: var(--j-radius);
			color: var(--tone, #42526e);
			background: var(--tone-bg, var(--j-bg-neutral));
		}
		.st-label {
			font-size: 12px;
			color: var(--j-text-subtle);
		}
		.st-value {
			font-weight: 600;
		}
		.statistic-tile.clckble {
			cursor: pointer;
			user-select: none;
			&:hover {
				background-color:#f7f7f7;
			}
		}
		.st-chevron {
			margin-left: auto;
			color: var(--j-text-subtlest);
		}
	}

	.applications {
		margin-top: 16px;

		.ap-key {
			color: var(--j-link);
			font-weight: 500;
			text-decoration: none;
			&:hover { text-decoration: underline; }
		}
		.ap-summary {
			min-width: 200px;
			max-width: 480px;
			white-space: normal;
		}
	}

	.profile-row {
		margin-top: 16px;
	}

	.sub-title {
		margin: 16px 0 4px;
		font-size: 12px;
		font-weight: 600;
		color: var(--j-text-subtle);
	}

	.contact-info-table {
		border-collapse: collapse;
		width: 100%;

		tr:not(:last-child) td {
			border-bottom: 1px solid var(--j-border-light);
		}
		td {
			padding: 6px 8px;
			vertical-align: top;

			&:first-child {
				width: 35%;
				color: var(--j-text-subtle);
			}
		}
		&.editing td { vertical-align: middle; }
		td.ci-section {
			padding-top: 16px;
			font-weight: 600;
			color: var(--j-text);
		}
		.ci-copy {
			display: inline-flex;
			align-items: center;
			gap: 6px;

			.base-icon {
				cursor: pointer;
				color: var(--j-text-subtlest);
				&:hover { color: var(--j-link); }
			}
		}
	}

	.finance {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;

		.fi-item {
			position: relative;
			flex: 1 1 160px;
			padding: 12px;
			border-radius: var(--j-radius);
			background: var(--tone-bg, var(--j-bg-neutral));
		}
		.fi-label {
			font-size: 12px;
			color: var(--j-text-subtle);
		}
		.fi-value {
			margin-top: 4px;
			font-size: 20px;
			font-weight: 500;
			line-height: 24px;
			color: var(--tone, var(--j-text));
		}
		.fi-item.clickable {
			cursor: pointer;
			user-select: none;
			&:hover { box-shadow: inset 0 0 0 1px var(--tone); }
		}
		.fi-chevron {
			position: absolute;
			top: 12px;
			right: 12px;
			color: var(--tone);
		}
	}

	// Замочек вместо корзины: запись удалить нельзя, причина — в подсказке (title)
	.no-delete {
		display: inline-flex;
		padding: 3px;
		color: var(--j-border);
		cursor: help;

		&:hover { color: var(--j-text-subtlest); }
	}

	.ci-edit-actions {
		display: flex;
		gap: 8px;
		padding: 4px 0;
	}

	.payments-skeleton {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.payments-error {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
	}

	.j-link-button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 0;
		border: none;
		background: none;
		color: var(--j-link);
		font: inherit;
		cursor: pointer;

		&:hover { text-decoration: underline; }
	}

	// ID транзакции: моноширинный, чтобы удобно сверять с банком и выделять целиком
	.txn-id {
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
		font-size: 12px;
		color: var(--j-text-subtle);
		user-select: all;
		white-space: nowrap;
	}

	.payments {
		max-height: 350px;
		overflow: auto;
	}

	.readings {
		display: flex;
		flex-direction: column;
		gap: 8px;

		.rd-period {
			display: flex;
			gap: 6px;
			color: var(--j-text-subtle);
			b { color: var(--j-text); }
		}
	}

	.consumption-analytics {
		display: flex;
		flex-direction: column;
		gap: 1rem;

		.chart-small {
			width: 100%;
			height: 380px; // ECharts нужна явная высота: от min-height внутренний контейнер получает 0
		}
	}
}
</style>
