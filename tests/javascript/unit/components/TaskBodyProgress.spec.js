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
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 */

import TaskBody from '../../../../src/components/TaskBody.vue'
import Task from '../../../../src/models/task.js'
import router from '../../../../src/router.js'
import { loadICS } from '../../../assets/loadAsset.js'
import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountTaskBody = (task) => {
	return shallowMount(TaskBody, {
		props: { task },
		global: {
			plugins: [store, router],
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

const createTask = (complete) => {
	const calendar = store.getters.getCalendarById('calendar-1')
	const task = new Task(loadICS('vcalendars/calendar1/vcalendar-vtodo1'), calendar)
	if (complete > 0) {
		task.complete = complete
	}
	return task
}

describe('TaskBody.vue - progress percentage', () => {
	it('shows the progress circle with the percentage next to it', () => {
		const wrapper = mountTaskBody(createTask(50))

		expect(wrapper.find('.task-progress').exists()).toBe(true)
		expect(wrapper.find('.task-progress__value').text()).toBe('50%')
		expect(wrapper.findComponent({ name: 'NcProgressBar' }).exists()).toBe(true)
	})

	it('shows 99% for a task derived from subtasks', () => {
		const wrapper = mountTaskBody(createTask(99))

		expect(wrapper.find('.task-progress__value').text()).toBe('99%')
	})

	it('hides the progress when no progress is recorded', () => {
		const wrapper = mountTaskBody(createTask(0))

		expect(wrapper.find('.task-progress').exists()).toBe(false)
		expect(wrapper.find('.task-progress__value').exists()).toBe(false)
	})
})
