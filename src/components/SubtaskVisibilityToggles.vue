<!--
Nextcloud - Tasks

This library is free software; you can redistribute it and/or
modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
License as published by the Free Software Foundation; either
version 3 of the License, or any later version.

This library is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU AFFERO GENERAL PUBLIC LICENSE for more details.

You should have received a copy of the GNU Affero General Public
License along with this library. If not, see <http://www.gnu.org/licenses/>.

-->

<template>
	<!-- Inline styles keep the toggles on one row right of the task input even
	     when the browser still serves a stale CSS chunk. -->
	<div class="subtask-visibility-toggles"
		style="display: flex; flex-wrap: nowrap; flex: 0 0 auto; align-items: center;">
		<NcButton variant="tertiary"
			class="subtask-visibility-toggle"
			data-subtask-visibility="uncompleted"
			:title="uncompletedLabel"
			:aria-label="uncompletedLabel"
			:pressed="!showUncompletedSubtasks"
			@click="toggleShowUncompletedSubtasks">
			<template #icon>
				<CheckboxBlankCircleOutline v-if="showUncompletedSubtasks" :size="20" />
				<CircleOffOutline v-else :size="20" />
			</template>
		</NcButton>
		<NcButton variant="tertiary"
			class="subtask-visibility-toggle"
			data-subtask-visibility="completed"
			:title="completedLabel"
			:aria-label="completedLabel"
			:pressed="!showCompletedSubtasks"
			@click="toggleShowCompletedSubtasks">
			<template #icon>
				<CheckboxMarkedCircleOutline v-if="showCompletedSubtasks" :size="20" />
				<CheckboxMarkedCircleMinusOutline v-else :size="20" />
			</template>
		</NcButton>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'

import CheckboxBlankCircleOutline from 'vue-material-design-icons/CheckboxBlankCircleOutline.vue'
import CheckboxMarkedCircleOutline from 'vue-material-design-icons/CheckboxMarkedCircleOutline.vue'
import CheckboxMarkedCircleMinusOutline from 'vue-material-design-icons/CheckboxMarkedCircleMinusOutline.vue'
import CircleOffOutline from 'vue-material-design-icons/CircleOffOutline.vue'

import { mapGetters, mapMutations } from 'vuex'

export default {
	name: 'SubtaskVisibilityToggles',
	components: {
		NcButton,
		CheckboxBlankCircleOutline,
		CheckboxMarkedCircleOutline,
		CheckboxMarkedCircleMinusOutline,
		CircleOffOutline,
	},
	computed: {
		...mapGetters({
			showCompletedSubtasks: 'showCompletedSubtasks',
			showUncompletedSubtasks: 'showUncompletedSubtasks',
		}),

		completedLabel() {
			return this.showCompletedSubtasks
				? t('tasks', 'Hide closed subtasks')
				: t('tasks', 'Show closed subtasks')
		},

		uncompletedLabel() {
			return this.showUncompletedSubtasks
				? t('tasks', 'Hide uncompleted subtasks')
				: t('tasks', 'Show uncompleted subtasks')
		},
	},
	methods: {
		...mapMutations([
			'toggleShowCompletedSubtasks',
			'toggleShowUncompletedSubtasks',
		]),
	},
}
</script>

<style lang="scss" scoped>
.subtask-visibility-toggles {
	display: flex;
	flex-wrap: nowrap;
	flex: 0 0 auto;
	align-items: center;
}
</style>
