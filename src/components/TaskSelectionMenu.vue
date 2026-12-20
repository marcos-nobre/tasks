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
	<div class="task-selection-menu"
		role="toolbar"
		aria-orientation="horizontal"
		:aria-label="t('tasks', 'Bulk actions for the selected tasks')"
		data-tasks-selection-menu>
		<span class="task-selection-menu__count">
			{{ selectionLabel }}
		</span>

		<div class="task-selection-menu__actions">
			<NcButton variant="tertiary"
				:disabled="!hasTargets || isRunning"
				:aria-label="completeLabel"
				:title="completeLabel"
				@click="toggleComplete">
				<template #icon>
					<Undo v-if="allCompleted" :size="20" />
					<Check v-else :size="20" />
				</template>
				<span class="task-selection-menu__label">{{ completeLabel }}</span>
			</NcButton>

			<NcButton variant="tertiary"
				:disabled="!hasTargets || isRunning"
				:aria-label="t('tasks', 'Set due date')"
				:title="t('tasks', 'Set due date')"
				@click="openDialog('due')">
				<template #icon>
					<CalendarEnd :size="20" />
				</template>
				<span class="task-selection-menu__label">{{ t('tasks', 'Set due date') }}</span>
			</NcButton>

			<NcButton variant="tertiary"
				:disabled="!hasTargets || isRunning"
				:aria-label="t('tasks', 'Tags')"
				:title="t('tasks', 'Tags')"
				@click="openDialog('tags')">
				<template #icon>
					<TagMultipleOutline :size="20" />
				</template>
				<span class="task-selection-menu__label">{{ t('tasks', 'Tags') }}</span>
			</NcButton>

			<NcButton variant="tertiary"
				:disabled="!hasTargets || isRunning"
				:aria-label="t('tasks', 'Move to list')"
				:title="t('tasks', 'Move to list')"
				@click="openDialog('move')">
				<template #icon>
					<CalendarMultiple :size="20" />
				</template>
				<span class="task-selection-menu__label">{{ t('tasks', 'Move to list') }}</span>
			</NcButton>

			<NcButton variant="tertiary"
				:disabled="!hasTargets || isRunning"
				:aria-label="t('tasks', 'Delete tasks')"
				:title="t('tasks', 'Delete tasks')"
				@click="scheduleDeletion">
				<template #icon>
					<TrashCanOutline :size="20" />
				</template>
				<span class="task-selection-menu__label">{{ t('tasks', 'Delete tasks') }}</span>
			</NcButton>

			<NcActions :disabled="!hasTargets || isRunning"
				:menu-name="t('tasks', 'More actions')"
				placement="top">
				<NcActionButton :close-after-click="true" @click="toggleImportant">
					<template #icon>
						<StarOutline :size="20" />
					</template>
					{{ importantLabel }}
				</NcActionButton>
				<NcActionButton :close-after-click="true" @click="togglePinnedTasks">
					<template #icon>
						<PinOff v-if="allPinned" :size="20" />
						<PinOutline v-else :size="20" />
					</template>
					{{ pinnedLabel }}
				</NcActionButton>
				<NcActionButton :close-after-click="true" @click="removeDueDate">
					<template #icon>
						<CalendarRemove :size="20" />
					</template>
					{{ t('tasks', 'Remove due date') }}
				</NcActionButton>
				<NcActionButton v-if="energyEnabled"
					:close-after-click="true"
					@click="openDialog('energy')">
					<template #icon>
						<LightningBoltOutline :size="20" />
					</template>
					{{ t('tasks', 'Set effort level') }}
				</NcActionButton>
				<NcActionButton :close-after-click="true" @click="duplicateTasks">
					<template #icon>
						<ContentDuplicate :size="20" />
					</template>
					{{ t('tasks', 'Duplicate tasks') }}
				</NcActionButton>
			</NcActions>

			<NcButton variant="tertiary"
				:aria-label="t('tasks', 'Clear selection')"
				:title="t('tasks', 'Clear selection')"
				@click="$emit('clearSelection')">
				<template #icon>
					<Close :size="20" />
				</template>
			</NcButton>
		</div>

		<TaskBulkDueDateDialog v-if="activeDialog === 'due'"
			:default-all-day="defaultAllDay"
			@close="closeDialog"
			@apply="applyDueDateAndClose"
			@remove="removeDueDateAndClose" />

		<TaskBulkTagDialog v-if="activeDialog === 'tags'"
			:options="tagOptions"
			@close="closeDialog"
			@apply="applyTagsAndClose" />

		<TaskBulkMoveDialog v-if="activeDialog === 'move'"
			:calendars="moveTargets"
			@close="closeDialog"
			@apply="applyMoveAndClose" />

		<TaskBulkEnergyDialog v-if="activeDialog === 'energy' && energyEnabled"
			@close="closeDialog"
			@apply="applyEnergyAndClose" />
	</div>
</template>

<script>
import TaskBulkDueDateDialog from './TaskBulk/TaskBulkDueDateDialog.vue'
import TaskBulkEnergyDialog from './TaskBulk/TaskBulkEnergyDialog.vue'
import TaskBulkMoveDialog from './TaskBulk/TaskBulkMoveDialog.vue'
import TaskBulkTagDialog from './TaskBulk/TaskBulkTagDialog.vue'
import {
	areAllCompleted,
	areAllImportant,
	areAllPinned,
	getBulkMoveTargets,
	getBulkTagOptions,
	getSelectedRootTasks,
	isTaskBulkEditable,
	isTaskImportant,
	mergeTags,
	removeTags,
} from '../utils/taskBulkActions.js'

import { translate as t, translatePlural as n } from '@nextcloud/l10n'
import moment from '@nextcloud/moment'
import NcActionButton from '@nextcloud/vue/components/NcActionButton'
import NcActions from '@nextcloud/vue/components/NcActions'
import NcButton from '@nextcloud/vue/components/NcButton'

import CalendarEnd from 'vue-material-design-icons/CalendarEnd.vue'
import CalendarMultiple from 'vue-material-design-icons/CalendarMultiple.vue'
import CalendarRemove from 'vue-material-design-icons/CalendarRemove.vue'
import Check from 'vue-material-design-icons/Check.vue'
import Close from 'vue-material-design-icons/Close.vue'
import ContentDuplicate from 'vue-material-design-icons/ContentDuplicate.vue'
import LightningBoltOutline from 'vue-material-design-icons/LightningBoltOutline.vue'
import PinOff from 'vue-material-design-icons/PinOff.vue'
import PinOutline from 'vue-material-design-icons/PinOutline.vue'
import StarOutline from 'vue-material-design-icons/StarOutline.vue'
import TagMultipleOutline from 'vue-material-design-icons/TagMultipleOutline.vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'
import Undo from 'vue-material-design-icons/Undo.vue'

import { mapActions, mapGetters } from 'vuex'

export default {
	name: 'TaskSelectionMenu',
	components: {
		CalendarEnd,
		CalendarMultiple,
		CalendarRemove,
		Check,
		Close,
		ContentDuplicate,
		LightningBoltOutline,
		NcActionButton,
		NcActions,
		NcButton,
		PinOff,
		PinOutline,
		StarOutline,
		TagMultipleOutline,
		TaskBulkDueDateDialog,
		TaskBulkEnergyDialog,
		TaskBulkMoveDialog,
		TaskBulkTagDialog,
		TrashCanOutline,
		Undo,
	},
	inject: {
		taskDragSelection: {
			from: 'taskDragSelection',
			default: null,
		},
	},
	props: {
		/**
		 * The selected tasks
		 */
		tasks: {
			type: Array,
			required: true,
		},
	},
	emits: ['clearSelection'],
	data() {
		return {
			activeDialog: null,
			isRunning: false,
		}
	},
	computed: {
		...mapGetters({
			getTaskByUid: 'getTaskByUid',
			allTags: 'tags',
			writableCalendars: 'getSortedWritableCalendars',
			energyEnabled: 'energyEnabled',
			allDaySetting: 'allDay',
		}),

		/**
		 * The selected tasks which may be edited
		 *
		 * @return {Array<object>} The editable tasks
		 */
		editableTasks() {
			return this.tasks.filter(isTaskBulkEditable)
		},

		/**
		 * The editable tasks without the descendants of selected tasks
		 *
		 * @return {Array<object>} The editable root tasks
		 */
		rootTasks() {
			return getSelectedRootTasks(this.editableTasks, this.getTaskByUid)
		},

		hasTargets() {
			return this.editableTasks.length > 0
		},

		defaultAllDay() {
			return !!this.allDaySetting
		},

		allCompleted() {
			return areAllCompleted(this.editableTasks)
		},

		allImportant() {
			return areAllImportant(this.editableTasks)
		},

		allPinned() {
			return areAllPinned(this.editableTasks)
		},

		selectionLabel() {
			return n('tasks', '{count} task selected', '{count} tasks selected', this.tasks.length, { count: this.tasks.length })
		},

		completeLabel() {
			return this.allCompleted ? t('tasks', 'Reopen tasks') : t('tasks', 'Complete tasks')
		},

		importantLabel() {
			return this.allImportant ? t('tasks', 'Remove importance') : t('tasks', 'Mark as important')
		},

		pinnedLabel() {
			return this.allPinned ? t('tasks', 'Unpin tasks') : t('tasks', 'Pin tasks')
		},

		tagOptions() {
			return getBulkTagOptions(this.allTags)
		},

		moveTargets() {
			return getBulkMoveTargets(this.writableCalendars, this.rootTasks)
		},
	},
	methods: {
		t,
		n,

		...mapActions([
			'duplicateTask',
			'moveTask',
			'scheduleTaskDeletion',
			'setDue',
			'setEnergy',
			'setPercentComplete',
			'setPriority',
			'setTags',
			'togglePinned',
		]),

		/**
		 * Opens one of the bulk action dialogs.
		 *
		 * @param {string} dialog The dialog to open
		 */
		openDialog(dialog) {
			this.activeDialog = dialog
		},

		/**
		 * Closes the currently open dialog.
		 */
		closeDialog() {
			this.activeDialog = null
		},

		/**
		 * Clears the selection in the owning list.
		 *
		 * The injected list is preferred over the emitted event, because the
		 * menu can be unmounted while a bulk action is still running, and
		 * events of unmounted components are ignored.
		 */
		clearSelection() {
			if (this.taskDragSelection?.clearSelection) {
				this.taskDragSelection.clearSelection()
				return
			}
			this.$emit('clearSelection')
		},

		/**
		 * Runs an action sequentially for all given tasks.
		 *
		 * The tasks are captured before the first await, because the selection
		 * may shrink while the tasks are updated. The selection is cleared once
		 * the action finished.
		 *
		 * @param {Array<object>} tasks The tasks to process
		 * @param {Function} action The action to run for each task
		 * @return {Promise}
		 */
		async runBulk(tasks, action) {
			if (this.isRunning) {
				return
			}
			this.isRunning = true
			const targets = [...tasks]
			try {
				for (const task of targets) {
					await action(task)
				}
			} finally {
				this.isRunning = false
				this.clearSelection()
			}
		},

		/**
		 * Completes the open selected tasks or reopens the completed ones.
		 *
		 * @return {Promise}
		 */
		async toggleComplete() {
			const reopen = this.allCompleted
			const targets = this.editableTasks.filter(task => {
				return reopen ? task.completed : !task.completed
			})
			let notified = false
			await this.runBulk(targets, task => {
				// Play the completion sound once for the whole bulk action.
				const notify = !reopen && !notified
				notified = true
				// Reopening a task also reopens its subtasks.
				return this.setPercentComplete(reopen ? { task, complete: 0, reopenSubtasks: true } : { task, complete: 100, notify })
			})
		},

		/**
		 * Marks the selected tasks as important or removes the importance.
		 *
		 * @return {Promise}
		 */
		async toggleImportant() {
			const remove = this.allImportant
			const targets = this.editableTasks.filter(task => {
				return remove ? isTaskImportant(task) : !isTaskImportant(task)
			})
			await this.runBulk(targets, task => {
				return this.setPriority({ task, priority: remove ? 0 : 1 })
			})
		},

		/**
		 * Pins or unpins the selected tasks.
		 *
		 * @return {Promise}
		 */
		async togglePinnedTasks() {
			const unpin = this.allPinned
			const targets = this.editableTasks.filter(task => {
				return unpin ? task.pinned : !task.pinned
			})
			await this.runBulk(targets, task => this.togglePinned(task))
		},

		/**
		 * Removes the due date of the selected tasks.
		 *
		 * @return {Promise}
		 */
		async removeDueDate() {
			await this.runBulk(this.editableTasks, task => {
				return this.setDue({ task, due: null, allDay: task.allDay })
			})
		},

		/**
		 * Duplicates the selected root tasks.
		 *
		 * @return {Promise}
		 */
		async duplicateTasks() {
			await this.runBulk(this.rootTasks, task => this.duplicateTask({ task }))
		},

		/**
		 * Schedules the selected root tasks for deletion.
		 *
		 * The rows show the usual deletion countdown and can be restored
		 * individually before the tasks are deleted from the server.
		 *
		 * @return {Promise}
		 */
		async scheduleDeletion() {
			await this.runBulk(this.rootTasks, task => this.scheduleTaskDeletion(task))
		},

		/**
		 * Sets the due date of all editable selected tasks.
		 *
		 * @param {object} payload Destructuring object
		 * @param {Date} payload.date The new due date
		 * @param {boolean} payload.allDay Whether the date is all-day
		 * @return {Promise}
		 */
		async applyDueDate({ date, allDay }) {
			const due = moment(date)
			await this.runBulk(this.editableTasks, task => {
				return this.setDue({ task, due: due.clone(), allDay })
			})
		},

		/**
		 * Adds or removes tags on all editable selected tasks.
		 *
		 * @param {object} payload Destructuring object
		 * @param {Array<string>} payload.tags The tags to add or remove
		 * @param {string} payload.mode Either 'add' or 'remove'
		 * @return {Promise}
		 */
		async applyTags({ tags, mode }) {
			const selected = getBulkTagOptions(tags)
			if (selected.length === 0) {
				return
			}
			await this.runBulk(this.editableTasks, task => {
				const newTags = mode === 'remove'
					? removeTags(task.tags, selected)
					: mergeTags(task.tags, selected)
				const unchanged = newTags.length === task.tags.length
					&& newTags.every((tag, index) => tag === task.tags[index])
				if (unchanged) {
					return
				}
				return this.setTags({ task, tags: newTags })
			})
		},

		/**
		 * Moves the selected root tasks to the target calendar.
		 *
		 * Tasks which are already part of the target calendar are skipped,
		 * because moveTask would detach subtasks from their parent.
		 *
		 * @param {object} calendar The target calendar
		 * @return {Promise}
		 */
		async applyMove(calendar) {
			if (!calendar) {
				return
			}
			const targets = this.rootTasks.filter(task => task.calendar?.id !== calendar.id)
			await this.runBulk(targets, task => this.moveTask({ task, calendar }))
		},

		/**
		 * Sets the effort ratings of all editable selected tasks.
		 *
		 * @param {object} payload Destructuring object
		 * @param {number} [payload.time] The duration rating
		 * @param {number} [payload.complexity] The complexity rating
		 * @return {Promise}
		 */
		async applyEnergy({ time, complexity }) {
			if (time === undefined && complexity === undefined) {
				return
			}
			await this.runBulk(this.editableTasks, task => {
				return this.setEnergy({ task, time, complexity })
			})
		},

		/**
		 * Applies the due date dialog payload and closes the dialog.
		 *
		 * @param {object} payload The due date payload
		 * @return {Promise}
		 */
		async applyDueDateAndClose(payload) {
			this.activeDialog = null
			await this.applyDueDate(payload)
		},

		/**
		 * Removes the due date and closes the dialog.
		 *
		 * @return {Promise}
		 */
		async removeDueDateAndClose() {
			this.activeDialog = null
			await this.removeDueDate()
		},

		/**
		 * Applies the tag dialog payload and closes the dialog.
		 *
		 * @param {object} payload The tag payload
		 * @return {Promise}
		 */
		async applyTagsAndClose(payload) {
			this.activeDialog = null
			await this.applyTags(payload)
		},

		/**
		 * Applies the move dialog payload and closes the dialog.
		 *
		 * @param {object} calendar The target calendar
		 * @return {Promise}
		 */
		async applyMoveAndClose(calendar) {
			this.activeDialog = null
			await this.applyMove(calendar)
		},

		/**
		 * Applies the energy dialog payload and closes the dialog.
		 *
		 * @param {object} payload The energy payload
		 * @return {Promise}
		 */
		async applyEnergyAndClose(payload) {
			this.activeDialog = null
			await this.applyEnergy(payload)
		},
	},
}
</script>

<style lang="scss" scoped>
$breakpoint-mobile: 1024px;

.task-selection-menu {
	position: fixed;
	inset-inline-start: 50%;
	bottom: max(16px, env(safe-area-inset-bottom));
	transform: translateX(-50%);
	z-index: 1000;
	display: flex;
	align-items: center;
	gap: 4px;
	max-width: calc(100vw - 32px);
	padding: 6px 8px;
	background-color: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-element, 8px);
	box-shadow: 0 2px 12px var(--color-box-shadow);
	color: var(--color-main-text);

	&__count {
		padding: 0 8px;
		font-weight: bold;
		white-space: nowrap;
	}

	&__actions {
		display: flex;
		align-items: center;
		gap: 2px;
	}

	@media only screen and (max-width: $breakpoint-mobile) {
		&__label {
			display: none;
		}

		&__count {
			padding: 0 4px;
			font-size: 0.9em;
		}
	}
}
</style>
