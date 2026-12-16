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
import router from '../../../../src/router.js'

import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

const mountTaskBody = (task, energyEnabled) => {
	store.commit('setSettings', {
		...store.state.settings.settings,
		energyEnabled,
	})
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

describe('TaskBody.vue - energy score', () => {
	const originalSettings = { ...store.state.settings.settings }
	const resetTask = (task, energyTime, energyComplexity) => {
		task.energyTime = energyTime
		task.energyComplexity = energyComplexity
	}

	afterEach(() => {
		store.commit('setSettings', originalSettings)
	})

	it('shows the averaged energy score when both criteria are rated and the feature is enabled', () => {
		const task = store.getters.getAllTasks.find(task => task.energy === 0 && !task.closed)
		resetTask(task, 4, 2)

		const wrapper = mountTaskBody(task, true)
		expect(wrapper.find('.energy-score').exists()).toBe(true)
		expect(wrapper.find('.energy-score__value').text()).toBe('3')

		resetTask(task, 0, 0)
	})

	it('does not show the energy score when only one criterion is rated', () => {
		const task = store.getters.getAllTasks.find(task => task.energy === 0 && !task.closed)
		resetTask(task, 4, 0)

		const wrapper = mountTaskBody(task, true)
		expect(wrapper.find('.energy-score').exists()).toBe(false)

		resetTask(task, 0, 0)
	})

	it('does not show the energy score when the feature is disabled', () => {
		const task = store.getters.getAllTasks.find(task => task.energy === 0 && !task.closed)
		resetTask(task, 4, 2)

		const wrapper = mountTaskBody(task, false)
		expect(wrapper.find('.energy-score').exists()).toBe(false)

		resetTask(task, 0, 0)
	})
})
