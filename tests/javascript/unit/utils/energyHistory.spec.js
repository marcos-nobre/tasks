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
	ENERGY_WEEKLY_ALERT_STORAGE_KEY,
	MAX_HISTORY_DAYS,
	getEnergyHistory,
	getRecentEnergyTotal,
	getWeekStart,
	getWeeklyAlertKey,
	hasWeeklyAlertBeenShown,
	markWeeklyAlertShown,
	recordEnergyDay,
	shouldShowWeeklyAlert,
	summarizeWeek,
} from '../../../../src/utils/energyHistory.js'

import moment from '@nextcloud/moment'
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

describe('utils/energyHistory - week boundaries', () => {
	it('starts weeks on Sunday and ends them on Saturday', () => {
		expect(getWeekStart(moment('2018-12-30T12:00:00')).format('YYYY-MM-DD')).toBe('2018-12-30')
		expect(getWeekStart(moment('2019-01-01T12:00:00')).format('YYYY-MM-DD')).toBe('2018-12-30')
		expect(getWeekStart(moment('2019-01-05T23:59:59')).format('YYYY-MM-DD')).toBe('2018-12-30')
		expect(getWeekStart(moment('2019-01-06T00:00:00')).format('YYYY-MM-DD')).toBe('2019-01-06')
	})
})

describe('utils/energyHistory - summarizeWeek', () => {
	// The test clock is fixed at Tuesday 2019-01-01T12:34:56; the current week
	// runs from Sunday 2018-12-30 to Saturday 2019-01-05.
	const history = [
		{ date: '2018-12-19', consumed: 5, completedCount: 1 },
		{ date: '2018-12-25', consumed: 40, completedCount: 4 },
		{ date: '2018-12-27', consumed: 10, completedCount: 2 },
		{ date: '2018-12-28', consumed: 15, completedCount: 3 },
		{ date: '2018-12-29', consumed: 20, completedCount: 4 },
		{ date: '2018-12-30', consumed: 12, completedCount: 2 },
		{ date: '2018-12-31', consumed: 20, completedCount: 3 },
		{ date: '2019-01-01', consumed: 15, completedCount: 2 },
	]

	it('summarizes the current Sunday-to-Saturday week and the previous week trend', () => {
		const summary = summarizeWeek(history, 15)
		expect(summary.days).toHaveLength(7)
		expect(summary.days[0].dateKey).toBe('2018-12-30')
		expect(summary.days[0].date.day()).toBe(0)
		expect(summary.days[6].dateKey).toBe('2019-01-05')
		expect(summary.days[6].date.day()).toBe(6)
		expect(summary.days[1].consumed).toBe(20)
		expect(summary.days[1].inBand).toBe(false)
		expect(summary.days[2].consumed).toBe(15)
		expect(summary.days[2].inBand).toBe(true)
		expect(summary.days[3].hasData).toBe(false)
		expect(summary.trackedDays).toBe(3)
		expect(summary.daysInBand).toBe(2)
		expect(summary.total).toBe(47)
		expect(summary.average).toBeCloseTo(47 / 7)
		expect(summary.target).toBe(60)
		expect(summary.hasPreviousWeek).toBe(true)
		expect(summary.previousTotal).toBe(85)
		expect(summary.trend).toBe(-38)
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

describe('utils/energyHistory - rolling total', () => {
	// Test clock is Tuesday 2019-01-01; the rolling window is 2018-12-26..2019-01-01.
	const history = [
		{ date: '2018-12-25', consumed: 100, completedCount: 4 },
		{ date: '2018-12-27', consumed: 10, completedCount: 2 },
		{ date: '2018-12-29', consumed: 20, completedCount: 4 },
		{ date: '2018-12-30', consumed: 12, completedCount: 2 },
		{ date: '2019-01-01', consumed: 15, completedCount: 2 },
	]

	it('sums the recent days ending today independently of the calendar week', () => {
		expect(getRecentEnergyTotal(history, 7)).toBe(57)
		expect(getRecentEnergyTotal(history, 3)).toBe(27)
		expect(getRecentEnergyTotal([], 7)).toBe(0)
	})
})

describe('utils/energyHistory - weekly load alert', () => {
	// The test clock is fixed at 2019-01-01T12:34:56
	const entry = (date, consumed) => ({ date, consumed, completedCount: 1 })

	it('triggers when the seven-day sum is greater than 5x the limit', () => {
		const exact = [
			entry('2018-12-27', 12.5),
			entry('2018-12-28', 12.5),
			entry('2018-12-29', 12.5),
			entry('2018-12-30', 12.5),
			entry('2018-12-31', 12.5),
			entry('2019-01-01', 12.5),
		]
		expect(shouldShowWeeklyAlert(exact, 15)).toBe(false)
		const above = [...exact, entry('2018-12-26', 1)]
		expect(shouldShowWeeklyAlert(above, 15)).toBe(true)
	})

	it('triggers on three consecutive days at least 90% of the limit', () => {
		const threeDays = [
			entry('2018-12-30', 13.5),
			entry('2018-12-31', 13.5),
			entry('2019-01-01', 13.5),
		]
		expect(shouldShowWeeklyAlert(threeDays, 15)).toBe(true)

		const twoDays = [
			entry('2018-12-30', 13.4),
			entry('2018-12-31', 13.5),
			entry('2019-01-01', 13.5),
		]
		expect(shouldShowWeeklyAlert(twoDays, 15)).toBe(false)
	})

	it('breaks consecutive streaks on days without data', () => {
		const history = [
			entry('2018-12-28', 14),
			entry('2018-12-29', 14),
			entry('2018-12-31', 14),
			entry('2019-01-01', 14),
		]
		expect(shouldShowWeeklyAlert(history, 15)).toBe(false)
	})

	it('uses the configured limit and returns false for empty history', () => {
		expect(shouldShowWeeklyAlert([], 15)).toBe(false)
		expect(shouldShowWeeklyAlert([
			entry('2018-12-30', 9),
			entry('2018-12-31', 9),
			entry('2019-01-01', 9),
		], 10)).toBe(true)
		expect(shouldShowWeeklyAlert([
			entry('2018-12-30', 9),
			entry('2018-12-31', 9),
			entry('2019-01-01', 9),
		], 20)).toBe(false)
		expect(shouldShowWeeklyAlert([
			entry('2018-12-30', 18),
			entry('2018-12-31', 18),
			entry('2019-01-01', 18),
		], 20)).toBe(true)
	})

	it('stores the once-per-week guard key based on the Sunday week start', () => {
		localStorage.clear()
		expect(getWeeklyAlertKey()).toBe('2018-12-30')
		expect(hasWeeklyAlertBeenShown()).toBe(false)
		markWeeklyAlertShown()
		expect(hasWeeklyAlertBeenShown()).toBe(true)
		expect(localStorage.getItem(ENERGY_WEEKLY_ALERT_STORAGE_KEY)).toBe('2018-12-30')
	})
})
