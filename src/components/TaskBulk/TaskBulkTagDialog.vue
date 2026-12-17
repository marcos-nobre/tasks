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
		:name="t('tasks', 'Tags')"
		size="small"
		@closing="$emit('close')">
		<div class="task-bulk-tags">
			<div class="task-bulk-tags__mode">
				<NcCheckboxRadioSwitch type="radio"
					name="task-bulk-tag-mode"
					value="add"
					:model-value="mode"
					@update:model-value="setMode">
					{{ t('tasks', 'Add tags') }}
				</NcCheckboxRadioSwitch>
				<NcCheckboxRadioSwitch type="radio"
					name="task-bulk-tag-mode"
					value="remove"
					:model-value="mode"
					@update:model-value="setMode">
					{{ t('tasks', 'Remove tags') }}
				</NcCheckboxRadioSwitch>
			</div>
			<NcSelect :model-value="selectedTags"
				:options="availableOptions"
				:multiple="true"
				:close-on-select="false"
				:clearable="false"
				:append-to-body="true"
				taggable
				:placeholder="t('tasks', 'Select tags')"
				:tag-placeholder="t('tasks', 'Add this as a new tag')"
				:aria-label="t('tasks', 'Select tags')"
				@update:model-value="setSelectedTags"
				@option:created="rememberTag">
				<template #no-options>
					{{ t('tasks', 'No tag available. Create one!') }}
				</template>
			</NcSelect>
		</div>
		<template #actions>
			<NcButton variant="tertiary" @click="$emit('close')">
				{{ t('tasks', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary"
				:disabled="selectedTags.length === 0"
				@click="apply">
				{{ t('tasks', 'Apply') }}
			</NcButton>
		</template>
	</NcDialog>
</template>

<script>
import { getBulkTagOptions } from '../../utils/taskBulkActions.js'

import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcDialog from '@nextcloud/vue/components/NcDialog'
import NcSelect from '@nextcloud/vue/components/NcSelect'

export default {
	name: 'TaskBulkTagDialog',
	components: {
		NcButton,
		NcCheckboxRadioSwitch,
		NcDialog,
		NcSelect,
	},
	props: {
		/**
		 * All tags known to the app
		 */
		options: {
			type: Array,
			default: () => [],
		},
	},
	emits: ['apply', 'close'],
	data() {
		return {
			mode: 'add',
			selectedTags: [],
			extraOptions: [],
		}
	},
	computed: {
		availableOptions() {
			return getBulkTagOptions([...this.options, ...this.extraOptions])
		},
	},
	methods: {
		t,

		/**
		 * Updates the tag operation mode.
		 *
		 * @param {string} value The selected mode
		 */
		setMode(value) {
			if (value === 'add' || value === 'remove') {
				this.mode = value
			}
		},

		/**
		 * Updates the selected tags.
		 *
		 * @param {Array<string>} tags The selected tags
		 */
		setSelectedTags(tags) {
			this.selectedTags = Array.isArray(tags) ? tags : []
		},

		/**
		 * Remembers a newly created tag so it can be picked again later on.
		 *
		 * The selection itself is updated by the select through update:model-value.
		 *
		 * @param {string} tag The new tag
		 */
		rememberTag(tag) {
			const value = typeof tag === 'string' ? tag.trim() : ''
			if (!value || this.extraOptions.includes(value)) {
				return
			}
			this.extraOptions.push(value)
		},

		/**
		 * Emits the selected tags and mode.
		 */
		apply() {
			const tags = getBulkTagOptions(this.selectedTags)
			if (tags.length === 0) {
				return
			}
			this.$emit('apply', { tags, mode: this.mode })
		},
	},
}
</script>

<style lang="scss" scoped>
.task-bulk-tags {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 4px 0;

	&__mode {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
}
</style>
