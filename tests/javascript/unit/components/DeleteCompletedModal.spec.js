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
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 */

import DeleteCompletedModal from '../../../../src/components/DeleteCompletedModal.vue'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { describe, expect, it, vi } from 'vitest'

describe('DeleteCompletedModal.vue', () => {
	'use strict'

	const mountModal = (tasks) => {
		const deleteTask = vi.fn(async () => {})
		const store = createStore({
			getters: {
				findClosedRootTasks: () => (calendarTasks) => Object.values(calendarTasks).filter(task => task.closed),
				getCalendarCountClosed: () => () => 0,
			},
			actions: {
				deleteTask,
			},
		})
		const wrapper = shallowMount(DeleteCompletedModal, {
			props: {
				calendar: {
					displayName: 'Tasks',
					loadedCompleted: true,
					tasks,
				},
			},
			global: {
				plugins: [store],
			},
		})
		return { wrapper, deleteTask }
	}

	it('notifies the deletion sound once for the whole bulk action', async () => {
		const first = { uri: 'first.ics', closed: true, subTasks: {} }
		const second = { uri: 'second.ics', closed: true, subTasks: {} }
		const { wrapper, deleteTask } = mountModal({ first, second })

		await wrapper.vm.deleteCompletedTasks()

		expect(deleteTask.mock.calls.map(([, payload]) => payload)).toEqual([
			{ task: first, dav: true, notify: true },
			{ task: second, dav: true, notify: false },
		])
		wrapper.unmount()
	})
})
