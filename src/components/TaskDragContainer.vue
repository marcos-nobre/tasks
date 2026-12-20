<!--
Nextcloud - Tasks

@author Raimund Schlüßler
@copyright 2018 Raimund Schlüßler <raimund.schluessler@mailbox.org>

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
	<Sortable tag="ol"
		:list="sortedTasks"
		:set-data="setDragData"
		item-key="key"
		:options="{group: 'tasks', swapThreshold: 0.30, delay: 500, delayOnTouchOnly: true, touchStartThreshold: 3, disabled: disabled, filter: '.readOnly'}"
		@start="onStart"
		@move.capture="onMove"
		@add="onAdd"
		@end="onEnd">
		<template #item="{element}">
			<TaskBody :task="element"
				:collection-string="collectionString" />
		</template>
		<template #footer>
			<Teleport to="body">
				<TaskSelectionMenu v-if="showSelectionMenu"
					:tasks="selectedTasks"
					@clear-selection="clearSelection" />
			</Teleport>
		</template>
	</Sortable>
</template>

<script>
import Task from '../models/task.js'
import TaskSelectionMenu from './TaskSelectionMenu.vue'
import { isTaskSelfOrDescendant, sort } from '../store/storeHelper.js'
import { updateSelection } from '../utils/taskSelection.js'
import { computeGroupDropOrder, computeSortOrderChanges } from '../utils/taskReorder.js'
import { setDragSession, getDragSession, clearDragSession } from '../utils/taskDragSession.js'
import {
	beginTaskDragFeedback,
	claimTaskDragDrop,
	isTaskDragDropClaimed,
	revealTaskDragItems,
	clearTaskDragFeedback,
	disableNativeDragPreview,
} from '../utils/taskDragFeedback.js'

import { Sortable } from 'sortablejs-vue3'
import { mapGetters, mapActions, mapMutations } from 'vuex'

export default {
	name: 'TaskDragContainer',
	components: {
		Sortable,
		TaskSelectionMenu,
	},
	provide() {
		return {
			taskDragSelection: {
				isSelected: (key) => this.selectedTaskKeys.includes(key),
				getSelectedUris: () => this.getSelectedTasks().map(task => task.uri),
				getSelectionCount: () => this.selectedTaskKeys.length,
				getSelectedElements: () => this.getSelectedElements(),
				getSelectedTasks: () => this.getSelectedTasks(),
				startDrag: (dataTransfer, pointer) => this.startSelectionDrag(dataTransfer, pointer),
				clearSelection: () => this.clearSelection(),
			},
		}
	},
	props: {
		tasks: {
			type: Array,
			default: () => [],
		},
		disabled: {
			type: Boolean,
			default: false,
		},
		collectionString: {
			type: String,
			default: null,
		},
	},
	data() {
		return {
			selectedTaskKeys: [],
			selectionAnchorKey: null,
			pointerDown: null,
		}
	},
	computed: {
		...mapGetters({
			getCalendar: 'getCalendarById',
			getTask: 'getTaskByUri',
			getTaskByUid: 'getTaskByUid',
			sortOrder: 'sortOrder',
			sortDirection: 'sortDirection',
			searchQuery: 'searchQuery',
		}),

		sortedTasks() {
			return sort([...this.tasks], this.sortOrder, this.sortDirection)
		},

		/**
		 * The tasks of this list which are currently selected.
		 *
		 * The DOM based visibility filter of getSelectedTasks() is only
		 * available after mounting, so the selection stays empty before.
		 *
		 * @return {Array<Task>} The selected tasks
		 */
		selectedTasks() {
			if (this.selectedTaskKeys.length === 0 || !this.$el) {
				return []
			}
			return this.getSelectedTasks()
		},

		/**
		 * Whether the bulk action menu is shown for the selection.
		 *
		 * @return {boolean} If the menu should be shown
		 */
		showSelectionMenu() {
			return this.selectedTaskKeys.length >= 2 && this.selectedTasks.length >= 2
		},
	},
	watch: {
		'$route.fullPath'() {
			// Keep the selection when clicking a task opens its details,
			// but drop entries which are not part of the list anymore.
			this.pruneSelection()
		},
		sortOrder() {
			this.clearSelection()
		},
		sortDirection() {
			this.clearSelection()
		},
		searchQuery() {
			this.clearSelection()
		},
		tasks() {
			this.pruneSelection()
		},
	},
	mounted() {
		// Sortable manipulates the DOM directly, so we listen to the selection
		// events in the capture phase on the list itself.
		this.$el.addEventListener('mousedown', this.onTaskMouseDown, true)
		this.$el.addEventListener('click', this.onTaskClick, true)
		document.addEventListener('keydown', this.onDocumentKeydown)
		document.addEventListener('mousedown', this.onDocumentMouseDown)
	},
	beforeUnmount() {
		this.$el.removeEventListener('mousedown', this.onTaskMouseDown, true)
		this.$el.removeEventListener('click', this.onTaskClick, true)
		document.removeEventListener('keydown', this.onDocumentKeydown)
		document.removeEventListener('mousedown', this.onDocumentMouseDown)
		clearDragSession()
		clearTaskDragFeedback()
	},
	methods: {
		...mapActions([
			'moveTask',
			'setPriority',
			'setPercentComplete',
			'setDate',
			'setSortOrder',
			'updateTask',
		]),

		...mapMutations({
			commitSortOrder: 'setSortOrder',
		}),

		setDragData: () => {
			// We do nothing here, this just prevents
			// vue.draggable from setting data on the
			// dataTransfer object.
		},

		/**
		 * Returns the task item of this list which belongs to the event target.
		 *
		 * @param {object} event The event
		 * @return {HTMLElement|null} The task item
		 */
		getTaskItemFromEvent(event) {
			const target = event.target
			if (!target?.closest) {
				return null
			}
			const taskItem = target.closest('.task-item')
			// Only handle the task items of this list, nested lists handle their own items.
			if (!taskItem || taskItem.parentElement !== this.$el) {
				return null
			}
			return taskItem
		},

		/**
		 * Returns the keys of the task items visible in this list.
		 *
		 * @return {Array<string>} The visible task keys
		 */
		getVisibleTaskKeys() {
			const visibleKeys = Array.from(this.$el.children)
				.filter(element => element.classList?.contains('task-item'))
				.map(element => element.dataset?.taskKey)
				.filter(key => !!key)
			// Fall back to all tasks of the list, e.g. in unit tests where the items are stubbed.
			return visibleKeys.length > 0 ? visibleKeys : this.sortedTasks.map(task => task.key)
		},

		/**
		 * Returns the selected tasks in display order.
		 *
		 * @return {Array<Task>} The selected tasks
		 */
		getSelectedTasks() {
			const visibleKeys = new Set(this.getVisibleTaskKeys())
			return this.sortedTasks.filter(task => {
				return this.selectedTaskKeys.includes(task.key) && visibleKeys.has(task.key)
			})
		},

		/**
		 * Returns the rendered task items which are part of the selection
		 * in display order.
		 *
		 * @return {Array<HTMLElement>} The selected task items
		 */
		getSelectedElements() {
			const selectedKeys = new Set(this.selectedTaskKeys)
			return Array.from(this.$el?.children ?? [])
				.filter(element => element.classList?.contains('task-item')
					&& selectedKeys.has(element.dataset?.taskKey))
		},

		/**
		 * Starts the drag feedback for a selected group of tasks.
		 *
		 * The selected task items fade out while the drag tooltip shows the
		 * number of tasks being moved.
		 *
		 * @param {DataTransfer} dataTransfer The dataTransfer object of the drag event
		 * @param {object} [pointer] The pointer position of the drag event
		 * @param {number} [pointer.x] The x coordinate
		 * @param {number} [pointer.y] The y coordinate
		 * @return {boolean} If the drag feedback was started
		 */
		startSelectionDrag(dataTransfer, pointer = {}) {
			const elements = this.getSelectedElements()
			const tasks = this.getSelectedTasks()
			if (elements.length < 2 || tasks.length < 2) {
				return false
			}
			disableNativeDragPreview(dataTransfer)
			return beginTaskDragFeedback({
				elements,
				count: tasks.length,
				x: pointer.x || this.pointerDown?.x || 0,
				y: pointer.y || this.pointerDown?.y || 0,
			})
		},

		/**
		 * Clears the task selection.
		 */
		clearSelection() {
			this.selectedTaskKeys = []
			this.selectionAnchorKey = null
		},

		/**
		 * Removes selected tasks which are not part of the list anymore.
		 */
		pruneSelection() {
			const availableKeys = new Set(this.sortedTasks.map(task => task.key))
			const selectedKeys = this.selectedTaskKeys.filter(key => availableKeys.has(key))
			this.selectedTaskKeys = selectedKeys
			if (!selectedKeys.includes(this.selectionAnchorKey)) {
				this.selectionAnchorKey = null
			}
		},

		/**
		 * Clears the selection on Escape.
		 *
		 * @param {object} event The keydown event
		 */
		onDocumentKeydown(event) {
			if (event.key !== 'Escape' || this.selectedTaskKeys.length === 0) {
				return
			}
			// Escape merely closes an open dialog, so keep the selection.
			if (document.querySelector('.modal-mask')) {
				return
			}
			this.clearSelection()
		},

		/**
		 * Clears the selection when clicking outside of this list.
		 *
		 * @param {object} event The mousedown event
		 */
		onDocumentMouseDown(event) {
			if (this.selectedTaskKeys.length === 0) {
				return
			}
			// Keep the selection when interacting with the bulk action menu,
			// the context menu, their dialogs or their popovers and select dropdowns.
			if (event.target?.closest?.('[data-tasks-selection-menu], [data-tasks-context-menu], .v-popper__popper, .vs__dropdown-menu, .dp__outer_menu_wrap, .modal-mask')) {
				return
			}
			// Keep the selection only when one of the task items of this list was clicked.
			const taskItem = event.target.closest?.('.task-item')
			if (taskItem && taskItem.parentElement === this.$el) {
				return
			}
			this.clearSelection()
		},

		/**
		 * Prevents the text selection caused by modified clicks.
		 *
		 * @param {object} event The mousedown event
		 */
		onTaskMouseDown(event) {
			// Remember the pointer position as fallback for the drag image offsets.
			this.pointerDown = { x: event.clientX, y: event.clientY }
			if (this.disabled) {
				return
			}
			if (!(event.shiftKey || event.ctrlKey || event.metaKey)) {
				return
			}
			if (!this.getTaskItemFromEvent(event) || event.target.closest?.('.no-nav')) {
				return
			}
			event.preventDefault()
		},

		/**
		 * Updates the task selection on click.
		 *
		 * A plain click replaces the selection, Ctrl/Cmd+click toggles a task
		 * and Shift+click selects the range from the anchor to the clicked task.
		 *
		 * @param {object} event The click event
		 */
		onTaskClick(event) {
			if (this.disabled) {
				return
			}
			const taskItem = this.getTaskItemFromEvent(event)
			if (!taskItem || event.target.closest?.('.no-nav')) {
				return
			}
			const clickedKey = taskItem.dataset?.taskKey
			if (!clickedKey) {
				return
			}
			const mode = event.shiftKey
				? 'range'
				: (event.ctrlKey || event.metaKey ? 'toggle' : 'replace')
			const { selectedKeys, anchorKey } = updateSelection({
				visibleKeys: this.getVisibleTaskKeys(),
				selectedKeys: this.selectedTaskKeys,
				anchorKey: this.selectionAnchorKey,
				clickedKey,
				mode,
				additive: mode === 'range' && (event.ctrlKey || event.metaKey),
			})
			this.selectedTaskKeys = selectedKeys
			this.selectionAnchorKey = anchorKey
			// A modified click must not open the task details.
			if (mode !== 'replace') {
				event.preventDefault()
				event.stopPropagation()
			}
		},

		adjustSortOrder(task, newIndex, oldIndex = -1) {
			// Only change the sort order if we sort manually
			if (this.sortOrder !== 'manual') {
				return
			}
			// If the tasks array has no entry, we don't need to sort.
			if (this.sortedTasks.length === 0) {
				return
			}
			// If the task is inserted at its current position, don't sort.
			if (newIndex === oldIndex) {
				return
			}

			// Get a copy of the sorted tasks array
			const sortedTasks = [...this.sortedTasks]

			// In case the task to move is already in the array, move it to the new position
			if (oldIndex > -1) {
				sortedTasks.splice(newIndex, 0, sortedTasks.splice(oldIndex, 1)[0])
			// Otherwise insert it
			} else {
				sortedTasks.splice(newIndex, 0, task)
			}
			// Make sure we sort in the correct direction
			if (this.sortDirection) {
				sortedTasks.reverse()
				newIndex = sortedTasks.length - newIndex - 1
			}
			// Get the new sort order for the moved task and apply it.
			// We just do that to minimize the number of other tasks to be changed.
			let newSortOrder
			if (newIndex + 1 < sortedTasks.length
				&& (newIndex < 1 || sortedTasks[newIndex + 1].sortOrder - 1 > sortedTasks[newIndex - 1].sortOrder)) {
				newSortOrder = sortedTasks[newIndex + 1].sortOrder - 1
			} else {
				newSortOrder = sortedTasks[newIndex - 1].sortOrder + 1
			}
			if (newSortOrder < 0) {
				newSortOrder = 0
			}
			// If we moved the task from a different list, don't schedule a request to the server,
			// this will be done afterwards.
			const newOrder = { task: sortedTasks[newIndex], order: newSortOrder }
			if (oldIndex > -1) {
				this.setSortOrder(newOrder)
			} else {
				this.commitSortOrder(newOrder)
			}

			// Check the sort orders to be strictly monotonous
			let currentIndex = 1
			while (currentIndex < sortedTasks.length) {
				if (sortedTasks[currentIndex].sortOrder <= sortedTasks[currentIndex - 1].sortOrder) {
					const order = { task: sortedTasks[currentIndex], order: sortedTasks[currentIndex - 1].sortOrder + 1 }
					if (sortedTasks[currentIndex] === task) {
						this.commitSortOrder(order)
					} else {
						this.setSortOrder(order)
					}
				}
				currentIndex++
			}
		},

		/**
		 * Adjusts the sort order of a group of tasks which was dropped
		 * within the same list.
		 *
		 * @param {number} oldIndex The index the dragged task was moved from
		 * @param {number} newIndex The index the dragged task was dropped at
		 * @param {string} draggedKey The key of the dragged task
		 */
		adjustSortOrderForGroup(oldIndex, newIndex, draggedKey) {
			// Only change the sort order if we sort manually
			if (this.sortOrder !== 'manual') {
				// Restore the computed order in the DOM, because Sortable moved the item.
				if (newIndex !== oldIndex) {
					this.$forceUpdate()
				}
				return
			}
			if (this.sortedTasks.length === 0) {
				return
			}
			// If the task is dropped at its current position, don't sort.
			if (newIndex === oldIndex) {
				return
			}
			const selectedKeys = this.getSelectedTasks().map(task => task.key)
			if (selectedKeys.length < 2) {
				this.adjustSortOrder(null, newIndex, oldIndex)
				return
			}

			const sortedTasks = [...this.sortedTasks]
			const movedKeys = new Set(selectedKeys)
			const baseTasks = sortedTasks.filter(task => !movedKeys.has(task.key))
			const blockTasks = sortedTasks.filter(task => movedKeys.has(task.key))
			const draggedTask = blockTasks.find(task => task.key === draggedKey)
				?? sortedTasks.find(task => task.key === draggedKey)
				?? blockTasks[0]

			const { orderedTasks } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask,
				newIndex,
			})

			const orderedKeys = orderedTasks.map(task => task.key)
			const currentKeys = sortedTasks.map(task => task.key)
			if (orderedKeys.length === currentKeys.length
				&& orderedKeys.every((key, index) => key === currentKeys[index])) {
				return
			}

			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys,
				sortDirection: this.sortDirection,
			})
			for (const change of changes) {
				this.setSortOrder(change)
			}
			// The list could not be reordered (e.g. because tasks are hidden by a filter),
			// so make sure the DOM shows the computed order again.
			if (changes.length === 0) {
				this.$forceUpdate()
			}
		},

		/**
		 * Called when a task drag starts.
		 * Stores the drag session in case multiple tasks are dragged.
		 *
		 * @param {object} $event The event which caused the drag
		 */
		onStart($event) {
			const draggedKey = $event.item?.dataset?.taskKey
			const selectedTasks = this.getSelectedTasks()
			if (draggedKey
				&& this.selectedTaskKeys.includes(draggedKey)
				&& selectedTasks.length > 1) {
				const draggedTask = selectedTasks.find(task => task.key === draggedKey)
				setDragSession({
					sourceId: this.$.uid,
					sourceVm: this,
					tasks: selectedTasks,
					draggedKey,
					draggedUri: draggedTask?.uri ?? $event.item?.attributes?.['task-id']?.value ?? null,
				})
			} else {
				clearDragSession()
			}
		},

		/**
		 * Called when a task is dropped.
		 * We only handle sorting tasks here.
		 *
		 * @param {object} $event The event which caused the drop
		 */
		async onEnd($event) {
			const session = getDragSession()
			// Don't do anything if the tasks are not sorted but moved.
			if ($event.to !== $event.from) {
				if (session.active && session.sourceId === this.$.uid) {
					const uris = session.tasks.map(task => task.uri)
					clearDragSession()
					if (!isTaskDragDropClaimed()) {
						claimTaskDragDrop()
						await this.$nextTick()
						revealTaskDragItems(uris)
					}
				}
				return
			}
			const draggedKey = $event.item?.dataset?.taskKey
			/**
			 * A selected group of tasks is moved as a block.
			 */
			if (session.active
				&& session.sourceId === this.$.uid
				&& draggedKey === session.draggedKey
				&& session.tasks.length > 1) {
				const uris = session.tasks.map(task => task.uri)
				const alreadyClaimed = isTaskDragDropClaimed()
				if (!alreadyClaimed) {
					claimTaskDragDrop()
				}
				this.adjustSortOrderForGroup($event.oldIndex, $event.newIndex, draggedKey)
				clearDragSession()
				if (!alreadyClaimed) {
					await this.$nextTick()
					revealTaskDragItems(uris)
				}
				return
			}
			clearDragSession()
			if (this.sortOrder !== 'manual') {
				// Restore the computed order in the DOM, because Sortable moved the item.
				if ($event.newIndex !== $event.oldIndex) {
					this.$forceUpdate()
				}
				return
			}
			/**
			 * We have to adjust the sortOrder property of the tasks
			 * to achieve the desired sort order.
			 */
			this.adjustSortOrder(null, $event.newIndex, $event.oldIndex)
		},

		/**
		 * Called when a task is dropped.
		 * We handle changing the parent task, calendar or collection here
		 * and also have to sort a task to the correct position
		 * in case of manual sort order.
		 *
		 * @param {object} $event The event which caused the drop
		 */
		async onAdd($event) {
			const session = getDragSession()
			const draggedKey = $event.item?.dataset?.taskKey
			// A selected group of tasks is dropped from another list.
			if (session.active
				&& session.sourceId !== this.$.uid
				&& draggedKey === session.draggedKey
				&& session.tasks.length > 1) {
				await this.onAddGroup($event, session)
				return
			}

			let task
			// The task to move
			const taskAttribute = $event.item.attributes['task-id']
			if (taskAttribute) {
				task = this.getTask(taskAttribute.value)
			}
			// Remove the drag item from the DOM, so it doesn't show up twice.
			const item = $event.item
			item.parentElement?.removeChild(item)
			/**
			 * We have to adjust the sortOrder property of the tasks
			 * to achieve the desired sort order.
			 */
			this.adjustSortOrder(task, $event.newIndex, -1)
			// Move the task to a new calendar or parent.
			await this.prepareMoving(task, $event)
			this.prepareCollecting(task, $event)
			$event.stopPropagation()
		},

		/**
		 * Moves a group of tasks which was dropped from another list.
		 *
		 * @param {object} $event The event which caused the drop
		 * @param {object} session The drag session of the source list
		 */
		async onAddGroup($event, session) {
			claimTaskDragDrop()
			clearDragSession()
			const groupTasks = [...session.tasks]
			const movedUris = groupTasks.map(task => task.uri)
			const draggedTask = groupTasks.find(task => task.key === session.draggedKey)
				?? this.getTask($event.item?.attributes?.['task-id']?.value)
			// Remove the drag item from the DOM, so it doesn't show up twice.
			const item = $event.item
			item.parentElement?.removeChild(item)

			const movedKeys = new Set(groupTasks.map(task => task.key))
			const changedSortOrder = new Set()
			if (this.sortOrder === 'manual' && draggedTask) {
				const { orderedTasks } = computeGroupDropOrder({
					baseTasks: [...this.sortedTasks],
					blockTasks: groupTasks,
					draggedTask,
					newIndex: $event.newIndex,
				})
				const changes = computeSortOrderChanges({
					orderedTasks,
					movedKeys,
					sortDirection: this.sortDirection,
				})
				for (const change of changes) {
					if (movedKeys.has(change.task.key)) {
						// Persisting is handled after the tasks have been moved.
						this.commitSortOrder(change)
						changedSortOrder.add(change.task)
					} else {
						this.setSortOrder(change)
					}
				}
			}

			// Move all tasks to the new calendar or parent.
			for (const task of groupTasks) {
				await this.prepareMoving(task, $event)
				this.prepareCollecting(task, $event)
			}

			// Persist the sort order of the moved tasks. This is necessary because
			// moveTask does not always send an update (e.g. when the parent is unchanged).
			for (const task of groupTasks) {
				if (changedSortOrder.has(task)) {
					await this.updateTask(task)
				}
			}

			// Make sure the source list is rendered again, in case a task could not be moved.
			if (session.sourceVm) {
				session.sourceVm.clearSelection()
				session.sourceVm.$forceUpdate()
			}
			await this.$nextTick()
			revealTaskDragItems(movedUris)
			$event.stopPropagation()
		},

		/**
		 * Called when a task is moved.
		 * We check here if drop onto the target is allowed.
		 *
		 * Dropping tasks with class not PUBLIC onto calendars shared with me
		 * is forbidden. Dropping a task onto itself or one of its descendants
		 * is forbidden as well, it would create a cycle in the subtask tree.
		 *
		 * @param {object} $event The event which caused the move
		 * @return {boolean} If the drop is allowed
		 */
		onMove($event) {
			const session = getDragSession()
			const draggedElement = $event.dragged ?? $event.item
			const draggedKey = draggedElement?.dataset?.taskKey
			const isGroup = session.active
				&& session.sourceId === this.$.uid
				&& draggedKey === session.draggedKey
				&& session.tasks.length > 1
			let tasks = session.tasks
			if (!isGroup) {
				const taskAttribute = draggedElement?.attributes?.['task-id']
				const task = taskAttribute ? this.getTask(taskAttribute.value) : null
				tasks = task ? [task] : []
			}

			// Check dropping here is allowed
			let calendar
			const calendarAttribute = $event.to?.attributes?.['calendar-id']
			if (calendarAttribute) {
				calendar = this.getCalendar(calendarAttribute.value)
			}
			const parentAttribute = $event.to?.attributes?.['task-id']
			if (parentAttribute) {
				const parent = this.getTask(parentAttribute.value)
				// Dropping a task onto itself or onto one of its descendants would
				// create a cycle in the subtask tree.
				if (parent && tasks.some(task => task && isTaskSelfOrDescendant(task, parent, this.getTaskByUid))) {
					return false
				}
				if (!calendar) {
					// If we move to a parent task, the calendar has to be the parents calendar.
					calendar = parent?.calendar
				}
			}
			if (calendar && calendar.isSharedWithMe) {
				// Tasks which are not PUBLIC must not be moved to calendars shared with me.
				return !tasks.some(task => task && task.class !== 'PUBLIC')
			}
			return true
		},

		/**
		 * Function to move a task to a new calendar or parent
		 *
		 * @param {Task} task The task to change
		 * @param {object} $event The event which caused the move
		 */
		async prepareMoving(task, $event) {
			let parent, calendar
			// The new calendar --> make the moved task a root task
			const calendarAttribute = $event.to.attributes['calendar-id']
			if (calendarAttribute) {
				calendar = this.getCalendar(calendarAttribute.value)
			}
			// The new parent task --> make the moved task a subtask
			const parentAttribute = $event.to.attributes['task-id']
			if (parentAttribute) {
				parent = this.getTask(parentAttribute.value)
				// If we move to a parent task, the calendar has to be the parents calendar.
				calendar = parent.calendar
			}
			// If no calendar is given (e.g. in week collection), the calendar is unchanged.
			if (!calendar) {
				calendar = task.calendar
			}
			// Move the task to the appropriate calendar and parent.
			await this.moveTask({ task, calendar, parent })
		},

		/**
		 * Function to add a task to a collection.
		 *
		 * @param {Task} task The task to change
		 * @param {object} $event The event which caused the change
		 */
		prepareCollecting(task, $event) {
			// The new collection --> make the moved task a member of this collection
			// This is necessary for the collections {starred, today, completed, uncompleted and week}
			const collectionAttribute = $event.to.attributes['collection-id']
			if (collectionAttribute) {
				let collectionId = collectionAttribute.value
				// Split the collectionId in case we deal with 'week-x'
				collectionId = collectionId.split('-')
				switch (collectionId[0]) {
				case 'starred':
					this.setPriority({ task, priority: 1 })
					break
				case 'completed':
					this.setPercentComplete({ task, complete: 100 })
					break
				case 'uncompleted':
					if (task.completed) {
						// Reopening a task also reopens its subtasks.
						this.setPercentComplete({ task, complete: 0, reopenSubtasks: true })
					}
					break
				case 'today':
					this.setDate({ task, day: 0 })
					break
				case 'week':
					this.setDate({ task, day: collectionId[1] })
					break
				}
			}
		},
	},
}
</script>
