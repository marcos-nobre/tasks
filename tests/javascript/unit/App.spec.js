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
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 */

import App from '../../../src/App.vue'
import { getCompletedSince } from '../../../src/utils/completedTasks.js'

import moment from '@nextcloud/moment'
import { describe, expect, it, vi } from 'vitest'

const createFakeStore = ({ energyEnabled, loadCompletedOnStart, completedMonths = 3, completedResults = null }) => {
	let completedCall = 0
	return {
		getters: {
			energyEnabled,
			loadCompletedOnStart,
			completedMonths,
		},
		commit: vi.fn(),
		dispatch: vi.fn(async (type, payload) => {
			if (payload?.completed) {
				const result = completedResults ? completedResults[completedCall] : []
				completedCall++
				return result
			}
			return []
		}),
	}
}

const createFakeThis = (store, calendars = [{ id: 'calendar-1' }]) => ({
	calendars,
	$store: store,
	loading: true,
})

const completedCalls = (store) => {
	return store.dispatch.mock.calls.filter(([type, payload]) => {
		return type === 'getTasksFromCalendar' && payload?.completed === true
	})
}

describe('App.vue - fetchTasks', () => {
	it('loads the configured completed period for energy when auto-load is off', async () => {
		const store = createFakeStore({ energyEnabled: true, loadCompletedOnStart: false, completedMonths: 3 })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		const calls = completedCalls(store)
		expect(calls).toHaveLength(1)
		expect(calls[0][1].completedSince).toBe(getCompletedSince(3))
		expect(calls[0][1].completedSince).toBe(moment.utc().subtract(3, 'months').format('YYYYMMDDTHHmmss[Z]'))
		expect(store.commit.mock.calls.map(([type]) => type)).toContain('setEnergyHistoryStatus')
		expect(store.commit).toHaveBeenCalledWith('setEnergyHistoryStatus', 'loading')
		expect(store.commit).toHaveBeenLastCalledWith('setEnergyHistoryStatus', 'ready')
		expect(fakeThis.loading).toBe(false)
	})

	it('loads all completed tasks when the configured period is all', async () => {
		const store = createFakeStore({ energyEnabled: true, loadCompletedOnStart: false, completedMonths: 0 })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		const calls = completedCalls(store)
		expect(calls).toHaveLength(1)
		expect(calls[0][1].completedSince).toBeNull()
		expect(store.commit).toHaveBeenLastCalledWith('setEnergyHistoryStatus', 'ready')
	})

	it('does not load completed tasks when energy and auto-load are off', async () => {
		const store = createFakeStore({ energyEnabled: false, loadCompletedOnStart: false })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		expect(completedCalls(store)).toHaveLength(0)
		expect(store.commit).toHaveBeenCalledWith('setEnergyHistoryStatus', 'idle')
		expect(fakeThis.loading).toBe(false)
	})

	it('keeps loading the configured completed period when auto-load is on', async () => {
		const store = createFakeStore({ energyEnabled: true, loadCompletedOnStart: true, completedMonths: 6 })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		const calls = completedCalls(store)
		expect(calls).toHaveLength(1)
		const expected = moment.utc().subtract(6, 'months').format('YYYYMMDDTHHmmss[Z]')
		expect(calls[0][1].completedSince).toBe(expected)
		expect(store.commit).toHaveBeenLastCalledWith('setEnergyHistoryStatus', 'ready')
		expect(fakeThis.loading).toBe(false)
	})

	it('marks the energy history as failed when a completed query fails', async () => {
		const store = createFakeStore({
			energyEnabled: true,
			loadCompletedOnStart: false,
			completedResults: [[]],
		})
		const fakeThis = createFakeThis(store, [{ id: 'calendar-1' }, { id: 'calendar-2' }])

		await App.methods.fetchTasks.call(fakeThis)

		expect(store.commit).toHaveBeenLastCalledWith('setEnergyHistoryStatus', 'error')
		expect(fakeThis.loading).toBe(false)
	})
})
