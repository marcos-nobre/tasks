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
	ENERGY_WEEKLY_ALERT_STORAGE_KEY,
	getEnergyHistoryOldestDate,
	getRecentEnergyTotal,
	getWeekStart,
	getWeeklyAlertKey,
	hasWeeklyAlertBeenShown,
	markWeeklyAlertShown,
	shouldShowWeeklyAlert,
	suggestDailyEnergyLimit,
	summarizeWeek,
	summarizeWeeks,
} from '../../../../src/utils/energyHistory.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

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

describe('utils/energyHistory - week selection and comparison', () => {
	// The test clock is fixed at Tuesday 2019-01-01T12:34:56.
	const history = [
		{ date: '2018-12-25', consumed: 40, completedCount: 4 },
		{ date: '2018-12-30', consumed: 12, completedCount: 2 },
		{ date: '2018-12-31', consumed: 20, completedCount: 3 },
		{ date: '2019-01-01', consumed: 15, completedCount: 2 },
	]

	it('summarizes an arbitrary reference week', () => {
		const summary = summarizeWeek(history, 15, moment('2018-12-24T12:00:00'))
		expect(summary.weekStartKey).toBe('2018-12-23')
		expect(summary.weekEndKey).toBe('2018-12-29')
		expect(summary.isCurrentWeek).toBe(false)
		expect(summary.isPastWeek).toBe(true)
		expect(summary.elapsedDays).toBe(7)
		expect(summary.trackedDays).toBe(1)
		expect(summary.total).toBe(40)
		expect(summary.days[2].dateKey).toBe('2018-12-25')
	})

	it('computes the elapsed average and the same-days comparison for the current week', () => {
		const summary = summarizeWeek(history, 15)
		expect(summary.isCurrentWeek).toBe(true)
		expect(summary.elapsedDays).toBe(3)
		expect(summary.total).toBe(47)
		expect(summary.average).toBeCloseTo(47 / 7)
		expect(summary.elapsedAverage).toBeCloseTo(47 / 3)
		expect(summary.comparisonTrackedDays).toBe(1)
		expect(summary.comparisonTotal).toBe(40)
		expect(summary.comparisonTrend).toBe(7)
		expect(summary.hasComparison).toBe(true)
	})

	it('marks days and weeks outside the loaded history period as unavailable', () => {
		const summary = summarizeWeek(history, 15, moment(), '2019-01-01')
		expect(summary.days[0].available).toBe(false)
		expect(summary.days[1].available).toBe(false)
		expect(summary.days[2].available).toBe(true)
		expect(summary.available).toBe(true)
		expect(summary.partial).toBe(true)

		const oldWeek = summarizeWeek(history, 15, moment('2018-12-24T12:00:00'), '2018-12-31')
		expect(oldWeek.available).toBe(false)
		expect(oldWeek.hasComparison).toBe(false)
	})

	it('summarizes four consecutive weeks oldest first', () => {
		const weeks = summarizeWeeks(history, 15, moment('2019-01-01T12:00:00'), 4)
		expect(weeks).toHaveLength(4)
		expect(weeks.map(week => week.weekStartKey)).toEqual([
			'2018-12-09',
			'2018-12-16',
			'2018-12-23',
			'2018-12-30',
		])
		expect(weeks[3].isCurrentWeek).toBe(true)
	})
})

describe('utils/energyHistory - history period', () => {
	it('returns the oldest date for a period in months and null for all', () => {
		expect(getEnergyHistoryOldestDate(3, moment('2019-01-01T12:00:00'))).toBe('2018-10-01')
		expect(getEnergyHistoryOldestDate(0)).toBe(null)
		expect(getEnergyHistoryOldestDate(undefined)).toBe(null)
		expect(getEnergyHistoryOldestDate('abc')).toBe(null)
	})
})

describe('utils/energyHistory - daily limit suggestion', () => {
	// Test clock is Tuesday 2019-01-01; the window is 2018-12-05..2019-01-01.
	const entry = (date, consumed) => ({ date, consumed, completedCount: 1 })

	const buildHistory = (days, start = '2018-12-20') => {
		const values = []
		for (let index = 0; index < days; index++) {
			const date = moment(start, 'YYYY-MM-DD').add(index, 'days').format('YYYY-MM-DD')
			values.push(entry(date, index + 1))
		}
		return values
	}

	it('requires the minimum sample of recorded days', () => {
		const nineDays = suggestDailyEnergyLimit(buildHistory(9))
		expect(nineDays.sampleSize).toBe(9)
		expect(nineDays.requiredSampleSize).toBe(10)
		expect(nineDays.windowDays).toBe(28)
		expect(nineDays.suggestion).toBe(null)

		const tenDays = suggestDailyEnergyLimit(buildHistory(10))
		expect(tenDays.sampleSize).toBe(10)
		expect(tenDays.suggestion).toBe(8)
	})

	it('ignores days outside the rolling window and days without records', () => {
		const history = [
			entry('2018-11-01', 40),
			...buildHistory(10, '2018-12-20'),
		]
		const suggestion = suggestDailyEnergyLimit(history)
		expect(suggestion.sampleSize).toBe(10)
		expect(suggestion.suggestion).toBe(8)
		expect(suggestDailyEnergyLimit([]).suggestion).toBe(null)
	})

	it('rounds the percentile up and keeps the suggestion at least one', () => {
		const history = buildHistory(10, '2018-12-20').map(item => ({ ...item, consumed: 1.2 }))
		expect(suggestDailyEnergyLimit(history).suggestion).toBe(2)
		const tiny = buildHistory(10, '2018-12-20').map(item => ({ ...item, consumed: 0.1 }))
		expect(suggestDailyEnergyLimit(tiny).suggestion).toBe(1)
	})
})
