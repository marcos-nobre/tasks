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

import { findVTODObyState } from '../../../../src/store/cdav-requests.js'

import { describe, expect, it, vi } from 'vitest'

const createCalendar = () => ({
	dav: {
		calendarQuery: vi.fn(async () => []),
	},
})

const getVTODOFilter = (calendar) => {
	const filters = calendar.dav.calendarQuery.mock.calls[0][0]
	return filters[0].children[0]
}

describe('store/cdav-requests - findVTODObyState', () => {
	it('requests uncompleted tasks with is-not-defined when completed is false', async () => {
		const calendar = createCalendar()

		await findVTODObyState(calendar, false, null)

		const vtodoFilter = getVTODOFilter(calendar)
		const completedFilter = vtodoFilter.children[0]
		expect(completedFilter.attributes).toEqual([['name', 'completed']])
		expect(completedFilter.children).toHaveLength(1)
		expect(completedFilter.children[0].name[1]).toBe('is-not-defined')
	})

	it('requests all completed tasks without time-range by default', async () => {
		const calendar = createCalendar()

		await findVTODObyState(calendar, true, null)

		const completedFilter = getVTODOFilter(calendar).children[0]
		expect(completedFilter.children).toBeUndefined()
	})

	it('adds a completed time-range filter when completedSince is given', async () => {
		const calendar = createCalendar()

		await findVTODObyState(calendar, true, null, '20181001T123456Z')

		const completedFilter = getVTODOFilter(calendar).children[0]
		expect(completedFilter.attributes).toEqual([['name', 'completed']])
		expect(completedFilter.children).toHaveLength(1)
		expect(completedFilter.children[0].name[1]).toBe('time-range')
		expect(completedFilter.children[0].attributes).toEqual([['start', '20181001T123456Z']])
	})

	it('does not combine the time-range with a related-to filter', async () => {
		const calendar = createCalendar()

		await findVTODObyState(calendar, true, 'parent-uid', '20181001T123456Z')

		const vtodoFilter = getVTODOFilter(calendar)
		expect(vtodoFilter.children[0].children).toBeUndefined()
		expect(vtodoFilter.children[1].attributes).toEqual([['name', 'related-to']])
	})
})
