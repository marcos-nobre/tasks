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
		:name="t('tasks', 'Set due date')"
		size="small"
		@closing="$emit('close')">
		<div class="task-bulk-due-date">
			<div class="task-bulk-due-date__fields">
				<NcDateTimePicker :model-value="date"
					:clearable="false"
					:append-to-body="true"
					:show-week-number="true"
					type="date"
					:placeholder="t('tasks', 'Set date')"
					@update:model-value="setDate" />
				<NcDateTimePicker v-if="!allDay"
					:model-value="time"
					:clearable="false"
					:append-to-body="true"
					:minute-step="30"
					type="time"
					:placeholder="t('tasks', 'Set time')"
					@update:model-value="setTime" />
			</div>
			<NcCheckboxRadioSwitch :model-value="allDay"
				@update:model-value="setAllDay">
				{{ t('tasks', 'All day') }}
			</NcCheckboxRadioSwitch>
		</div>
		<template #actions>
			<NcButton variant="tertiary" @click="$emit('close')">
				{{ t('tasks', 'Cancel') }}
			</NcButton>
			<NcButton variant="tertiary" @click="$emit('remove')">
				{{ t('tasks', 'Remove due date') }}
			</NcButton>
			<NcButton variant="primary"
				:disabled="!date"
				@click="apply">
				{{ t('tasks', 'Apply') }}
			</NcButton>
		</template>
	</NcDialog>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcDateTimePicker from '@nextcloud/vue/components/NcDateTimePicker'
import NcDialog from '@nextcloud/vue/components/NcDialog'

export default {
	name: 'TaskBulkDueDateDialog',
	components: {
		NcButton,
		NcCheckboxRadioSwitch,
		NcDateTimePicker,
		NcDialog,
	},
	props: {
		/**
		 * Whether the all-day switch starts enabled
		 */
		defaultAllDay: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['apply', 'close', 'remove'],
	data() {
		return {
			date: null,
			time: new Date(),
			allDay: this.defaultAllDay,
		}
	},
	methods: {
		t,

		/**
		 * Stores the selected date.
		 *
		 * @param {Date} date The selected date
		 */
		setDate(date) {
			this.date = date
		},

		/**
		 * Stores the selected time.
		 *
		 * @param {Date} time The selected time
		 */
		setTime(time) {
			this.time = time
		},

		/**
		 * Updates the all-day flag.
		 *
		 * @param {boolean} value The new all-day flag
		 */
		setAllDay(value) {
			this.allDay = value === true
		},

		/**
		 * Emits the due date payload for all selected tasks.
		 */
		apply() {
			if (!(this.date instanceof Date)) {
				return
			}
			const due = new Date(this.date.getTime())
			if (this.allDay) {
				due.setHours(0, 0, 0, 0)
			} else if (this.time) {
				due.setHours(this.time.getHours(), this.time.getMinutes(), 0, 0)
			}
			this.$emit('apply', { date: due, allDay: this.allDay })
		},
	},
}
</script>

<style lang="scss" scoped>
.task-bulk-due-date {
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 4px 0;

	&__fields {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
}
</style>
