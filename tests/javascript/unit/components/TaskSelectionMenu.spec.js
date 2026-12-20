import TaskBulkTagDialog from '../../../../src/components/TaskBulk/TaskBulkTagDialog.vue'
import TaskSelectionMenu from '../../../../src/components/TaskSelectionMenu.vue'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { describe, expect, it, vi } from 'vitest'

const createCalendar = ({ id = 'calendar-1', readOnly = false, isSharedWithMe = false } = {}) => ({
	id,
	url: id,
	displayName: id,
	color: '#123456',
	owner: 'user',
	readOnly,
	isSharedWithMe,
})

const createTask = ({
	uid,
	calendar = createCalendar(),
	class: taskClass = 'PUBLIC',
	related = null,
	tags = [],
	priority = 0,
	pinned = false,
	completed = false,
	allDay = false,
} = {}) => ({
	uid,
	key: `${uid}~${calendar.id}`,
	summary: `Task ${uid}`,
	calendar,
	class: taskClass,
	related,
	tags,
	priority,
	pinned,
	completed,
	allDay,
})

const actionNames = [
	'duplicateTask',
	'moveTask',
	'scheduleTaskDeletion',
	'setDue',
	'setEnergy',
	'setPercentComplete',
	'setPriority',
	'setTags',
	'togglePinned',
]

const payloads = (spy) => spy.mock.calls.map(call => call[1])

const mountMenu = ({ tasks, calendars = [], tags = [], energyEnabled = true, provide = {} } = {}) => {
	const actions = Object.fromEntries(actionNames.map(name => [name, vi.fn()]))
	const store = createStore({
		state: {},
		getters: {
			getTaskByUid: () => (uid) => tasks.find(task => task.uid === uid) ?? null,
			tags: () => tags,
			getSortedWritableCalendars: () => calendars,
			energyEnabled: () => energyEnabled,
			allDay: () => true,
		},
		actions,
	})
	const wrapper = shallowMount(TaskSelectionMenu, {
		props: { tasks },
		global: {
			plugins: [store],
			provide,
			renderStubDefaultSlot: true,
		},
	})
	return { wrapper, actions }
}

describe('TaskSelectionMenu.vue', () => {
	'use strict'

	it('renders the count of the selected tasks', () => {
		const tasks = [
			createTask({ uid: 'a' }),
			createTask({ uid: 'b' }),
			createTask({ uid: 'c' }),
		]
		const { wrapper } = mountMenu({ tasks })

		expect(wrapper.find('[data-tasks-selection-menu]').exists()).toBe(true)
		expect(wrapper.find('.task-selection-menu__count').text()).toBe('3 tasks selected')
		wrapper.unmount()
	})

	it('disables the actions when no selected task is editable', async () => {
		const locked = createTask({
			uid: 'locked',
			calendar: createCalendar({ id: 'locked', readOnly: true }),
		})
		const { wrapper, actions } = mountMenu({ tasks: [locked] })

		expect(wrapper.vm.hasTargets).toBe(false)

		await wrapper.vm.toggleComplete()
		expect(actions.setPercentComplete).not.toHaveBeenCalled()
		wrapper.unmount()
	})

	it('completes the open selected tasks', async () => {
		const open = createTask({ uid: 'open' })
		const done = createTask({ uid: 'done', completed: true })
		const { wrapper, actions } = mountMenu({ tasks: [open, done] })

		expect(wrapper.vm.completeLabel).toBe('Complete tasks')
		await wrapper.vm.toggleComplete()

		expect(payloads(actions.setPercentComplete)).toEqual([{ task: open, complete: 100, notify: true }])
		expect(wrapper.emitted('clearSelection')).toHaveLength(1)
		wrapper.unmount()
	})

	it('completes multiple selected tasks with a single completion notification', async () => {
		const a = createTask({ uid: 'a' })
		const b = createTask({ uid: 'b' })
		const c = createTask({ uid: 'c' })
		const { wrapper, actions } = mountMenu({ tasks: [a, b, c] })

		await wrapper.vm.toggleComplete()

		expect(payloads(actions.setPercentComplete)).toEqual([
			{ task: a, complete: 100, notify: true },
			{ task: b, complete: 100, notify: false },
			{ task: c, complete: 100, notify: false },
		])
		wrapper.unmount()
	})

	it('reopens the selected tasks when all are completed', async () => {
		const a = createTask({ uid: 'a', completed: true })
		const b = createTask({ uid: 'b', completed: true })
		const { wrapper, actions } = mountMenu({ tasks: [a, b] })

		expect(wrapper.vm.completeLabel).toBe('Reopen tasks')
		await wrapper.vm.toggleComplete()

		expect(payloads(actions.setPercentComplete)).toEqual([
			{ task: a, complete: 0, reopenSubtasks: true },
			{ task: b, complete: 0, reopenSubtasks: true },
		])
		wrapper.unmount()
	})

	it('marks the selected tasks as important', async () => {
		const normal = createTask({ uid: 'normal' })
		const important = createTask({ uid: 'important', priority: 2 })
		const { wrapper, actions } = mountMenu({ tasks: [normal, important] })

		expect(wrapper.vm.importantLabel).toBe('Mark as important')
		await wrapper.vm.toggleImportant()

		expect(payloads(actions.setPriority)).toEqual([{ task: normal, priority: 1 }])
		wrapper.unmount()
	})

	it('removes the importance when all selected tasks are important', async () => {
		const a = createTask({ uid: 'a', priority: 1 })
		const b = createTask({ uid: 'b', priority: 3 })
		const { wrapper, actions } = mountMenu({ tasks: [a, b] })

		expect(wrapper.vm.importantLabel).toBe('Remove importance')
		await wrapper.vm.toggleImportant()

		expect(payloads(actions.setPriority)).toEqual([
			{ task: a, priority: 0 },
			{ task: b, priority: 0 },
		])
		wrapper.unmount()
	})

	it('pins the unpinned selected tasks', async () => {
		const pinned = createTask({ uid: 'pinned', pinned: true })
		const open = createTask({ uid: 'open' })
		const { wrapper, actions } = mountMenu({ tasks: [pinned, open] })

		expect(wrapper.vm.pinnedLabel).toBe('Pin tasks')
		await wrapper.vm.togglePinnedTasks()

		expect(payloads(actions.togglePinned)).toEqual([open])
		wrapper.unmount()
	})

	it('unpins the selected tasks when all are pinned', async () => {
		const pinned = createTask({ uid: 'pinned', pinned: true })
		const { wrapper, actions } = mountMenu({ tasks: [pinned] })

		expect(wrapper.vm.pinnedLabel).toBe('Unpin tasks')
		await wrapper.vm.togglePinnedTasks()

		expect(payloads(actions.togglePinned)).toEqual([pinned])
		wrapper.unmount()
	})

	it('removes the due date of the selected tasks', async () => {
		const task = createTask({ uid: 'a', allDay: true })
		const { wrapper, actions } = mountMenu({ tasks: [task] })

		await wrapper.vm.removeDueDate()

		expect(payloads(actions.setDue)).toEqual([{ task, due: null, allDay: true }])
		wrapper.unmount()
	})

	it('duplicates only the root tasks of the selection', async () => {
		const parent = createTask({ uid: 'parent' })
		const child = createTask({ uid: 'child', related: 'parent' })
		const { wrapper, actions } = mountMenu({ tasks: [parent, child] })

		await wrapper.vm.duplicateTasks()

		expect(payloads(actions.duplicateTask)).toEqual([{ task: parent }])
		wrapper.unmount()
	})

	it('schedules the root tasks for deletion', async () => {
		const parent = createTask({ uid: 'parent' })
		const child = createTask({ uid: 'child', related: 'parent' })
		const { wrapper, actions } = mountMenu({ tasks: [parent, child] })

		await wrapper.vm.scheduleDeletion()

		expect(payloads(actions.scheduleTaskDeletion)).toEqual([parent])
		expect(wrapper.emitted('clearSelection')).toHaveLength(1)
		wrapper.unmount()
	})

	it('applies the due date to the editable tasks', async () => {
		const editable = createTask({ uid: 'editable' })
		const locked = createTask({
			uid: 'locked',
			calendar: createCalendar({ id: 'locked', readOnly: true }),
		})
		const { wrapper, actions } = mountMenu({ tasks: [editable, locked] })
		const date = new Date(2019, 4, 20, 14, 30)

		await wrapper.vm.applyDueDate({ date, allDay: false })

		const calls = payloads(actions.setDue)
		expect(calls).toHaveLength(1)
		expect(calls[0].task).toEqual(editable)
		expect(calls[0].allDay).toBe(false)
		expect(calls[0].due.format('YYYY-MM-DD HH:mm')).toBe('2019-05-20 14:30')
		wrapper.unmount()
	})

	it('adds tags without duplicates', async () => {
		const a = createTask({ uid: 'a', tags: ['home'] })
		const b = createTask({ uid: 'b', tags: ['work'] })
		const { wrapper, actions } = mountMenu({ tasks: [a, b] })

		await wrapper.vm.applyTags({ tags: ['home', 'urgent'], mode: 'add' })

		expect(payloads(actions.setTags)).toEqual([
			{ task: a, tags: ['home', 'urgent'] },
			{ task: b, tags: ['work', 'home', 'urgent'] },
		])
		wrapper.unmount()
	})

	it('removes tags from the selected tasks', async () => {
		const a = createTask({ uid: 'a', tags: ['home', 'urgent'] })
		const { wrapper, actions } = mountMenu({ tasks: [a] })

		await wrapper.vm.applyTags({ tags: ['urgent'], mode: 'remove' })

		expect(payloads(actions.setTags)).toEqual([{ task: a, tags: ['home'] }])
		wrapper.unmount()
	})

	it('skips tasks whose tags do not change', async () => {
		const a = createTask({ uid: 'a', tags: ['home'] })
		const { wrapper, actions } = mountMenu({ tasks: [a] })

		await wrapper.vm.applyTags({ tags: ['home'], mode: 'add' })

		expect(actions.setTags).not.toHaveBeenCalled()
		expect(wrapper.emitted('clearSelection')).toHaveLength(1)
		wrapper.unmount()
	})

	it('moves the editable root tasks to the target list', async () => {
		const source = createCalendar({ id: 'source' })
		const target = createCalendar({ id: 'target' })
		const inSource = createTask({ uid: 'a', calendar: source })
		const alreadyThere = createTask({ uid: 'b', calendar: target })
		const locked = createTask({
			uid: 'locked',
			calendar: createCalendar({ id: 'locked', readOnly: true }),
		})
		const { wrapper, actions } = mountMenu({
			tasks: [inSource, alreadyThere, locked],
			calendars: [source, target],
		})

		await wrapper.vm.applyMove(target)

		expect(payloads(actions.moveTask)).toEqual([{ task: inSource, calendar: target }])
		wrapper.unmount()
	})

	it('ignores a missing target list', async () => {
		const a = createTask({ uid: 'a' })
		const { wrapper, actions } = mountMenu({ tasks: [a] })

		await wrapper.vm.applyMove(null)

		expect(actions.moveTask).not.toHaveBeenCalled()
		wrapper.unmount()
	})

	it('sets the effort ratings of the selected tasks', async () => {
		const a = createTask({ uid: 'a' })
		const { wrapper, actions } = mountMenu({ tasks: [a] })

		await wrapper.vm.applyEnergy({ time: 3, complexity: 5 })

		expect(payloads(actions.setEnergy)).toEqual([{ task: a, time: 3, complexity: 5 }])
		wrapper.unmount()
	})

	it('does nothing when no effort rating changed', async () => {
		const a = createTask({ uid: 'a' })
		const { wrapper, actions } = mountMenu({ tasks: [a] })

		await wrapper.vm.applyEnergy({})

		expect(actions.setEnergy).not.toHaveBeenCalled()
		wrapper.unmount()
	})

	it('shows the effort action only when energy management is enabled', () => {
		const a = createTask({ uid: 'a' })
		const enabled = mountMenu({ tasks: [a], energyEnabled: true })
		expect(enabled.wrapper.text()).toContain('Set effort level')
		enabled.wrapper.unmount()

		const disabled = mountMenu({ tasks: [a], energyEnabled: false })
		expect(disabled.wrapper.text()).not.toContain('Set effort level')
		disabled.wrapper.unmount()
	})

	it('clears the selection through the injected list even after unmounting', async () => {
		const clearSelection = vi.fn()
		const a = createTask({ uid: 'a' })
		const b = createTask({ uid: 'b' })
		const { wrapper, actions } = mountMenu({
			tasks: [a, b],
			provide: {
				taskDragSelection: { clearSelection },
			},
		})
		// The list can remove the selection while the action is still running,
		// which unmounts the menu. The selection has to be cleared nevertheless.
		actions.setPercentComplete.mockImplementation(() => {
			wrapper.unmount()
		})

		await wrapper.vm.toggleComplete()

		expect(clearSelection).toHaveBeenCalledTimes(1)
	})

	it('opens a dialog and clears the selection after applying it', async () => {
		const a = createTask({ uid: 'a' })
		const target = createCalendar({ id: 'target' })
		const { wrapper, actions } = mountMenu({ tasks: [a], calendars: [target] })

		expect(wrapper.findComponent(TaskBulkTagDialog).exists()).toBe(false)
		wrapper.vm.openDialog('tags')
		await wrapper.vm.$nextTick()
		expect(wrapper.vm.activeDialog).toBe('tags')
		expect(wrapper.findComponent(TaskBulkTagDialog).exists()).toBe(true)

		await wrapper.vm.applyTagsAndClose({ tags: ['urgent'], mode: 'add' })
		expect(wrapper.vm.activeDialog).toBe(null)
		expect(payloads(actions.setTags)).toEqual([{ task: a, tags: ['urgent'] }])

		wrapper.vm.openDialog('move')
		await wrapper.vm.applyMoveAndClose(target)
		expect(wrapper.vm.activeDialog).toBe(null)
		expect(payloads(actions.moveTask)).toEqual([{ task: a, calendar: target }])
		wrapper.unmount()
	})
})
