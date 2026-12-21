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

import {
	ENERGY_HISTORY_STORAGE_KEY,
	MAX_HISTORY_DAYS,
	getEnergyHistory,
	recordEnergyDay,
	summarizeWeek,
} from '../../../../src/utils/energyHistory.js'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('utils/energyHistory - storage', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	it('records and replaces the snapshot of a day', () => {
		recordEnergyDay({ date: '2019-01-01', consumed: 5, completedCount: 2 })
		recordEnergyDay({ date: '2019-01-01', consumed: 8, completedCount: 3 })
		expect(getEnergyHistory()).toEqual([
			{ date: '2019-01-01', consumed: 8, completedCount: 3 },
		])
	})

	it('filters the history by the requested number of days', () => {
		recordEnergyDay({ date: '2018-12-26', consumed: 2, completedCount: 1 })
		recordEnergyDay({ date: '2019-01-01', consumed: 4, completedCount: 2 })
		expect(getEnergyHistory(7).map(entry => entry.date)).toEqual(['2018-12-26', '2019-01-01'])
		expect(getEnergyHistory(3).map(entry => entry.date)).toEqual(['2019-01-01'])
	})

	it('keeps at most the last 56 days', () => {
		for (let offset = 59; offset >= 0; offset--) {
			const date = new Date(Date.UTC(2019, 0, 1) - offset * 86400000).toISOString().slice(0, 10)
			recordEnergyDay({ date, consumed: 1, completedCount: 1 })
		}
		const history = getEnergyHistory()
		expect(history).toHaveLength(MAX_HISTORY_DAYS)
		expect(history[history.length - 1].date).toBe('2019-01-01')
	})

	it('ignores corrupt storage and storage errors', () => {
		localStorage.setItem(ENERGY_HISTORY_STORAGE_KEY, 'not-json')
		expect(getEnergyHistory()).toEqual([])
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
		expect(getEnergyHistory()).toEqual([])
		expect(() => recordEnergyDay({ date: '2019-01-01', consumed: 3, completedCount: 1 })).not.toThrow()
	})
})

describe('utils/energyHistory - summarizeWeek', () => {
	// The test clock is fixed at 2019-01-01T12:34:56
	const history = [
		{ date: '2018-12-19', consumed: 5, completedCount: 1 },
		{ date: '2018-12-25', consumed: 40, completedCount: 4 },
		{ date: '2018-12-27', consumed: 10, completedCount: 2 },
		{ date: '2018-12-28', consumed: 15, completedCount: 3 },
		{ date: '2018-12-29', consumed: 20, completedCount: 4 },
		{ date: '2018-12-30', consumed: 5, completedCount: 1 },
		{ date: '2018-12-31', consumed: 12, completedCount: 2 },
	]

	it('summarizes the last seven days and the previous week trend', () => {
		const summary = summarizeWeek(history, 15)
		expect(summary.days).toHaveLength(7)
		expect(summary.days[0].dateKey).toBe('2018-12-26')
		expect(summary.days[6].dateKey).toBe('2019-01-01')
		expect(summary.days[0].hasData).toBe(false)
		expect(summary.days[1].consumed).toBe(10)
		expect(summary.days[1].inBand).toBe(true)
		expect(summary.days[3].consumed).toBe(20)
		expect(summary.days[3].inBand).toBe(false)
		expect(summary.trackedDays).toBe(5)
		expect(summary.daysInBand).toBe(3)
		expect(summary.total).toBe(62)
		expect(summary.average).toBeCloseTo(62 / 7)
		expect(summary.target).toBe(60)
		expect(summary.hasPreviousWeek).toBe(true)
		expect(summary.previousTotal).toBe(45)
		expect(summary.trend).toBe(17)
	})

	it('honors a custom daily limit for the healthy band', () => {
		const summary = summarizeWeek(history, 20)
		expect(summary.target).toBe(80)
		expect(summary.daysInBand).toBe(3)
	})

	it('returns no trend when there is no previous week data', () => {
		const summary = summarizeWeek([{ date: '2019-01-01', consumed: 10, completedCount: 1 }], 15)
		expect(summary.hasPreviousWeek).toBe(false)
		expect(summary.trend).toBe(null)
		expect(summary.trackedDays).toBe(1)
		expect(summary.total).toBe(10)
	})
})
