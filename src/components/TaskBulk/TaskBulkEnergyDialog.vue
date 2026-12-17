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
	<NcDialog :open="true"
		:name="t('tasks', 'Set effort level')"
		size="small"
		@closing="$emit('close')">
		<div class="task-bulk-energy">
			<div class="task-bulk-energy__field">
				<span class="task-bulk-energy__label">{{ t('tasks', 'Duration') }}</span>
				<NcSelect :model-value="durationOption"
					:options="durationOptions"
					label="label"
					:clearable="false"
					:append-to-body="true"
					:aria-label="t('tasks', 'Duration')"
					@option:selected="option => duration = option.value" />
			</div>
			<div class="task-bulk-energy__field">
				<span class="task-bulk-energy__label">{{ t('tasks', 'Complexity') }}</span>
				<NcSelect :model-value="complexityOption"
					:options="complexityOptions"
					label="label"
					:clearable="false"
					:append-to-body="true"
					:aria-label="t('tasks', 'Complexity')"
					@option:selected="option => complexity = option.value" />
			</div>
		</div>
		<template #actions>
			<NcButton variant="tertiary" @click="$emit('close')">
				{{ t('tasks', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary"
				:disabled="!canApply"
				@click="apply">
				{{ t('tasks', 'Apply') }}
			</NcButton>
		</template>
	</NcDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcDialog from '@nextcloud/vue/components/NcDialog'
import NcSelect from '@nextcloud/vue/components/NcSelect'

export default {
	name: 'TaskBulkEnergyDialog',
	components: {
		NcButton,
		NcDialog,
		NcSelect,
	},
	emits: ['apply', 'close'],
	data() {
		return {
			// null means "keep the current rating" of each task
			duration: null,
			complexity: null,
		}
	},
	computed: {
		durationOptions() {
			return this.buildOptions()
		},
		complexityOptions() {
			return this.buildOptions()
		},
		durationOption() {
			return this.durationOptions.find(option => option.value === this.duration)
		},
		complexityOption() {
			return this.complexityOptions.find(option => option.value === this.complexity)
		},
		canApply() {
			return this.duration !== null || this.complexity !== null
		},
	},
	methods: {
		t,

		/**
		 * Builds the rating options of one dimension.
		 *
		 * @return {Array<object>} The rating options
		 */
		buildOptions() {
			return [
				{ value: null, label: t('tasks', 'Keep current') },
				{ value: 0, label: t('tasks', 'No rating') },
				...[1, 2, 3, 4, 5].map(value => ({ value, label: `${value}/5` })),
			]
		},

		/**
		 * Emits the changed ratings.
		 */
		apply() {
			if (!this.canApply) {
				return
			}
			const payload = {}
			if (this.duration !== null) {
				payload.time = this.duration
			}
			if (this.complexity !== null) {
				payload.complexity = this.complexity
			}
			this.$emit('apply', payload)
		},
	},
}
</script>

<style lang="scss" scoped>
.task-bulk-energy {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 4px 0;

	&__field {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	&__label {
		font-weight: bold;
		color: var(--color-text-lighter);
	}
}
</style>
