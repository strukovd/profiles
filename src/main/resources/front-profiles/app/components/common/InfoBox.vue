<template>
	<section :class="[`info-box`, type]">
		<div class="icon-area">
			<BaseIcon v-if="iconName" :name="iconName" size="20px"/>
			<!-- <BaseIcon v-else="type === 'protect'" name="mdi-shield-lock" size="2em" color="#2563ea"/> -->
		</div>
		<div class="content-area">
			<h2>{{ title }}</h2>
			<p>{{ message }}</p>
		</div>
	</section>
</template>

<script lang="ts" setup>
import BaseIcon from './base/BaseIcon.vue';

const props = defineProps({
	title: String,
	message: String,
	type: { type: String as () => `info`|`error`|`warning`|`protect`|`success`, default: '' },
});

const iconName = computed(() => {
	switch (props.type) {
		case 'info':
			return 'mdi-information';
		case 'warning':
			return 'mdi-alert-circle';
		case 'error':
			return 'mdi-alert';
		case 'protect':
			return 'mdi-shield-lock';
		case 'success':
			return 'mdi-check-circle';
		default:
			return '';
	}
});
</script>

<style lang="scss">
// Сообщение в стиле AUI message (Jira): светлая заливка по типу, цветная иконка, без рамки
.info-box {
	display: flex;
	align-items: flex-start;
	gap: 12px;
	margin: 12px 0 0 0;
	padding: 12px 16px;
	border-radius: var(--j-radius, 3px);
	font-size: 14px;
	color: var(--j-text, #172b4d);
	background: var(--j-bg-neutral, #f4f5f7);

	.icon-area {
		flex: none;
		line-height: 20px;
	}

	h2 {
		font-size: 14px;
		font-weight: 600;
		line-height: 20px;
		margin: 0;
	}
	p {
		margin: 4px 0 0 0;
		white-space: pre-wrap;
	}

	&.info, &.protect {
		background: var(--j-blue-bg, #deebff);
		.icon-area { color: #0052cc; }
	}
	&.warning {
		background: var(--j-yellow-bg, #fffae6);
		.icon-area { color: var(--j-yellow, #ff8b00); }
	}
	&.error {
		background: var(--j-red-bg, #ffebe6);
		.icon-area { color: #de350b; }
	}
	&.success {
		background: var(--j-green-bg, #e3fcef);
		.icon-area { color: #00875a; }
	}
}
</style>
