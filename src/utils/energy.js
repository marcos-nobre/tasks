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

import { getLocale } from '@nextcloud/l10n'
import moment from '@nextcloud/moment'

export const ENERGY_REACHED_STORAGE_KEY = 'tasks:energy-notified-date'

/**
 * Returns the healthy daily energy band (60-100% of the configured limit).
 *
 * @param {number} limit The daily energy limit
 * @return {{min: number, max: number}} The healthy band
 */
export function getHealthyBand(limit) {
	const numericLimit = Math.max(1, Number(limit) || 15)
	return {
		min: Math.max(1, Math.round(numericLimit * 0.6)),
		max: numericLimit,
	}
}

/**
 * Checks whether an energy value lies within the healthy daily band.
 *
 * @param {number} value The energy value
 * @param {number} limit The daily energy limit
 * @return {boolean} Whether the value is within the healthy band
 */
export function isInHealthyBand(value, limit) {
	const band = getHealthyBand(limit)
	const numericValue = Number(value)
	return Number.isFinite(numericValue) && numericValue >= band.min && numericValue <= band.max
}

/**
 * Returns the weekly energy target (80% of the limit over five days).
 *
 * @param {number} limit The daily energy limit
 * @return {number} The weekly energy target
 */
export function getWeeklyTarget(limit) {
	const numericLimit = Math.max(1, Number(limit) || 15)
	return Math.round(numericLimit * 0.8 * 5)
}

/**
 * Formats an energy value for display (maximum one decimal digit).
 *
 * @param {number} value The energy value
 * @return {string} The formatted value
 */
export function formatEnergy(value) {
	const numeric = Number(value)
	if (!Number.isFinite(numeric)) {
		return '0'
	}
	const rounded = Math.round(numeric * 10) / 10
	try {
		const locale = String(getLocale() || 'en').replace(/_/g, '-')
		return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(rounded)
	} catch {
		return String(rounded)
	}
}

/**
 * Returns the local date key used to store the once-per-day notification.
 *
 * @return {string} The local date in YYYY-MM-DD format
 */
export function getEnergyTodayKey() {
	return moment().format('YYYY-MM-DD')
}

/**
 * Returns the local date on which the energy limit notification was shown.
 *
 * @return {string|null} The stored date key or null
 */
export function getEnergyNotifiedDate() {
	try {
		return localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)
	} catch {
		return null
	}
}

/**
 * Marks the energy limit notification as shown for today.
 */
export function markEnergyNotifiedToday() {
	try {
		localStorage.setItem(ENERGY_REACHED_STORAGE_KEY, getEnergyTodayKey())
	} catch {
		// Ignore storage errors (private mode, storage disabled, ...)
	}
}

/**
 * Clears the energy limit notification guard so it can be shown again
 * when the daily energy is reached once more.
 */
export function clearEnergyNotifiedToday() {
	try {
		localStorage.removeItem(ENERGY_REACHED_STORAGE_KEY)
	} catch {
		// Ignore storage errors (private mode, storage disabled, ...)
	}
}
