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
	getEnergyTodayKey,
	getWeeklyTarget,
	isInHealthyBand,
} from './energy.js'

import moment from '@nextcloud/moment'

export const ENERGY_HISTORY_STORAGE_KEY = 'tasks:energy-history'
export const ENERGY_WEEKLY_ALERT_STORAGE_KEY = 'tasks:energy-weekly-alert'
export const MAX_HISTORY_DAYS = 56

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
 * Reads the raw history from localStorage, ignoring invalid content.
 *
 * @return {Array<{date: string, consumed: number, completedCount: number}>} The stored history
 */
function readHistory() {
	try {
		const raw = localStorage.getItem(ENERGY_HISTORY_STORAGE_KEY)
		if (!raw) {
			return []
		}
		const parsed = JSON.parse(raw)
		if (!Array.isArray(parsed)) {
			return []
		}
		return parsed.map(normalizeEntry).filter(Boolean)
	} catch {
		return []
	}
}

/**
 * Writes the history to localStorage.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The history to write
 */
function writeHistory(history) {
	try {
		localStorage.setItem(ENERGY_HISTORY_STORAGE_KEY, JSON.stringify(history))
	} catch {
		// Ignore storage errors (private mode, storage disabled, ...)
	}
}

/**
 * Records (or replaces) the snapshot for a day and keeps at most 56 days.
 *
 * @param {object} [data] The snapshot data
 * @param {string} [data.date] The local date key (YYYY-MM-DD), defaults to today
 * @param {number} [data.consumed] The consumed energy of the day
 * @param {number} [data.completedCount] The number of completed tasks of the day
 * @return {Array<{date: string, consumed: number, completedCount: number}>} The stored history
 */
export function recordEnergyDay({ date = getEnergyTodayKey(), consumed = 0, completedCount = 0 } = {}) {
	const normalized = normalizeEntry({ date, consumed, completedCount })
	if (!normalized) {
		return getEnergyHistory()
	}
	const today = moment().startOf('day')
	const oldestKey = today.clone().subtract(MAX_HISTORY_DAYS - 1, 'days').format('YYYY-MM-DD')
	const byDate = new Map()
	for (const entry of readHistory()) {
		if (entry.date >= oldestKey) {
			byDate.set(entry.date, entry)
		}
	}
	byDate.set(normalized.date, normalized)
	const history = [...byDate.values()]
		.filter(entry => entry.date >= oldestKey)
		.sort((a, b) => a.date.localeCompare(b.date))
		.slice(-MAX_HISTORY_DAYS)
	writeHistory(history)
	return history
}

/**
 * Returns the recorded history for the last N days (chronological).
 *
 * @param {number} [days] The number of days to include, defaults to the max history
 * @return {Array<{date: string, consumed: number, completedCount: number}>} The filtered history
 */
export function getEnergyHistory(days = MAX_HISTORY_DAYS) {
	const numericDays = Math.max(1, Math.floor(Number(days) || MAX_HISTORY_DAYS))
	const oldestKey = moment().startOf('day').subtract(numericDays - 1, 'days').format('YYYY-MM-DD')
	return readHistory()
		.filter(entry => entry.date >= oldestKey)
		.sort((a, b) => a.date.localeCompare(b.date))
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
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The recorded history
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
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The recorded history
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
 * Summarizes the current week (Sunday to Saturday) and compares it to the
 * previous week (also Sunday to Saturday).
 *
 * Days without recorded data are kept in the bars but are not counted as
 * tracked days for the healthy band message.
 *
 * @param {Array<{date: string, consumed: number, completedCount: number}>} history The recorded history
 * @param {number} limit The daily energy limit
 * @return {object} The weekly summary
 */
export function summarizeWeek(history = [], limit = 15) {
	const byDate = new Map()
	for (const entry of (Array.isArray(history) ? history : []).map(normalizeEntry).filter(Boolean)) {
		byDate.set(entry.date, entry)
	}
	const weekStart = getWeekStart()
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
		})
	}
	const trackedDays = days.filter(day => day.hasData).length
	const daysInBand = days.filter(day => day.inBand).length
	const total = days.reduce((sum, day) => sum + day.consumed, 0)
	const average = total / 7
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
	return {
		days,
		total,
		average,
		trackedDays,
		daysInBand,
		target: getWeeklyTarget(limit),
		previousTotal,
		hasPreviousWeek,
		trend: hasPreviousWeek ? total - previousTotal : null,
	}
}
