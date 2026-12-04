<template>
	<div>
		<FlagWrapper v-if="appStore.flags.length"/>
		<NuxtLayout>
			<NuxtPage/>
		</NuxtLayout>
	</div>
</template>

<script lang="ts" setup>
import FlagWrapper from './components/common/FlagWrapper.vue';
const appStore = useAppStore();
</script>
