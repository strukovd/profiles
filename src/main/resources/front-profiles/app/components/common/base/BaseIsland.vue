<template>
	<div class="base-island">
		<h4 v-if="title" class="bi-title">
			<BaseIcon v-if="prependIcon" :name="prependIcon" size="16px" class="bi-title-icon"></BaseIcon>
			<span>{{ title }}</span>
			<!-- Кнопки справа в заголовке (например, «Редактировать») -->
			<div v-if="$slots.actions" class="bi-actions"><slot name="actions"></slot></div>
		</h4>
		<slot name="default"></slot>
	</div>
</template>

<script lang="ts" setup>
import BaseIcon from './BaseIcon.vue';

const props = defineProps({
	title: String,
	prependIcon: String
});
</script>

<style lang="scss">
// Блок в стиле модулей на странице задачи Jira: тонкая рамка, скругление 3px, заголовок 14px
.base-island {
	background-color: #ffffff;
	border: 1px solid var(--j-border, #dfe1e6);
	border-radius: var(--j-radius, 3px);
	padding: 16px;
	overflow: auto;

	.bi-actions {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 4px;
		font-size: 14px;
		font-weight: 400;
	}

	.bi-title {
		display: flex;
		align-items: center;
		gap: 6px;
		color: var(--j-text, #172b4d);
		font-size: 14px;
		font-weight: 600;
		line-height: 20px;
		padding-bottom: 8px;
		margin-bottom: 12px;
		border-bottom: 1px solid var(--j-border-light, #ebecf0);

		.bi-title-icon {
			color: var(--j-link, #0052cc);
		}
	}
}
</style>
