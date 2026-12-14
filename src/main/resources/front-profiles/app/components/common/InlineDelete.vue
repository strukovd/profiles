<template>
	<span class="inline-delete">
		<button v-if="state === 'idle'" type="button" class="id-trigger" :title="title" :aria-label="title" @click.stop="state = 'confirm'">
			<BaseIcon name="mdi-delete-outline" size="18px"/>
		</button>
		<span v-else class="id-confirm" @click.stop>
			<span class="id-question">{{ question }}</span>
			<button type="button" class="id-yes" :disabled="state === 'busy'" @click="confirm">
				<BaseIcon v-if="state === 'busy'" name="mdi-loading" size="14px" class="id-spin"/>
				<template v-else>Да</template>
			</button>
			<button type="button" class="id-no" :disabled="state === 'busy'" @click="state = 'idle'">Нет</button>
		</span>
	</span>
</template>

<script lang="ts" setup>
/**
 * Удаление с подтверждением прямо в строке: корзина → «Удалить? Да / Нет».
 * action — асинхронное удаление; пока выполняется, кнопки заблокированы.
 * Ошибки показывает сам action (через $flags), тут просто возвращаемся к корзине
 */
import BaseIcon from '~/components/common/base/BaseIcon.vue';

const props = withDefaults(defineProps<{
	action: () => Promise<unknown>;
	title?: string;
	question?: string;
}>(), {
	title: 'Удалить',
	question: 'Удалить?',
});

const state = ref<'idle' | 'confirm' | 'busy'>('idle');

async function confirm() {
	state.value = 'busy';
	try {
		await props.action();
	}
	finally {
		state.value = 'idle';
	}
}
</script>

<style lang="scss" scoped>
.inline-delete {
	display: inline-flex;
	align-items: center;
	white-space: nowrap;

	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border: none;
		border-radius: 3px;
		font: inherit;
		cursor: pointer;

		&:disabled { cursor: default; opacity: .7; }
	}

	.id-trigger {
		padding: 2px;
		background: none;
		color: var(--j-text-subtlest);

		&:hover { background: var(--j-red-bg); color: var(--j-red); }
	}

	.id-confirm {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
	}
	.id-question { color: var(--j-red); font-weight: 600; margin-right: 2px; }

	.id-yes, .id-no {
		min-width: 32px;
		height: 22px;
		padding: 0 8px;
		font-size: 12px;
		font-weight: 500;
	}
	.id-yes { background: #de350b; color: #fff; &:hover:not(:disabled) { background: #bf2600; } }
	.id-no { background: var(--j-bg-neutral); color: var(--j-text); &:hover:not(:disabled) { background: var(--j-border); } }

	.id-spin { animation: id-spin 1s linear infinite; }
}

@keyframes id-spin { to { transform: rotate(360deg); } }
</style>
