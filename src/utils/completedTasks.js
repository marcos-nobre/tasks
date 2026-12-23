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

import moment from '@nextcloud/moment'

/**
 * Selectable periods (in months) for loading completed tasks on start.
 * 0 means all completed tasks.
 */
export const COMPLETED_MONTHS_OPTIONS = [1, 3, 6, 12, 0]

export const DEFAULT_COMPLETED_MONTHS = 3

/**
 * Normalizes a completed tasks period to one of the selectable values.
 *
 * @param {number|string} months The selected period in months
 * @return {number} The normalized period
 */
export function normalizeCompletedMonths(months) {
	if (months === null || months === undefined || months === '') {
		return DEFAULT_COMPLETED_MONTHS
	}
	const numeric = Number(months)
	return COMPLETED_MONTHS_OPTIONS.includes(numeric) ? numeric : DEFAULT_COMPLETED_MONTHS
}

/**
 * Returns the CalDAV UTC start filter for the given period in months.
 *
 * @param {number|string} months The period in months; 0 loads all completed tasks
 * @return {string|null} Basic UTC date-time (YYYYMMDDTHHmmssZ) or null for all
 */
export function getCompletedSince(months) {
	const normalized = normalizeCompletedMonths(months)
	if (normalized === 0) {
		return null
	}
	return moment.utc().subtract(normalized, 'months').format('YYYYMMDDTHHmmss[Z]')
}

/**
 * Returns whether today's completed tasks have to be loaded on start so the
 * daily energy totals stay correct, even when completed tasks are not loaded
 * automatically.
 *
 * @param {boolean} energyEnabled Whether the energy feature is enabled
 * @param {boolean} loadCompletedOnStart Whether completed tasks are loaded automatically
 * @return {boolean} Whether today's completed tasks have to be fetched
 */
export function shouldLoadTodayCompletedTasks(energyEnabled, loadCompletedOnStart) {
	return !!energyEnabled && !loadCompletedOnStart
}

/**
 * Returns the CalDAV UTC start filter for today's completed tasks.
 *
 * The daily energy totals are computed on local days, so the filter starts at
 * the local midnight converted to UTC instead of UTC midnight.
 *
 * @return {string} Basic UTC date-time (YYYYMMDDTHHmmssZ)
 */
export function getTodayCompletedSince() {
	return moment().startOf('day').utc().format('YYYYMMDDTHHmmss[Z]')
}
