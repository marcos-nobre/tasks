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
 *
 */

import App from '../../../src/App.vue'
import { getTodayCompletedSince } from '../../../src/utils/completedTasks.js'

import moment from '@nextcloud/moment'
import { describe, expect, it, vi } from 'vitest'

const createFakeStore = ({ energyEnabled, loadCompletedOnStart, completedMonths = 3 }) => ({
	getters: {
		energyEnabled,
		loadCompletedOnStart,
		completedMonths,
	},
	dispatch: vi.fn(async () => {}),
})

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
	it('loads today\'s completed tasks when energy is enabled and auto-load is off', async () => {
		const store = createFakeStore({ energyEnabled: true, loadCompletedOnStart: false })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		const calls = completedCalls(store)
		expect(calls).toHaveLength(1)
		expect(calls[0][1].completedSince).toBe(getTodayCompletedSince())
		expect(calls[0][1].completedSince).toBe(moment().startOf('day').utc().format('YYYYMMDDTHHmmss[Z]'))
		expect(fakeThis.loading).toBe(false)
	})

	it('does not load completed tasks when energy and auto-load are off', async () => {
		const store = createFakeStore({ energyEnabled: false, loadCompletedOnStart: false })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		expect(completedCalls(store)).toHaveLength(0)
		expect(fakeThis.loading).toBe(false)
	})

	it('keeps loading the configured completed period when auto-load is on', async () => {
		const store = createFakeStore({ energyEnabled: true, loadCompletedOnStart: true, completedMonths: 3 })
		const fakeThis = createFakeThis(store)

		await App.methods.fetchTasks.call(fakeThis)

		const calls = completedCalls(store)
		expect(calls).toHaveLength(1)
		const expected = moment.utc().subtract(3, 'months').format('YYYYMMDDTHHmmss[Z]')
		expect(calls[0][1].completedSince).toBe(expected)
		expect(fakeThis.loading).toBe(false)
	})
})
