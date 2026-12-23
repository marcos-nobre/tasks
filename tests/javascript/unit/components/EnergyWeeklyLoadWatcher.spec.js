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
 */

import EnergyWeeklyLoadWatcher from '../../../../src/components/EnergyWeeklyLoadWatcher.vue'
import {
	ENERGY_WEEKLY_ALERT_STORAGE_KEY,
	getWeeklyAlertKey,
} from '../../../../src/utils/energyHistory.js'

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

const heavyHistory = [
	{ date: '2018-12-26', consumed: 13, completedCount: 1 },
	{ date: '2018-12-27', consumed: 13, completedCount: 1 },
	{ date: '2018-12-28', consumed: 13, completedCount: 1 },
	{ date: '2018-12-29', consumed: 13, completedCount: 1 },
	{ date: '2018-12-30', consumed: 13, completedCount: 1 },
	{ date: '2018-12-31', consumed: 13, completedCount: 1 },
]

const createTestStore = ({
	energyEnabled = true,
	energyHistoryStatus = 'ready',
	energyHistory = [],
	dailyEnergy = 15,
} = {}) => createStore({
	state: { energyEnabled, energyHistoryStatus, energyHistory, dailyEnergy },
	getters: {
		energyEnabled: state => state.energyEnabled,
		energyHistoryStatus: state => state.energyHistoryStatus,
		energyHistory: state => state.energyHistory,
		dailyEnergy: state => state.dailyEnergy,
	},
	mutations: {
		setEnergyHistoryStatus(state, status) {
			state.energyHistoryStatus = status
		},
	},
})

describe('EnergyWeeklyLoadWatcher.vue', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('emits the weekly load alert once per week when the history is high', () => {
		const events = []
		const handler = payload => events.push(payload)
		subscribe('tasks:energy:weekly-load', handler)
		try {
			const store = createTestStore({ energyHistory: heavyHistory })
			const wrapper = shallowMount(EnergyWeeklyLoadWatcher, {
				global: { plugins: [store] },
			})
			expect(events).toEqual([{ total: 78, limit: 15 }])
			expect(localStorage.getItem(ENERGY_WEEKLY_ALERT_STORAGE_KEY)).toBe(getWeeklyAlertKey())

			wrapper.unmount()
			const secondWrapper = shallowMount(EnergyWeeklyLoadWatcher, {
				global: { plugins: [store] },
			})
			expect(events).toHaveLength(1)
			secondWrapper.unmount()
		} finally {
			unsubscribe('tasks:energy:weekly-load', handler)
		}
	})

	it('does not emit while the history is not ready or energy is disabled', () => {
		const events = []
		const handler = payload => events.push(payload)
		subscribe('tasks:energy:weekly-load', handler)
		try {
			const loadingStore = createTestStore({
				energyHistory: heavyHistory,
				energyHistoryStatus: 'loading',
			})
			const loadingWrapper = shallowMount(EnergyWeeklyLoadWatcher, {
				global: { plugins: [loadingStore] },
			})
			expect(events).toHaveLength(0)
			loadingWrapper.unmount()

			const disabledStore = createTestStore({
				energyHistory: heavyHistory,
				energyEnabled: false,
			})
			const disabledWrapper = shallowMount(EnergyWeeklyLoadWatcher, {
				global: { plugins: [disabledStore] },
			})
			expect(events).toHaveLength(0)
			disabledWrapper.unmount()
		} finally {
			unsubscribe('tasks:energy:weekly-load', handler)
		}
	})

	it('emits when the history becomes ready', async () => {
		const events = []
		const handler = payload => events.push(payload)
		subscribe('tasks:energy:weekly-load', handler)
		try {
			const store = createTestStore({
				energyHistory: heavyHistory,
				energyHistoryStatus: 'loading',
			})
			const wrapper = shallowMount(EnergyWeeklyLoadWatcher, {
				global: { plugins: [store] },
			})
			expect(events).toHaveLength(0)

			store.commit('setEnergyHistoryStatus', 'ready')
			await nextTick()

			expect(events).toEqual([{ total: 78, limit: 15 }])
			wrapper.unmount()
		} finally {
			unsubscribe('tasks:energy:weekly-load', handler)
		}
	})
})
