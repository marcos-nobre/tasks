import TaskBody from '../../../../src/components/TaskBody.vue'
import Task from '../../../../src/models/task.js'
import { loadICS } from '../../../assets/loadAsset.js'
import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'

const createTaskWithSubtasks = () => {
	const calendar = store.getters.getCalendarById('calendar-1')
	const task = new Task(loadICS('vcalendars/vcalendar-subtask-parent'), calendar)
	task.subTasks = {
		open: { key: 'open', uid: 'open', uri: 'open.ics', closed: false, subTasks: {} },
		done: { key: 'done', uid: 'done', uri: 'done.ics', closed: true, subTasks: {} },
	}
	return task
}

const mountTaskBody = (task, $route = { params: { collectionId: 'all' } }) => shallowMount(TaskBody, {
	props: { task },
	global: {
		plugins: [store],
		mocks: { $route },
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

describe('TaskBody.vue - global subtask visibility', () => {
	'use strict'

	beforeEach(() => {
		if (!store.state.tasks.showCompletedSubtasks) {
			store.commit('toggleShowCompletedSubtasks')
		}
		if (!store.state.tasks.showAllSubtasks) {
			store.commit('toggleShowAllSubtasks')
		}
	})

	afterEach(() => {
		if (!store.state.tasks.showCompletedSubtasks) {
			store.commit('toggleShowCompletedSubtasks')
		}
		if (!store.state.tasks.showAllSubtasks) {
			store.commit('toggleShowAllSubtasks')
		}
	})

	it('hides completed subtasks and all subtasks according to the toggles', async () => {
		const wrapper = mountTaskBody(createTaskWithSubtasks())

		expect(wrapper.vm.filteredSubtasksShown.map(subTask => subTask.key)).toEqual(['open', 'done'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(false)

		store.commit('toggleShowCompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown.map(subTask => subTask.key)).toEqual(['open'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)

		store.commit('toggleShowAllSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown).toEqual([])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)

		store.commit('toggleShowCompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown).toEqual([])

		store.commit('toggleShowAllSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown.map(subTask => subTask.key)).toEqual(['open', 'done'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(false)
	})

	it('shows hidden subtasks while the task is open and hides them again for another task', async () => {
		const task = createTaskWithSubtasks()
		const route = reactive({ params: { collectionId: 'all', taskId: undefined, collectionParam: undefined } })
		const wrapper = mountTaskBody(task, route)

		store.commit('toggleShowAllSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown).toEqual([])

		route.params.taskId = task.uri
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown.map(subTask => subTask.key)).toEqual(['open', 'done'])

		route.params.taskId = 'another-task.ics'
		await nextTick()
		expect(wrapper.vm.filteredSubtasksShown).toEqual([])
	})

	it('keeps the per-task completed subtask setting', () => {
		const task = createTaskWithSubtasks()
		task.hideCompletedSubtasks = true
		const wrapper = mountTaskBody(task)

		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['open'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)
	})
})
