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

import {
	COMPLETED_MONTHS_OPTIONS,
	DEFAULT_COMPLETED_MONTHS,
	getCompletedSince,
	getTodayCompletedSince,
	normalizeCompletedMonths,
	shouldLoadTodayCompletedTasks,
} from '../../../../src/utils/completedTasks.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

describe('utils/completedTasks', () => {
	it('normalizes supported periods and rejects invalid values', () => {
		COMPLETED_MONTHS_OPTIONS.forEach(months => {
			expect(normalizeCompletedMonths(months)).toBe(months)
			expect(normalizeCompletedMonths(String(months))).toBe(months)
		})
		expect(normalizeCompletedMonths(2)).toBe(DEFAULT_COMPLETED_MONTHS)
		expect(normalizeCompletedMonths(null)).toBe(DEFAULT_COMPLETED_MONTHS)
		expect(normalizeCompletedMonths('foo')).toBe(DEFAULT_COMPLETED_MONTHS)
	})

	it('returns null when all completed tasks should be loaded', () => {
		expect(getCompletedSince(0)).toBeNull()
		expect(getCompletedSince('0')).toBeNull()
	})

	it('returns a CalDAV UTC start date for the selected period', () => {
		[1, 3, 6, 12].forEach(months => {
			const expected = moment.utc().subtract(months, 'months').format('YYYYMMDDTHHmmss[Z]')
			expect(getCompletedSince(months)).toBe(expected)
			expect(getCompletedSince(months)).toMatch(/^\d{8}T\d{6}Z$/)
		})
	})

	it('loads today\'s completed tasks only for the energy feature without auto-load', () => {
		expect(shouldLoadTodayCompletedTasks(true, false)).toBe(true)
		expect(shouldLoadTodayCompletedTasks(true, true)).toBe(false)
		expect(shouldLoadTodayCompletedTasks(false, false)).toBe(false)
		expect(shouldLoadTodayCompletedTasks(false, true)).toBe(false)
	})

	it('returns the UTC start of the local day for today\'s completed tasks', () => {
		const expected = moment().startOf('day').utc().format('YYYYMMDDTHHmmss[Z]')
		expect(getTodayCompletedSince()).toBe(expected)
		expect(getTodayCompletedSince()).toMatch(/^\d{8}T\d{6}Z$/)
		expect(moment.utc(getTodayCompletedSince(), 'YYYYMMDDTHHmmss[Z]').valueOf())
			.toBe(moment().startOf('day').valueOf())
	})
})
