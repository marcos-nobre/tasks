import TaskDragContainer from '../../../../src/components/TaskDragContainer.vue'
import Task from '../../../../src/models/task.js'
import calendars from '../../../../src/store/calendars.js'
import collections from '../../../../src/store/collections.js'
import tasks from '../../../../src/store/tasks.js'
import settings from '../../../../src/store/settings.js'
import principals from '../../../../src/store/principals.js'
import router from '../../../../src/router.js'

import { loadICS } from '../../../assets/loadAsset.js'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'

const calendar = {
	url: 'calendar-1/tmp',
	displayname: 'Calendar 1',
	id: 'calendar-1',
}

const vCalendarNames = [
	'vcalendars/vcalendar-sortOrder2',
	'vcalendars/vcalendar-sortOrder6',
	'vcalendars/vcalendar-sortOrder1',
	'vcalendars/vcalendar-sortOrderByCreated1',
	'vcalendars/vcalendar-sortOrderByCreated2',
]

const taskItems = vCalendarNames.map(vCalendar => new Task(loadICS(vCalendar), calendar))

const createTaskItems = () => vCalendarNames.map(vCalendar => new Task(loadICS(vCalendar), calendar))

const getTaskBySummary = (items, summary) => items.find(task => task.summary === summary)

describe('TaskDragContainer.vue', () => {
	'use strict'

	let store
	beforeEach(() => {
		// Override the "updateTask" method so we don't get warnings about unresolved promises.
		tasks.actions.updateTask = vi.fn()

		store = createStore({
			modules: {
				calendars,
				collections,
				tasks,
				settings,
				principals,
			},
		})
	})

	it('Checks that the tasks are sorted correctly on manual sort.', async () => {
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: taskItems,
			},
		})
		// Set correct sort parameters
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		// Check correct order
		const names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 1', 'Test 2', 'Test 3', 'Test 4', 'Test 5'])
		const sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([1, 2, 6, 564345550, 564345559])
	})

	it('Checks that tasks are properly reordered.', async () => {
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: taskItems,
			},
		})
		// Set correct sort parameters
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		// Check the initial sorting
		let sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([1, 2, 6, 564345550, 564345559])
		let names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 1', 'Test 2', 'Test 3', 'Test 4', 'Test 5'])

		// Move the second task to the second position
		wrapper.vm.adjustSortOrder(null, 1, 1)
		sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([1, 2, 6, 564345550, 564345559])
		names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 1', 'Test 2', 'Test 3', 'Test 4', 'Test 5'])

		// Move the first task to the second position
		wrapper.vm.adjustSortOrder(null, 1, 0)
		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([2, 5, 6, 564345550, 564345559])
		names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 2', 'Test 1', 'Test 3', 'Test 4', 'Test 5'])

		// Move the second task to the first position
		wrapper.vm.adjustSortOrder(null, 0, 1)
		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([1, 2, 6, 564345550, 564345559])
		names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 1', 'Test 2', 'Test 3', 'Test 4', 'Test 5'])

		// Move the third task to the first position
		wrapper.vm.adjustSortOrder(null, 0, 2)
		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([0, 1, 2, 564345550, 564345559])
		names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 3', 'Test 1', 'Test 2', 'Test 4', 'Test 5'])

		// Move the third task to the first position
		wrapper.vm.adjustSortOrder(null, 0, 3)
		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([0, 1, 2, 3, 564345559])
		names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 4', 'Test 3', 'Test 1', 'Test 2', 'Test 5'])
	})

	it('Checks that a group of tasks is reordered on manual sort.', async () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		// Set correct sort parameters
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		// Select the first two tasks and move the group to the end
		const test1 = getTaskBySummary(items, 'Test 1')
		const test2 = getTaskBySummary(items, 'Test 2')
		wrapper.vm.selectedTaskKeys = [test1.key, test2.key]
		wrapper.vm.adjustSortOrderForGroup(0, 3, test1.key)

		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 3', 'Test 4', 'Test 5', 'Test 1', 'Test 2'])
		const sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([6, 564345550, 564345559, 564345560, 564345561])
	})

	it('Checks that a non-contiguous group of tasks is reordered.', async () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const test1 = getTaskBySummary(items, 'Test 1')
		const test3 = getTaskBySummary(items, 'Test 3')
		wrapper.vm.selectedTaskKeys = [test1.key, test3.key]
		wrapper.vm.adjustSortOrderForGroup(0, 1, test1.key)

		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 2', 'Test 1', 'Test 3', 'Test 4', 'Test 5'])
		const sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([2, 3, 4, 564345550, 564345559])
	})

	it('Checks that a group of tasks is reordered on descending manual sort.', async () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })

		const test5 = getTaskBySummary(items, 'Test 5')
		const test4 = getTaskBySummary(items, 'Test 4')
		wrapper.vm.selectedTaskKeys = [test5.key, test4.key]
		wrapper.vm.adjustSortOrderForGroup(0, 4, test5.key)

		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })

		const names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 3', 'Test 2', 'Test 1', 'Test 5', 'Test 4'])
		const sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([6, 3, 2, 1, 0])
	})

	it('Checks that a group is not reordered when the tasks are not sorted manually.', async () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'alphabetically' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const test1 = getTaskBySummary(items, 'Test 1')
		const test2 = getTaskBySummary(items, 'Test 2')
		wrapper.vm.selectedTaskKeys = [test1.key, test2.key]
		wrapper.vm.adjustSortOrderForGroup(0, 3, test1.key)

		const names = wrapper.vm.sortedTasks.map(task => { return task.summary })
		expect(names).toEqual(['Test 1', 'Test 2', 'Test 3', 'Test 4', 'Test 5'])
		const sortOrder = wrapper.vm.sortedTasks.map(task => { return task.sortOrder })
		expect(sortOrder).toEqual([1, 2, 6, 564345550, 564345559])
	})

	it('Checks that a group of tasks dropped from another list is inserted and moved.', async () => {
		const items = createTaskItems()
		const groupTasks = [
			new Task(loadICS('vcalendars/calendar2/vcalendar-vtodo1'), { id: 'calendar-1', url: 'calendar-1/tmp', displayname: 'Calendar 1' }),
			new Task(loadICS('vcalendars/calendar2/vcalendar-vtodo2'), { id: 'calendar-1', url: 'calendar-1/tmp', displayname: 'Calendar 1' }),
		]
		groupTasks[0].sortOrder = 100
		groupTasks[1].sortOrder = 200

		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const prepareMoving = vi.spyOn(wrapper.vm, 'prepareMoving').mockResolvedValue()
		const prepareCollecting = vi.spyOn(wrapper.vm, 'prepareCollecting').mockImplementation()
		const sourceVm = { clearSelection: vi.fn(), $forceUpdate: vi.fn() }
		const item = {
			dataset: { taskKey: groupTasks[0].key },
			attributes: { 'task-id': { value: groupTasks[0].uri } },
			parentElement: { removeChild: vi.fn() },
		}
		const session = {
			active: true,
			sourceId: 999,
			sourceVm,
			tasks: groupTasks,
			draggedKey: groupTasks[0].key,
			draggedUri: groupTasks[0].uri,
		}
		const event = {
			item,
			newIndex: 2,
			to: { attributes: {} },
			stopPropagation: vi.fn(),
		}

		await wrapper.vm.onAddGroup(event, session)

		expect(prepareMoving).toHaveBeenCalledTimes(2)
		expect(prepareCollecting).toHaveBeenCalledTimes(2)
		expect(groupTasks.map(task => task.sortOrder)).toEqual([3, 4])
		expect(tasks.actions.updateTask).toHaveBeenCalledTimes(2)
		expect(sourceVm.clearSelection).toHaveBeenCalled()
		expect(sourceVm.$forceUpdate).toHaveBeenCalled()

		// We have to trigger the sorting to update the sortedTask computed property. Only necessary in test env.
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: true })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
	})

	it('Checks the task selection with Ctrl and Shift clicks.', async () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const keys = wrapper.vm.sortedTasks.map(task => task.key)
		keys.forEach(key => {
			const taskItem = document.createElement('li')
			taskItem.classList.add('task-item')
			taskItem.dataset.taskKey = key
			wrapper.element.appendChild(taskItem)
		})

		const dispatchClick = (index, options = {}) => {
			const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...options })
			wrapper.element.children[index].dispatchEvent(event)
		}
		const dispatchMouseDown = (index, options = {}) => {
			const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...options })
			wrapper.element.children[index].dispatchEvent(event)
			return event
		}

		// Plain click selects the task
		dispatchClick(1)
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[1]])
		expect(wrapper.vm.selectionAnchorKey).toBe(keys[1])

		// Shift+click selects the range from the anchor
		dispatchClick(3, { shiftKey: true })
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[1], keys[2], keys[3]])
		expect(wrapper.vm.selectionAnchorKey).toBe(keys[1])

		// Ctrl+click adds a task
		const ctrlClick = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
		dispatchMouseDown(0, { ctrlKey: true })
		wrapper.element.children[0].dispatchEvent(ctrlClick)
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[1], keys[2], keys[3], keys[0]])
		// A modified click does not propagate
		expect(ctrlClick.defaultPrevented).toBe(true)

		// Ctrl+Shift+click adds the range
		dispatchClick(4, { shiftKey: true, ctrlKey: true })
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[1], keys[2], keys[3], keys[0], keys[4]])

		// Clicking outside of the list clears the selection
		const outsideEvent = new MouseEvent('mousedown', { bubbles: true })
		document.body.dispatchEvent(outsideEvent)
		expect(wrapper.vm.selectedTaskKeys).toEqual([])

		// Escape clears the selection
		dispatchClick(2)
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[2]])
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([])

		wrapper.unmount()
	})

	it('Shows the bulk action menu when at least two tasks are selected.', () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		const keys = wrapper.vm.sortedTasks.map(task => task.key)

		wrapper.vm.selectedTaskKeys = [keys[0]]
		expect(wrapper.vm.showSelectionMenu).toBe(false)

		wrapper.vm.selectedTaskKeys = [keys[2], keys[0]]
		expect(wrapper.vm.showSelectionMenu).toBe(true)
		expect(wrapper.vm.selectedTasks.map(task => task.key)).toEqual([keys[0], keys[2]])
		expect(wrapper.vm.$.provides.taskDragSelection.getSelectedTasks().map(task => task.key))
			.toEqual([keys[0], keys[2]])

		wrapper.unmount()
	})

	it('Keeps the selection when interacting with the bulk action menu.', () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })
		const keys = wrapper.vm.sortedTasks.map(task => task.key)
		wrapper.vm.selectedTaskKeys = [keys[0], keys[1]]

		const appendElement = (tag, className = null, attribute = null) => {
			const element = document.createElement(tag)
			if (className) {
				element.classList.add(className)
			}
			if (attribute) {
				element.setAttribute(attribute, '')
			}
			document.body.appendChild(element)
			return element
		}

		const menu = appendElement('div', null, 'data-tasks-selection-menu')
		menu.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		const contextMenu = appendElement('div', null, 'data-tasks-context-menu')
		contextMenu.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		const popper = appendElement('div', 'v-popper__popper')
		popper.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		const dropdown = appendElement('div', 'vs__dropdown-menu')
		dropdown.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		const modal = appendElement('div', 'modal-mask')
		modal.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		// Escape closes the dialog without dropping the selection.
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([keys[0], keys[1]])

		modal.remove()
		document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
		expect(wrapper.vm.selectedTaskKeys).toEqual([])

		contextMenu.remove()
		menu.remove()
		popper.remove()
		dropdown.remove()
		wrapper.unmount()
	})

	it('Checks the drag feedback of the selected task items.', () => {
		const items = createTaskItems()
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks: items,
			},
		})
		wrapper.vm.$store.commit('setSetting', { type: 'sortOrder', value: 'manual' })
		wrapper.vm.$store.commit('setSetting', { type: 'sortDirection', value: false })

		const keys = wrapper.vm.sortedTasks.map(task => task.key)
		const elements = keys.map(key => {
			const taskItem = document.createElement('li')
			taskItem.classList.add('task-item')
			taskItem.dataset.taskKey = key
			wrapper.element.appendChild(taskItem)
			return taskItem
		})

		// The selected elements are returned in display order.
		wrapper.vm.selectedTaskKeys = [keys[2], keys[0]]
		expect(wrapper.vm.getSelectedElements()).toEqual([elements[0], elements[2]])

		const dataTransfer = { setDragImage: vi.fn() }
		// With only one selected element no drag feedback is started.
		wrapper.vm.selectedTaskKeys = [keys[0]]
		expect(wrapper.vm.startSelectionDrag(dataTransfer, { x: 10, y: 20 })).toBe(false)
		expect(dataTransfer.setDragImage).not.toHaveBeenCalled()

		// With multiple selected elements the drag feedback is started.
		wrapper.vm.selectedTaskKeys = [keys[0], keys[2]]
		expect(wrapper.vm.startSelectionDrag(dataTransfer, { x: 10, y: 20 })).toBe(true)
		expect(dataTransfer.setDragImage).toHaveBeenCalledTimes(1)
		expect(elements[0].classList.contains('task-item--drag-hidden')).toBe(true)
		expect(elements[2].classList.contains('task-item--drag-hidden')).toBe(true)
		expect(document.querySelector('[data-tasks-drag-tooltip]')).not.toBeNull()

		// The tooltip is removed when the drag ends.
		document.dispatchEvent(new Event('dragend'))
		expect(document.querySelector('[data-tasks-drag-tooltip]')).toBeNull()

		// Unmounting restores the hidden tasks.
		wrapper.unmount()
		expect(elements[0].classList.contains('task-item--drag-hidden')).toBe(false)
		expect(elements[2].classList.contains('task-item--drag-hidden')).toBe(false)
	})
})

describe('TaskDragContainer.vue - onMove', () => {
	'use strict'

	const calendar = {
		url: 'calendar-1/tmp',
		displayname: 'Calendar 1',
		id: 'calendar-1',
	}

	const createDragTask = (vCalendar, file) => {
		const task = new Task(loadICS(vCalendar), calendar)
		task.dav = { url: `calendar-1/${file}.ics` }
		return task
	}

	const createOnMoveStore = (tasks) => createStore({
		modules: {
			tasks: {
				getters: {
					sortOrder: () => 'manual',
					sortDirection: () => false,
					searchQuery: () => '',
					getCalendarById: () => () => null,
					getTaskByUri: () => (uri) => tasks.find(task => task.uri === uri) || null,
					getTaskByUid: () => (uid) => tasks.find(task => task.uid === uid) || null,
				},
			},
		},
	})

	const moveEvent = (dragged, target) => ({
		dragged: { dataset: {}, attributes: { 'task-id': { value: dragged.uri } } },
		to: { attributes: { 'task-id': { value: target.uri } } },
	})

	it('refuses to drop a task onto itself or one of its descendants', () => {
		const parent = createDragTask('vcalendars/vcalendar-default', 'parent')
		const child = createDragTask('vcalendars/vcalendar-due-2019', 'child')
		child.related = parent.uid
		const tasks = [parent, child]
		const store = createOnMoveStore(tasks)
		const wrapper = shallowMount(TaskDragContainer, {
			global: {
				plugins: [store, router],
			},
			props: {
				tasks,
			},
		})

		// Dropping a task onto itself is refused
		expect(wrapper.vm.onMove(moveEvent(parent, parent))).toBe(false)
		// Dropping a task onto one of its descendants is refused
		expect(wrapper.vm.onMove(moveEvent(parent, child))).toBe(false)
		// Dropping a task onto itself as a subtask is refused
		expect(wrapper.vm.onMove(moveEvent(child, child))).toBe(false)
		// Dropping a task onto another task is allowed
		expect(wrapper.vm.onMove(moveEvent(child, parent))).toBe(true)

		wrapper.unmount()
	})
})
