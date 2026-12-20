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

import TaskContextMenu from '../../../../src/components/TaskContextMenu.vue'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { afterEach, describe, expect, it, vi } from 'vitest'

const createCalendar = ({ id = 'calendar-1', readOnly = false, isSharedWithMe = false } = {}) => ({
	id,
	url: id,
	displayName: id,
	readOnly,
	isSharedWithMe,
})

const createTask = ({
	uid = 'task-1',
	calendar = createCalendar(),
	class: taskClass = 'PUBLIC',
	pinned = false,
} = {}) => ({
	uid,
	key: `${uid}~${calendar.id}`,
	summary: `Task ${uid}`,
	calendar,
	class: taskClass,
	pinned,
})

const actionNames = [
	'duplicateTask',
	'scheduleTaskDeletion',
	'togglePinned',
]

const mountMenu = ({ task = createTask(), x = 10, y = 20, attachTo = undefined } = {}) => {
	const actions = Object.fromEntries(actionNames.map(name => [name, vi.fn()]))
	const store = createStore({
		state: {},
		actions,
	})
	const wrapper = shallowMount(TaskContextMenu, {
		props: { task, x, y },
		attachTo,
		global: {
			plugins: [store],
			renderStubDefaultSlot: true,
			stubs: {
				NcActionButton: {
					template: '<li class="action"><button><slot /></button></li>',
				},
				NcActionSeparator: true,
			},
		},
	})
	return { wrapper, actions }
}

const findButton = (wrapper, label) => {
	return wrapper.findAll('.action button').find(button => button.text() === label)
}

describe('TaskContextMenu.vue', () => {
	'use strict'

	afterEach(() => {
		document.body.innerHTML = ''
		document.body.style.cssText = ''
	})

	it('renders the task options', () => {
		const { wrapper } = mountMenu()

		expect(wrapper.find('.task-context-menu').exists()).toBe(true)
		expect(findButton(wrapper, 'Add subtask').exists()).toBe(true)
		expect(findButton(wrapper, 'Pin').exists()).toBe(true)
		expect(findButton(wrapper, 'Duplicate task').exists()).toBe(true)
		expect(findButton(wrapper, 'Delete task').exists()).toBe(true)
		wrapper.unmount()
	})

	it('moves the focus to the first option', async () => {
		const mountPoint = document.createElement('div')
		document.body.appendChild(mountPoint)
		const { wrapper } = mountMenu({ attachTo: mountPoint })
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()

		expect(document.activeElement).toBe(findButton(wrapper, 'Add subtask').element)
		wrapper.unmount()
		mountPoint.remove()
	})

	it('offers to unpin a pinned task', () => {
		const { wrapper } = mountMenu({ task: createTask({ pinned: true }) })

		expect(findButton(wrapper, 'Unpin').exists()).toBe(true)
		expect(findButton(wrapper, 'Pin')).toBeUndefined()
		wrapper.unmount()
	})

	it('renders no options for a task which cannot be edited', () => {
		const { wrapper } = mountMenu({
			task: createTask({ calendar: createCalendar({ readOnly: true }) }),
		})

		expect(wrapper.find('.task-context-menu').exists()).toBe(false)
		wrapper.unmount()
	})

	it('renders no options for a private task in a shared calendar', () => {
		const { wrapper } = mountMenu({
			task: createTask({
				calendar: createCalendar({ isSharedWithMe: true }),
				class: 'PRIVATE',
			}),
		})

		expect(wrapper.find('.task-context-menu').exists()).toBe(false)
		wrapper.unmount()
	})

	it('asks the task row to open the subtask input', async () => {
		const { wrapper, actions } = mountMenu()
		await findButton(wrapper, 'Add subtask').trigger('click')

		expect(wrapper.emitted('addSubtask')).toHaveLength(1)
		expect(actions.togglePinned).not.toHaveBeenCalled()
		wrapper.unmount()
	})

	it('pins the task and closes the menu', async () => {
		const task = createTask()
		const { wrapper, actions } = mountMenu({ task })
		await findButton(wrapper, 'Pin').trigger('click')

		expect(actions.togglePinned).toHaveBeenCalledWith(expect.anything(), task)
		expect(wrapper.emitted('close')).toHaveLength(1)
		wrapper.unmount()
	})

	it('duplicates the task and closes the menu', async () => {
		const task = createTask()
		const { wrapper, actions } = mountMenu({ task })
		await findButton(wrapper, 'Duplicate task').trigger('click')

		expect(actions.duplicateTask).toHaveBeenCalledWith(expect.anything(), { task })
		expect(wrapper.emitted('close')).toHaveLength(1)
		wrapper.unmount()
	})

	it('schedules the task for deletion and closes the menu', async () => {
		const task = createTask()
		const { wrapper, actions } = mountMenu({ task })
		await findButton(wrapper, 'Delete task').trigger('click')

		expect(actions.scheduleTaskDeletion).toHaveBeenCalledWith(expect.anything(), task)
		expect(wrapper.emitted('close')).toHaveLength(1)
		wrapper.unmount()
	})

	it('closes the menu on Escape without closing the selection', () => {
		const { wrapper } = mountMenu()
		const listener = vi.fn()
		document.addEventListener('keydown', listener)
		const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
		document.body.dispatchEvent(event)

		expect(wrapper.emitted('close')).toHaveLength(1)
		expect(listener).not.toHaveBeenCalled()
		document.removeEventListener('keydown', listener)
		wrapper.unmount()
	})

	it('keeps the menu open on other keys', () => {
		const { wrapper } = mountMenu()
		document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

		expect(wrapper.emitted('close')).toBeUndefined()
		wrapper.unmount()
	})

	it('closes the menu when clicking outside', async () => {
		const { wrapper } = mountMenu()
		document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))

		expect(wrapper.emitted('close')).toHaveLength(1)
		wrapper.unmount()
	})

	it('closes the menu when requesting a context menu outside of it', () => {
		const { wrapper } = mountMenu()
		const taskRow = document.createElement('div')
		document.body.appendChild(taskRow)
		taskRow.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))

		expect(wrapper.emitted('close')).toHaveLength(1)
		wrapper.unmount()
	})

	it('keeps the menu open when the context menu targets the menu itself', () => {
		const { wrapper } = mountMenu()
		wrapper.element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))

		expect(wrapper.emitted('close')).toBeUndefined()
		wrapper.unmount()
	})

	it('opens at the given coordinates', () => {
		const { wrapper } = mountMenu({ x: 40, y: 60 })

		expect(wrapper.element.style.left).toBe('40px')
		expect(wrapper.element.style.top).toBe('60px')
		wrapper.unmount()
	})

	it('clamps the menu position to the viewport', async () => {
		const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
			width: 200,
			height: 150,
			left: 0,
			top: 0,
		})
		const { wrapper } = mountMenu({ x: 5000, y: 5000 })
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()

		expect(wrapper.element.style.left).toBe(`${window.innerWidth - 200 - 8}px`)
		expect(wrapper.element.style.top).toBe(`${window.innerHeight - 150 - 8}px`)
		rect.mockRestore()
		wrapper.unmount()
	})

	it('follows the coordinates when the menu is reopened on the same task', async () => {
		const { wrapper } = mountMenu({ x: 10, y: 20 })
		await wrapper.setProps({ x: 30, y: 50 })
		await wrapper.vm.$nextTick()
		await wrapper.vm.$nextTick()

		expect(wrapper.element.style.left).toBe('30px')
		expect(wrapper.element.style.top).toBe('50px')
		wrapper.unmount()
	})
})
