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
	<ul v-if="hasOptions"
		ref="menu"
		v-click-outside="onClickOutside"
		:style="menuStyle"
		class="task-context-menu"
		tabindex="-1"
		data-tasks-context-menu
		@contextmenu.prevent>
		<template v-if="isBulk">
			<NcActionButton @click="togglePinBulk">
				<template #icon>
					<PinOff v-if="allPinned" :size="20" />
					<Pin v-else :size="20" />
				</template>
				{{ allPinned ? t('tasks', 'Unpin tasks') : t('tasks', 'Pin tasks') }}
			</NcActionButton>
			<NcActionButton @click="duplicateBulk">
				<template #icon>
					<ContentDuplicate :size="20" />
				</template>
				{{ t('tasks', 'Duplicate tasks') }}
			</NcActionButton>
			<NcActionButton v-if="moveTargets.length > 0" @click="openMoveDialog">
				<template #icon>
					<CalendarMultiple :size="20" />
				</template>
				{{ t('tasks', 'Move to list') }}
			</NcActionButton>
			<NcActionSeparator />
			<NcActionButton @click="removeBulk">
				<template #icon>
					<TrashCanOutline :size="20" />
				</template>
				{{ t('tasks', 'Delete tasks') }}
			</NcActionButton>
		</template>
		<template v-else>
			<NcActionButton @click="addSubtask">
				<template #icon>
					<Plus :size="20" />
				</template>
				{{ t('tasks', 'Add subtask') }}
			</NcActionButton>
			<NcActionButton @click="togglePin">
				<template #icon>
					<PinOff v-if="task.pinned" :size="20" />
					<Pin v-else :size="20" />
				</template>
				{{ task.pinned ? t('tasks', 'Unpin') : t('tasks', 'Pin') }}
			</NcActionButton>
			<NcActionButton @click="duplicate">
				<template #icon>
					<ContentDuplicate :size="20" />
				</template>
				{{ t('tasks', 'Duplicate task') }}
			</NcActionButton>
			<NcActionSeparator />
			<NcActionButton @click="remove">
				<template #icon>
					<TrashCanOutline :size="20" />
				</template>
				{{ t('tasks', 'Delete task') }}
			</NcActionButton>
		</template>
		<Teleport to="body">
			<TaskBulkMoveDialog v-if="activeDialog === 'move'"
				:calendars="moveTargets"
				@close="close"
				@apply="applyMoveAndClose" />
		</Teleport>
	</ul>
</template>

<script>
import TaskBulkMoveDialog from './TaskBulk/TaskBulkMoveDialog.vue'
import {
	areAllPinned,
	getBulkMoveTargets,
	getSelectedRootTasks,
	isTaskBulkEditable,
} from '../utils/taskBulkActions.js'
import { clampContextMenuPosition } from '../utils/taskContextMenu.js'

import { translate as t } from '@nextcloud/l10n'
import NcActionButton from '@nextcloud/vue/components/NcActionButton'
import NcActionSeparator from '@nextcloud/vue/components/NcActionSeparator'

import CalendarMultiple from 'vue-material-design-icons/CalendarMultiple.vue'
import ContentDuplicate from 'vue-material-design-icons/ContentDuplicate.vue'
import Pin from 'vue-material-design-icons/Pin.vue'
import PinOff from 'vue-material-design-icons/PinOff.vue'
import Plus from 'vue-material-design-icons/Plus.vue'
import TrashCanOutline from 'vue-material-design-icons/TrashCanOutline.vue'

import { vOnClickOutside as ClickOutside } from '@vueuse/components'
import { mapActions, mapGetters } from 'vuex'

export default {
	name: 'TaskContextMenu',
	directives: {
		ClickOutside,
	},
	components: {
		CalendarMultiple,
		ContentDuplicate,
		NcActionButton,
		NcActionSeparator,
		Pin,
		PinOff,
		Plus,
		TaskBulkMoveDialog,
		TrashCanOutline,
	},
	inject: {
		taskDragSelection: {
			from: 'taskDragSelection',
			default: null,
		},
	},
	props: {
		/**
		 * The task the menu belongs to
		 */
		task: {
			type: Object,
			required: true,
		},
		/**
		 * The selected tasks when the menu targets a multi selection
		 */
		tasks: {
			type: Array,
			default: null,
		},
		/**
		 * The horizontal position of the context menu
		 */
		x: {
			type: Number,
			default: 0,
		},
		/**
		 * The vertical position of the context menu
		 */
		y: {
			type: Number,
			default: 0,
		},
	},
	emits: ['addSubtask', 'clearSelection', 'close'],
	data() {
		return {
			activeDialog: null,
			position: {
				left: this.x,
				top: this.y,
			},
		}
	},
	computed: {
		...mapGetters({
			getTaskByUid: 'getTaskByUid',
			writableCalendars: 'getSortedWritableCalendars',
		}),

		/**
		 * Whether the menu acts on a multi selection
		 *
		 * @return {boolean} If the menu shows the bulk options
		 */
		isBulk() {
			return Array.isArray(this.tasks) && this.tasks.length > 1
		},

		/**
		 * Whether the task may be edited, so the menu has options to show
		 *
		 * @return {boolean} If the task is editable
		 */
		editable() {
			return isTaskBulkEditable(this.task)
		},

		/**
		 * The selected tasks which may be edited
		 *
		 * @return {Array<object>} The editable tasks
		 */
		bulkEditableTasks() {
			return this.isBulk ? this.tasks.filter(isTaskBulkEditable) : []
		},

		/**
		 * The editable selected tasks without the descendants of selected tasks
		 *
		 * @return {Array<object>} The editable root tasks
		 */
		bulkRootTasks() {
			return getSelectedRootTasks(this.bulkEditableTasks, this.getTaskByUid)
		},

		/**
		 * Whether the menu has any option to show
		 *
		 * @return {boolean} If the menu should be shown
		 */
		hasOptions() {
			return this.isBulk ? this.bulkEditableTasks.length > 0 : this.editable
		},

		/**
		 * Whether all editable selected tasks are pinned
		 *
		 * @return {boolean} If all tasks are pinned
		 */
		allPinned() {
			return areAllPinned(this.bulkEditableTasks)
		},

		/**
		 * The lists the selected tasks can be moved to
		 *
		 * @return {Array<object>} The target lists
		 */
		moveTargets() {
			return getBulkMoveTargets(this.writableCalendars, this.bulkRootTasks)
		},

		menuStyle() {
			return {
				left: `${this.position.left}px`,
				top: `${this.position.top}px`,
			}
		},
	},
	watch: {
		x() {
			this.updatePosition()
		},
		y() {
			this.updatePosition()
		},
	},
	async mounted() {
		// The position is clamped once the menu size is known. Click outside is
		// handled by v-click-outside, which does not cover the context menu key
		// or right clicks in another place, so we handle them here as well.
		document.addEventListener('keydown', this.onDocumentKeydown, true)
		document.addEventListener('contextmenu', this.onDocumentContextMenu, true)
		await this.updatePosition()
		// Move the focus to the first option so the menu is reachable by keyboard.
		this.$refs.menu?.querySelector?.('button')?.focus?.()
	},
	beforeUnmount() {
		document.removeEventListener('keydown', this.onDocumentKeydown, true)
		document.removeEventListener('contextmenu', this.onDocumentContextMenu, true)
	},
	methods: {
		t,

		...mapActions([
			'duplicateTask',
			'moveTask',
			'scheduleTaskDeletion',
			'togglePinned',
		]),

		/**
		 * Clamps the menu position to the viewport.
		 *
		 * @return {Promise}
		 */
		async updatePosition() {
			await this.$nextTick()
			const rect = this.$refs.menu?.getBoundingClientRect?.() ?? { width: 0, height: 0 }
			this.position = clampContextMenuPosition({
				x: this.x,
				y: this.y,
				width: rect.width || 0,
				height: rect.height || 0,
				viewportWidth: window.innerWidth,
				viewportHeight: window.innerHeight,
			})
		},

		/**
		 * Closes the menu on click outside, unless a dialog is open.
		 */
		onClickOutside() {
			if (this.activeDialog !== null) {
				return
			}
			this.close()
		},

		/**
		 * Closes the menu on Escape, keeping the key from closing the selection.
		 *
		 * @param {object} event The keydown event
		 */
		onDocumentKeydown(event) {
			if (this.activeDialog !== null || event.key !== 'Escape') {
				return
			}
			event.stopPropagation()
			this.close()
		},

		/**
		 * Closes the menu when another context menu is requested outside of it.
		 *
		 * @param {object} event The contextmenu event
		 */
		onDocumentContextMenu(event) {
			if (this.activeDialog !== null || this.$refs.menu?.contains?.(event.target)) {
				return
			}
			this.close()
		},

		/**
		 * Closes the menu.
		 */
		close() {
			this.$emit('close')
		},

		/**
		 * Asks the task row to open the subtask input.
		 */
		addSubtask() {
			this.$emit('addSubtask')
		},

		/**
		 * Toggles the pinned state of the task.
		 *
		 * @return {Promise}
		 */
		async togglePin() {
			const task = this.task
			this.close()
			await this.togglePinned(task)
		},

		/**
		 * Duplicates the task.
		 *
		 * @return {Promise}
		 */
		async duplicate() {
			const task = this.task
			this.close()
			await this.duplicateTask({ task })
		},

		/**
		 * Schedules the task for deletion.
		 *
		 * @return {Promise}
		 */
		async remove() {
			const task = this.task
			this.close()
			await this.scheduleTaskDeletion(task)
		},

		/**
		 * Runs a bulk action sequentially and clears the selection afterwards.
		 *
		 * The menu closes before the first await, so the selection is
		 * captured beforehand and the closing menu does not keep it.
		 *
		 * @param {Array<object>} tasks The tasks to process
		 * @param {Function} action The action to run for each task
		 * @return {Promise}
		 */
		async runBulk(tasks, action) {
			const targets = [...tasks]
			const selection = this.taskDragSelection
			this.close()
			try {
				for (const task of targets) {
					await action(task)
				}
			} finally {
				if (selection?.clearSelection) {
					selection.clearSelection()
				} else {
					this.$emit('clearSelection')
				}
			}
		},

		/**
		 * Pins the unpinned selected tasks or unpins the pinned ones.
		 *
		 * @return {Promise}
		 */
		async togglePinBulk() {
			const unpin = this.allPinned
			const targets = this.bulkEditableTasks.filter(task => {
				return unpin ? task.pinned : !task.pinned
			})
			const togglePinned = this.togglePinned
			await this.runBulk(targets, task => togglePinned(task))
		},

		/**
		 * Duplicates the selected root tasks.
		 *
		 * @return {Promise}
		 */
		async duplicateBulk() {
			const duplicateTask = this.duplicateTask
			await this.runBulk(this.bulkRootTasks, task => duplicateTask({ task }))
		},

		/**
		 * Schedules the selected root tasks for deletion.
		 *
		 * @return {Promise}
		 */
		async removeBulk() {
			const scheduleTaskDeletion = this.scheduleTaskDeletion
			await this.runBulk(this.bulkRootTasks, task => scheduleTaskDeletion(task))
		},

		/**
		 * Opens the dialog to move the selected tasks to another list.
		 */
		openMoveDialog() {
			this.activeDialog = 'move'
		},

		/**
		 * Moves the selected root tasks to the chosen list and closes the menu.
		 *
		 * @param {object} calendar The target calendar
		 * @return {Promise}
		 */
		async applyMoveAndClose(calendar) {
			this.activeDialog = null
			if (!calendar) {
				this.close()
				return
			}
			const tasks = this.bulkRootTasks.filter(task => task.calendar?.id !== calendar.id)
			const moveTask = this.moveTask
			await this.runBulk(tasks, task => moveTask({ task, calendar }))
		},
	},
}
</script>

<style lang="scss" scoped>
.task-context-menu {
	position: fixed;
	z-index: 9990; // below modals (9998) and poppers (10000)
	min-width: 200px;
	max-width: min(320px, calc(100vw - 16px));
	max-height: calc(100vh - 16px);
	overflow-y: auto;
	margin: 0;
	padding: 4px;
	list-style: none;
	background-color: var(--color-main-background);
	color: var(--color-main-text);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-element, 8px);
	box-shadow: 0 1px 8px var(--color-box-shadow);
}
</style>
