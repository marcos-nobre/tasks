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
		:name="t('tasks', 'Move to list')"
		size="small"
		@closing="$emit('close')">
		<div class="task-bulk-move">
			<NcSelect v-if="calendars.length > 0"
				label="displayName"
				:options="calendars"
				:model-value="selectedCalendar"
				:clearable="false"
				:append-to-body="true"
				:placeholder="t('tasks', 'Select a list')"
				@option:selected="setCalendar">
				<template #selected-option="option">
					<CalendarPickerOption :color="option.color"
						:display-name="option.displayName"
						:owner="option.owner"
						:is-shared-with-me="option.isSharedWithMe" />
				</template>
				<template #option="option">
					<CalendarPickerOption :color="option.color"
						:display-name="option.displayName"
						:owner="option.owner"
						:is-shared-with-me="option.isSharedWithMe" />
				</template>
			</NcSelect>
			<p v-else class="task-bulk-move__empty">
				{{ t('tasks', 'No writable list available') }}
			</p>
		</div>
		<template #actions>
			<NcButton variant="tertiary" @click="$emit('close')">
				{{ t('tasks', 'Cancel') }}
			</NcButton>
			<NcButton variant="primary"
				:disabled="!selectedCalendar"
				@click="apply">
				{{ t('tasks', 'Move') }}
			</NcButton>
		</template>
	</NcDialog>
</template>

<script>
import CalendarPickerOption from '../AppSidebar/CalendarPickerOption.vue'

import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcDialog from '@nextcloud/vue/components/NcDialog'
import NcSelect from '@nextcloud/vue/components/NcSelect'

export default {
	name: 'TaskBulkMoveDialog',
	components: {
		CalendarPickerOption,
		NcButton,
		NcDialog,
		NcSelect,
	},
	props: {
		/**
		 * The calendars the tasks can be moved to
		 */
		calendars: {
			type: Array,
			default: () => [],
		},
	},
	emits: ['apply', 'close'],
	data() {
		return {
			selectedCalendar: null,
		}
	},
	methods: {
		t,

		/**
		 * Stores the selected target calendar.
		 *
		 * @param {object} calendar The selected calendar
		 */
		setCalendar(calendar) {
			this.selectedCalendar = calendar
		},

		/**
		 * Emits the selected target calendar.
		 */
		apply() {
			if (!this.selectedCalendar) {
				return
			}
			this.$emit('apply', this.selectedCalendar)
		},
	},
}
</script>

<style lang="scss" scoped>
.task-bulk-move {
	padding: 4px 0;

	&__empty {
		margin: 0;
		color: var(--color-text-maxcontrast);
	}
}
</style>
