/**
 * @license AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 */

import TaskBody from '../../../../src/components/TaskBody.vue'
import TaskContextMenu from '../../../../src/components/TaskContextMenu.vue'
import Task from '../../../../src/models/task.js'
import { loadICS } from '../../../assets/loadAsset.js'
import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const createTask = (vcalendar = 'vcalendars/calendar1/vcalendar-vtodo1') => {
	const calendar = store.getters.getCalendarById('calendar-1')
	return new Task(loadICS(vcalendar), calendar)
}

const mountTaskBody = (task, { provide = {} } = {}) => {
	return shallowMount(TaskBody, {
		props: { task },
		global: {
			plugins: [store],
			mocks: { $route: { params: { collectionId: 'all' } } },
			provide,
			renderStubDefaultSlot: true,
			stubs: {
				TaskDragContainer: true,
				CreateMultipleTasksDialog: true,
				TaskCheckbox: true,
				TaskStatusDisplay: true,
				NcActions: true,
				NcProgressBar: true,
				NcTextField: true,
			},
		},
	})
}

const dispatchContextMenu = (target, options = {}) => {
	const event = new MouseEvent('contextmenu', {
		bubbles: true,
		cancelable: true,
		clientX: 40,
		clientY: 60,
		...options,
	})
	target.dispatchEvent(event)
	return event
}

describe('TaskBody.vue - context menu', () => {
	'use strict'

	it('opens the context menu at the pointer on right click', async () => {
		const task = createTask()
		const wrapper = mountTaskBody(task)
		const event = dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(true)
		expect(wrapper.vm.contextMenu).toEqual({ open: true, x: 40, y: 60, tasks: null })
		const menu = wrapper.findComponent(TaskContextMenu)
		expect(menu.exists()).toBe(true)
		expect(menu.props()).toEqual({ task, tasks: null, x: 40, y: 60 })
		wrapper.unmount()
	})

	it('anchors the menu to the task row for keyboard triggered menus', async () => {
		const wrapper = mountTaskBody(createTask())
		wrapper.element.getBoundingClientRect = () => ({ left: 12, top: 34 })
		dispatchContextMenu(wrapper.element, { clientX: 0, clientY: 0 })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.contextMenu).toEqual({ open: true, x: 12, y: 34, tasks: null })
		wrapper.unmount()
	})

	it('updates the position when requesting the menu again', async () => {
		const wrapper = mountTaskBody(createTask())
		dispatchContextMenu(wrapper.element, { clientX: 40, clientY: 60 })
		await wrapper.vm.$nextTick()
		dispatchContextMenu(wrapper.element, { clientX: 100, clientY: 200 })
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.contextMenu).toEqual({ open: true, x: 100, y: 200, tasks: null })
		wrapper.unmount()
	})

	it('closes the context menu when it emits close', async () => {
		const wrapper = mountTaskBody(createTask())
		dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()
		wrapper.findComponent(TaskContextMenu).vm.$emit('close')
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.contextMenu).toEqual({ open: false, x: 0, y: 0, tasks: null })
		wrapper.unmount()
	})

	it('opens the subtask input when adding a subtask from the context menu', async () => {
		const wrapper = mountTaskBody(createTask())
		wrapper.vm.openSubtaskInput = vi.fn().mockResolvedValue()
		dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()
		wrapper.findComponent(TaskContextMenu).vm.$emit('addSubtask')
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.contextMenu.open).toBe(false)
		expect(wrapper.vm.openSubtaskInput).toHaveBeenCalledTimes(1)
		wrapper.unmount()
	})

	it('ignores right clicks on nested subtask rows', async () => {
		const wrapper = mountTaskBody(createTask())
		const subtaskItem = document.createElement('li')
		subtaskItem.classList.add('task-item')
		wrapper.element.appendChild(subtaskItem)
		const event = dispatchContextMenu(subtaskItem)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		expect(wrapper.findComponent(TaskContextMenu).exists()).toBe(false)
		wrapper.unmount()
	})

	it('keeps the native menu in editable fields', async () => {
		const wrapper = mountTaskBody(createTask())
		const input = document.createElement('input')
		wrapper.element.appendChild(input)
		const event = dispatchContextMenu(input)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		wrapper.unmount()
	})

	it('ignores touch context menus', async () => {
		const wrapper = mountTaskBody(createTask())
		const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 60 })
		Object.defineProperty(event, 'pointerType', { value: 'touch' })
		wrapper.element.dispatchEvent(event)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		wrapper.unmount()
	})

	it('opens the bulk menu for a selected task while multiple tasks are selected', async () => {
		const task = createTask()
		const other = createTask('vcalendars/calendar1/vcalendar-vtodo2')
		const wrapper = mountTaskBody(task, {
			provide: {
				taskDragSelection: {
					isSelected: () => true,
					getSelectionCount: () => 2,
					getSelectedTasks: () => [task, other],
				},
			},
		})
		const event = dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(true)
		expect(wrapper.vm.contextMenu).toEqual({ open: true, x: 40, y: 60, tasks: [task, other] })
		const menu = wrapper.findComponent(TaskContextMenu)
		expect(menu.exists()).toBe(true)
		expect(menu.props()).toEqual({ task, tasks: [task, other], x: 40, y: 60 })
		wrapper.unmount()
	})

	it('keeps the native menu for a task outside the selection', async () => {
		const task = createTask()
		const first = createTask('vcalendars/calendar1/vcalendar-vtodo2')
		const second = createTask('vcalendars/calendar1/vcalendar-vtodo3')
		const wrapper = mountTaskBody(task, {
			provide: {
				taskDragSelection: {
					isSelected: () => false,
					getSelectionCount: () => 2,
					getSelectedTasks: () => [first, second],
				},
			},
		})
		const event = dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		expect(wrapper.findComponent(TaskContextMenu).exists()).toBe(false)
		wrapper.unmount()
	})

	it('keeps the native menu when no selected task can be edited', async () => {
		const task = createTask()
		const other = createTask('vcalendars/calendar1/vcalendar-vtodo2')
		const readOnlyCalendar = { ...task.calendar, readOnly: true, isSharedWithMe: false }
		task.calendar = { ...readOnlyCalendar }
		other.calendar = { ...readOnlyCalendar }
		const wrapper = mountTaskBody(task, {
			provide: {
				taskDragSelection: {
					isSelected: () => true,
					getSelectionCount: () => 2,
					getSelectedTasks: () => [task, other],
				},
			},
		})
		const event = dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		expect(wrapper.findComponent(TaskContextMenu).exists()).toBe(false)
		wrapper.unmount()
	})

	it('shows the menu when a single task is selected', async () => {
		const wrapper = mountTaskBody(createTask(), {
			provide: {
				taskDragSelection: {
					isSelected: () => true,
					getSelectionCount: () => 1,
				},
			},
		})
		dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(wrapper.vm.contextMenu.open).toBe(true)
		wrapper.unmount()
	})

	it('keeps the native menu for tasks which cannot be edited', async () => {
		const task = createTask()
		task.calendar = { ...task.calendar, readOnly: true, isSharedWithMe: false }
		const wrapper = mountTaskBody(task)
		const event = dispatchContextMenu(wrapper.element)
		await wrapper.vm.$nextTick()

		expect(event.defaultPrevented).toBe(false)
		expect(wrapper.vm.contextMenu.open).toBe(false)
		wrapper.unmount()
	})
})
