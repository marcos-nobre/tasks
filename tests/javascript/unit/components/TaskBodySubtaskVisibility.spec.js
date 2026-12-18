import TaskBody from '../../../../src/components/TaskBody.vue'
import Task from '../../../../src/models/task.js'
import { loadICS } from '../../../assets/loadAsset.js'
import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

const createTaskWithSubtasks = () => {
	const calendar = store.getters.getCalendarById('calendar-1')
	const task = new Task(loadICS('vcalendars/vcalendar-subtask-parent'), calendar)
	task.subTasks = {
		open: { key: 'open', uid: 'open', closed: false },
		done: { key: 'done', uid: 'done', closed: true },
	}
	return task
}

const mountTaskBody = (task) => shallowMount(TaskBody, {
	props: { task },
	global: {
		plugins: [store],
		mocks: {
			$route: { params: { collectionId: 'all' } },
		},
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
		if (!store.state.tasks.showUncompletedSubtasks) {
			store.commit('toggleShowUncompletedSubtasks')
		}
	})

	afterEach(() => {
		if (!store.state.tasks.showCompletedSubtasks) {
			store.commit('toggleShowCompletedSubtasks')
		}
		if (!store.state.tasks.showUncompletedSubtasks) {
			store.commit('toggleShowUncompletedSubtasks')
		}
	})

	it('hides completed and uncompleted subtasks according to the toggles', async () => {
		const wrapper = mountTaskBody(createTaskWithSubtasks())

		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['open', 'done'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(false)

		store.commit('toggleShowCompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['open'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)

		store.commit('toggleShowUncompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasks).toEqual([])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)

		store.commit('toggleShowCompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['done'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)

		store.commit('toggleShowUncompletedSubtasks')
		await nextTick()
		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['open', 'done'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(false)
	})

	it('keeps the per-task completed subtask setting', () => {
		const task = createTaskWithSubtasks()
		task.hideCompletedSubtasks = true
		const wrapper = mountTaskBody(task)

		expect(wrapper.vm.filteredSubtasks.map(subTask => subTask.key)).toEqual(['open'])
		expect(wrapper.vm.hasHiddenSubtasks).toBe(true)
	})
})
