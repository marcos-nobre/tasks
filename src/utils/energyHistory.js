/**
 * Nextcloud - Tasks
 *
 * @license AGPL-3.0-or-later
 *
 * This library is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This library is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library. If not, see <http://www.gnu.org/licenses/>.
 *
 */

import {
	getWeeklyTarget,
	isInHealthyBand,
} from './energy.js'

import moment from '@nextcloud/moment'

export const ENERGY_WEEKLY_ALERT_STORAGE_KEY = 'tasks:energy-weekly-alert'

/**
 * Rolling window used to suggest a personal daily energy limit.
 */
export const ENERGY_LIMIT_SUGGESTION_WINDOW_DAYS = 28

/**
 * Minimum number of days with recorded energy before suggesting a limit.
 */
export const ENERGY_LIMIT_SUGGESTION_MIN_DAYS = 10

/**
 * Returns the oldest local date key (YYYY-MM-DD) covered by the completed
 * tasks period, or null when every completed task is loaded.
 *
 * @param {number|string} completedMonths The configured period in months
 * @param {moment.Moment} [referenceDate] The date to subtract from, defaults to today
 * @return {string|null} The oldest date key or null
 */
export function getEnergyHistoryOldestDate(completedMonths, referenceDate = moment()) {
	const months = Number(completedMonths)
	if (Number.isFinite(months) && months > 0) {
		return referenceDate.clone().subtract(months, 'months').format('YYYY-MM-DD')
	}
	return null
}

/**
 * Checks whether a date key has the YYYY-MM-DD format.
 *
 * @param {*} value The value to check
 * @return {boolean} Whether the value is a valid date key
 */
function isValidDateKey(value) {
	return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && moment(value, 'YYYY-MM-DD', true).isValid()
}

/**
 * Normalizes a stored history entry.
 *
 * @param {*} entry The stored entry
 * @return {{date: string, consumed: number, completedCount: number}|null} The normalized entry
 */
function normalizeEntry(entry) {
	if (!entry || typeof entry !== 'object' || !isValidDateKey(entry.date)) {
		return null
	}
	const consumed = Number(entry.consumed)
	const completedCount = Number(entry.completedCount)
	return {
		date: entry.date,
		consumed: Number.isFinite(consumed) && consumed >= 0 ? consumed : 0,
		completedCount: Number.isFinite(completedCount) && completedCount >= 0 ? Math.round(completedCount) : 0,
	}
}

/**
 * Returns the Sunday that starts the week containing the given date.
 *
 * The schedule week always starts on Sunday and ends on Saturday, regardless
 * of the moment locale.
 *
 * @param {moment.Moment} [date] The date to inspect, defaults to today
 * @return {moment.Moment} The Sunday at the start of the day
 */
export function getWeekStart(date = moment()) {
	const start = date.clone().startOf('day')
	return start.subtract(start.day(), 'days')
}

/**
 * Returns the local week key (Sunday date) used for the once-per-week load alert.
 *
 * @return {string} The week key (YYYY-MM-DD of the Sunday)
 */
export function getWeeklyAlertKey() {
	return getWeekStart().format('YYYY-MM-DD')
}

/**
 * Checks whether the weekly load alert was already shown this week.
 *
 * @return {boolean} Whether the alert was already shown this week
 */
export function hasWeeklyAlertBeenShown() {
	try {
		return localStorage.getItem(ENERGY_WEEKLY_ALERT_STORAGE_KEY) === getWeeklyAlertKey()
	} catch {
		return false
	}
}

/**
 * Marks the weekly load alert as shown for the current week.
 */
export function markWeeklyAlertShown() {
	try {
		localStorage.setItem(ENERGY_WEEKLY_ALERT_STORAGE_KEY, getWeeklyAlertKey())
	} catch {
		// Ignore storage errors (private mode, storage disabled, ...)
	}
}

/**
 * Checks whether the weekly load alert should be shown.
 *
 * Triggers when the sum of the last seven days is greater than 5 × limit,
 * or when any three consecutive days with data reach at least 90% of the
 * limit. Missing days break a consecutive streak.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The energy history
 * @param {number} limit The daily energy limit
 * @return {boolean} Whether the weekly load alert should be shown
 */
export function shouldShowWeeklyAlert(history = [], limit = 15) {
	const numericLimit = Math.max(1, Number(limit) || 15)
	const byDate = new Map()
	for (const entry of (Array.isArray(history) ? history : []).map(normalizeEntry).filter(Boolean)) {
		byDate.set(entry.date, entry)
	}
	if (byDate.size === 0) {
		return false
	}
	const today = moment().startOf('day')
	const threshold = numericLimit * 0.9
	let total = 0
	let streak = 0
	for (let offset = 6; offset >= 0; offset--) {
		const dateKey = today.clone().subtract(offset, 'days').format('YYYY-MM-DD')
		const entry = byDate.get(dateKey)
		const consumed = entry ? entry.consumed : 0
		total += consumed
		if (entry && consumed >= threshold) {
			streak++
			if (streak >= 3) {
				return true
			}
		} else {
			streak = 0
		}
	}
	return total > numericLimit * 5
}

/**
 * Sums the consumed energy of the last days ending today (rolling window).
 *
 * Used by the weekly load alert, which looks at the last seven days no matter
 * which day of the calendar week it is.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The energy history
 * @param {number} [days] The number of days to include, defaults to 7
 * @return {number} The total consumed energy of the recent days
 */
export function getRecentEnergyTotal(history = [], days = 7) {
	const numericDays = Math.max(1, Math.floor(Number(days) || 7))
	const byDate = new Map()
	for (const entry of (Array.isArray(history) ? history : []).map(normalizeEntry).filter(Boolean)) {
		byDate.set(entry.date, entry)
	}
	const today = moment().startOf('day')
	let total = 0
	for (let offset = 0; offset < numericDays; offset++) {
		const dateKey = today.clone().subtract(offset, 'days').format('YYYY-MM-DD')
		const entry = byDate.get(dateKey)
		if (entry) {
			total += entry.consumed
		}
	}
	return total
}

/**
 * Summarizes the week containing the reference date (Sunday to Saturday) and
 * compares it to the previous week (also Sunday to Saturday).
 *
 * Days without recorded data are kept in the bars but are not counted as
 * tracked days for the healthy band message. The week summary keeps the
 * total/average over all seven days for backwards compatibility and adds the
 * elapsed average (over the days elapsed so far for the current week) and a
 * same-days comparison against the previous week.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The energy history
 * @param {number} limit The daily energy limit
 * @param {moment.Moment} [referenceDate] Any date inside the week to summarize, defaults to today
 * @param {string|null} [oldestDate] Oldest date key covered by the loaded history
 * @return {object} The weekly summary
 */
export function summarizeWeek(history = [], limit = 15, referenceDate = moment(), oldestDate = null) {
	const byDate = new Map()
	for (const entry of (Array.isArray(history) ? history : []).map(normalizeEntry).filter(Boolean)) {
		byDate.set(entry.date, entry)
	}
	const weekStart = getWeekStart(referenceDate)
	const weekEnd = weekStart.clone().add(6, 'days')
	const today = moment().startOf('day')
	const isCurrentWeek = today.isSameOrAfter(weekStart, 'day') && today.isSameOrBefore(weekEnd, 'day')
	const isPastWeek = weekEnd.isBefore(today, 'day')
	const elapsedDays = isCurrentWeek ? today.diff(weekStart, 'days') + 1 : (isPastWeek ? 7 : 0)
	const days = []
	for (let offset = 0; offset <= 6; offset++) {
		const date = weekStart.clone().add(offset, 'days')
		const dateKey = date.format('YYYY-MM-DD')
		const entry = byDate.get(dateKey)
		const consumed = entry ? entry.consumed : 0
		days.push({
			date,
			dateKey,
			consumed,
			completedCount: entry ? entry.completedCount : 0,
			hasData: !!entry,
			inBand: !!entry && isInHealthyBand(consumed, limit),
			available: !oldestDate || dateKey >= oldestDate,
		})
	}
	const trackedDays = days.filter(day => day.hasData).length
	const daysInBand = days.filter(day => day.inBand).length
	const total = days.reduce((sum, day) => sum + day.consumed, 0)
	const average = total / 7
	const elapsedAverage = elapsedDays > 0 ? total / elapsedDays : 0
	let previousTotal = 0
	let previousTrackedDays = 0
	const previousWeekStart = weekStart.clone().subtract(7, 'days')
	for (let offset = 0; offset <= 6; offset++) {
		const dateKey = previousWeekStart.clone().add(offset, 'days').format('YYYY-MM-DD')
		const entry = byDate.get(dateKey)
		if (entry) {
			previousTotal += entry.consumed
			previousTrackedDays++
		}
	}
	const hasPreviousWeek = previousTrackedDays > 0
	// Compare the same elapsed days of the previous week so the start of a
	// week is not shown as a negative trend just because it is incomplete.
	let comparisonTotal = 0
	let comparisonTrackedDays = 0
	let comparisonCurrentTotal = 0
	for (let offset = 0; offset < elapsedDays; offset++) {
		comparisonCurrentTotal += days[offset]?.consumed || 0
		const dateKey = previousWeekStart.clone().add(offset, 'days').format('YYYY-MM-DD')
		const entry = byDate.get(dateKey)
		if (entry) {
			comparisonTotal += entry.consumed
			comparisonTrackedDays++
		}
	}
	const previousComparisonAvailable = !oldestDate
		|| previousWeekStart.format('YYYY-MM-DD') >= oldestDate
	const hasComparison = elapsedDays > 0 && previousComparisonAvailable && comparisonTrackedDays > 0
	const weekStartKey = weekStart.format('YYYY-MM-DD')
	const weekEndKey = weekEnd.format('YYYY-MM-DD')
	return {
		weekStart,
		weekEnd,
		weekStartKey,
		weekEndKey,
		isCurrentWeek,
		isPastWeek,
		available: !oldestDate || weekEndKey >= oldestDate,
		partial: !!oldestDate && weekStartKey < oldestDate,
		elapsedDays,
		days,
		total,
		average,
		elapsedAverage,
		trackedDays,
		daysInBand,
		target: getWeeklyTarget(limit),
		previousTotal,
		hasPreviousWeek,
		trend: hasPreviousWeek ? total - previousTotal : null,
		comparisonTotal,
		comparisonTrackedDays,
		comparisonTrend: hasComparison ? comparisonCurrentTotal - comparisonTotal : null,
		hasComparison,
	}
}

/**
 * Summarizes several consecutive weeks ending at the week of the reference date.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The energy history
 * @param {number} limit The daily energy limit
 * @param {moment.Moment} [referenceDate] Any date inside the last week, defaults to today
 * @param {number} [count] The number of weeks, defaults to 4
 * @param {string|null} [oldestDate] Oldest date key covered by the loaded history
 * @return {Array<object>} The summaries, oldest week first
 */
export function summarizeWeeks(history = [], limit = 15, referenceDate = moment(), count = 4, oldestDate = null) {
	const numericCount = Math.max(1, Math.floor(Number(count) || 4))
	const weeks = []
	for (let back = numericCount - 1; back >= 0; back--) {
		const weekReference = referenceDate.clone().startOf('day').subtract(back * 7, 'days')
		weeks.push(summarizeWeek(history, limit, weekReference, oldestDate))
	}
	return weeks
}

/**
 * Suggests a personal daily energy limit from the recorded days.
 *
 * Uses the 75th percentile of the recorded daily consumption in the rolling
 * window, rounded up to the next whole point. Days without records are not
 * treated as zero consumption and a minimum sample is required.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The energy history
 * @param {moment.Moment} [referenceDate] The last day of the window, defaults to today
 * @return {{suggestion: number|null, sampleSize: number, requiredSampleSize: number, windowDays: number}} The suggestion
 */
export function suggestDailyEnergyLimit(history = [], referenceDate = moment()) {
	const end = referenceDate.clone().startOf('day')
	const startKey = end.clone().subtract(ENERGY_LIMIT_SUGGESTION_WINDOW_DAYS - 1, 'days').format('YYYY-MM-DD')
	const endKey = end.format('YYYY-MM-DD')
	const byDate = new Map()
	for (const entry of (Array.isArray(history) ? history : []).map(normalizeEntry).filter(Boolean)) {
		if (entry.date >= startKey && entry.date <= endKey) {
			byDate.set(entry.date, entry)
		}
	}
	const values = [...byDate.values()].map(entry => entry.consumed)
	const sampleSize = values.length
	const result = {
		suggestion: null,
		sampleSize,
		requiredSampleSize: ENERGY_LIMIT_SUGGESTION_MIN_DAYS,
		windowDays: ENERGY_LIMIT_SUGGESTION_WINDOW_DAYS,
	}
	if (sampleSize < ENERGY_LIMIT_SUGGESTION_MIN_DAYS) {
		return result
	}
	values.sort((a, b) => a - b)
	const index = Math.min(values.length - 1, Math.max(0, Math.ceil(0.75 * values.length) - 1))
	result.suggestion = Math.max(1, Math.ceil(values[index]))
	return result
}
