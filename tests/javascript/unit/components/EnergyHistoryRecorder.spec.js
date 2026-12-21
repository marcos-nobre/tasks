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

import EnergyHistoryRecorder from '../../../../src/components/EnergyHistoryRecorder.vue'
import { ENERGY_HISTORY_STORAGE_KEY } from '../../../../src/utils/energyHistory.js'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const createTestStore = ({ energyEnabled = true, energyToday = 5, tasks = [{ key: 'a' }] } = {}) => createStore({
	state: { energyEnabled, energyToday, energyTodayTasks: tasks },
	getters: {
		energyEnabled: state => state.energyEnabled,
		energyToday: state => state.energyToday,
		energyTodayTasks: state => state.energyTodayTasks,
	},
	mutations: {
		setEnergyToday(state, value) {
			state.energyToday = value
		},
	},
})

describe('EnergyHistoryRecorder.vue', () => {
	beforeEach(() => {
		localStorage.clear()
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('records the current day after the throttle when enabled', () => {
		const store = createTestStore()
		const wrapper = shallowMount(EnergyHistoryRecorder, {
			global: { plugins: [store] },
		})
		vi.advanceTimersByTime(5000)
		const stored = JSON.parse(localStorage.getItem(ENERGY_HISTORY_STORAGE_KEY))
		expect(stored).toEqual([
			{ date: '2019-01-01', consumed: 5, completedCount: 1 },
		])
		wrapper.unmount()
	})

	it('ignores changes when energy management is disabled', () => {
		const store = createTestStore({ energyEnabled: false })
		const wrapper = shallowMount(EnergyHistoryRecorder, {
			global: { plugins: [store] },
		})
		store.commit('setEnergyToday', 8)
		vi.advanceTimersByTime(5000)
		expect(localStorage.getItem(ENERGY_HISTORY_STORAGE_KEY)).toBe(null)
		wrapper.unmount()
	})
})
