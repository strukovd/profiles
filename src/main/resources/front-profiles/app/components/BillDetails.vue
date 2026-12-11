<template>
	<div class="bill-details">
		<section class="bd-head">
			<div class="bd-meta">
				<div>
					<div class="bd-label">Абонент</div>
					<div>{{ bill.fullName || 'Не указан' }}</div>
				</div>
				<div>
					<div class="bd-label">Адрес</div>
					<div>{{ bill.address || 'Не указан' }}</div>
				</div>
				<div>
					<div class="bd-label">Последняя оплата</div>
					<div>{{ bill.lastPayDate ? `${formatDate(bill.lastPayDate)} · ${money(bill.lastPayGasValue + bill.lastPayFineValue)}` : 'Нет данных' }}</div>
				</div>
			</div>
			<div :class="['bd-total', bill.payValue > 0 ? 'j-tone-red' : 'j-tone-green']">
				<div class="bd-label">К оплате</div>
				<div class="bd-total-value">{{ money(bill.payValue) }}</div>
			</div>
		</section>

		<section class="bd-sections">
			<section class="bd-block">
				<h5><BaseIcon name="mdi-counter" size="16px"/>Показания</h5>
				<div class="bd-row">
					<span>Последние <small>{{ formatDate(bill.lastReadingsDate) || 'дата не указана' }}</small></span>
					<b>{{ bill.lastReadingsValue }} м³</b>
				</div>
				<div class="bd-row">
					<span>Предыдущие <small>{{ formatDate(bill.prevReadingsDate) || 'дата не указана' }}</small></span>
					<b>{{ bill.prevReadingsValue }} м³</b>
				</div>
				<div class="bd-row">
					<span>Расход</span>
					<b>{{ consumption }} м³</b>
				</div>
				<div class="bd-row">
					<span>К начислению</span>
					<b>{{ bill.accrualM3Value }} м³</b>
				</div>
			</section>

			<section class="bd-block">
				<h5><BaseIcon name="mdi-alert-circle-outline" size="16px"/>Задолженность на начало месяца</h5>
				<div class="bd-row">
					<span>Начислено</span>
					<b>{{ money(bill.balanceAccrualGasValue) }}</b>
				</div>
				<div class="bd-row">
					<span>Пеня</span>
					<b>{{ money(bill.balanceAccrualFineValue) }}</b>
				</div>
				<div class="bd-row bd-sum">
					<span>Итого долг</span>
					<span :class="['j-lozenge', debtValue > 0 ? 'error' : 'success']">{{ debtValue > 0 ? money(debtValue) : 'Нет' }}</span>
				</div>
			</section>

			<section class="bd-block">
				<h5><BaseIcon name="mdi-calculator-variant-outline" size="16px"/>Начислено за период</h5>
				<div class="bd-row">
					<span>Тариф</span>
					<b>{{ money(bill.tariff) }} / м³</b>
				</div>
				<div class="bd-row">
					<span>Начислено</span>
					<b>{{ money(bill.accrualGasValue) }}</b>
				</div>
				<div class="bd-row">
					<span>Перерасчет</span>
					<b>{{ bill.accrualRecalculationValue ? money(bill.accrualRecalculationValue) : 'Нет' }}</b>
				</div>
				<div class="bd-row">
					<span>Пеня</span>
					<b>{{ bill.accrualFineValue ? money(bill.accrualFineValue) : 'Нет' }}</b>
				</div>
			</section>

			<section class="bd-block">
				<h5><BaseIcon name="mdi-cash-check" size="16px"/>К оплате</h5>
				<div class="bd-row">
					<span>Газ</span>
					<b>{{ money(bill.payGasValue) }}</b>
				</div>
				<div class="bd-row">
					<span>Пеня</span>
					<b>{{ money(bill.payFineValue) }}</b>
				</div>
				<div v-if="bill.overpayValue" class="bd-row">
					<span>Переплата</span>
					<b>{{ money(bill.overpayValue) }}</b>
				</div>
				<div class="bd-row bd-sum">
					<span>Итого</span>
					<span :class="['j-lozenge', bill.payValue > 0 ? 'error' : 'success']">{{ money(bill.payValue) }}</span>
				</div>
			</section>
		</section>
	</div>
</template>

<script lang="ts" setup>
/**
 * Детали квитанции. Перенесено из портала (modals/BillDetails.vue) без модалки: данные приходят пропсом
 */
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import type { AccountData } from '~/types/Facility';
import { formatDate } from '~/utils/format';

const props = defineProps<{
	bill: NonNullable<AccountData['bill']>;
}>();

const consumption = computed(() => props.bill.lastReadingsValue - props.bill.prevReadingsValue);
const debtValue = computed(() => props.bill.balanceAccrualGasValue + props.bill.balanceAccrualFineValue);

const moneyFormatter = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function money(value: number | null | undefined) {
	return `${moneyFormatter.format(Number(value || 0))} сом`;
}
</script>

<style lang="scss">
.bill-details {
	.bd-label {
		font-size: 12px;
		color: var(--j-text-subtle);
	}

	.bd-head {
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		gap: 16px;

		.bd-meta {
			display: flex;
			flex-wrap: wrap;
			gap: 8px 32px;
			flex: 1 1 400px;
		}
		.bd-total {
			padding: 8px 16px;
			border-radius: var(--j-radius);
			background: var(--tone-bg);
			text-align: right;

			.bd-total-value {
				font-size: 20px;
				font-weight: 500;
				line-height: 24px;
				color: var(--tone);
			}
		}
	}

	// Разделы в ряд, на узком экране переносятся
	.bd-sections {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 16px;
		margin-top: 16px;
	}

	.bd-block {
		padding: 12px;
		border-radius: var(--j-radius);
		background: var(--j-bg-neutral);

		h5 {
			display: flex;
			align-items: center;
			gap: 6px;
			margin-bottom: 8px;
			font-size: 12px;
			font-weight: 600;
			color: var(--j-text-subtle);

			.base-icon { color: var(--j-link); }
		}
	}

	.bd-row {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
		padding: 4px 0;

		&:not(:last-child) {
			border-bottom: 1px solid var(--j-border);
		}
		small {
			color: var(--j-text-subtlest);
		}
		b {
			font-weight: 600;
			white-space: nowrap;
		}
		&.bd-sum {
			align-items: center;
		}
	}
}
</style>
