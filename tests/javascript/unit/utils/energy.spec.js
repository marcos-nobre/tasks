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
	ENERGY_REACHED_STORAGE_KEY,
	clearEnergyNotifiedToday,
	formatEnergy,
	getEnergyNotifiedDate,
	getEnergyTodayKey,
	getHealthyBand,
	getWeeklyTarget,
	isInHealthyBand,
	markEnergyNotifiedToday,
} from '../../../../src/utils/energy.js'

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@nextcloud/l10n', async (importOriginal) => {
	const actual = await importOriginal()
	return {
		...actual,
		getLocale: () => 'pt-BR',
	}
})

describe('utils/energy - formatEnergy', () => {
	it('formats integers and halves', () => {
		expect(formatEnergy(3)).toBe('3')
		expect(formatEnergy(2.5)).toBe('2,5')
		expect(formatEnergy(0)).toBe('0')
		expect(formatEnergy(NaN)).toBe('0')
	})
})

describe('utils/energy - healthy band and weekly target', () => {
	it('computes the 60-100% band for different limits', () => {
		expect(getHealthyBand(10)).toEqual({ min: 6, max: 10 })
		expect(getHealthyBand(15)).toEqual({ min: 9, max: 15 })
		expect(getHealthyBand(20)).toEqual({ min: 12, max: 20 })
		expect(getHealthyBand(25)).toEqual({ min: 15, max: 25 })
	})

	it('falls back to the default limit and clamps the minimum', () => {
		expect(getHealthyBand(undefined)).toEqual({ min: 9, max: 15 })
		expect(getHealthyBand(0)).toEqual({ min: 9, max: 15 })
		expect(getHealthyBand(1)).toEqual({ min: 1, max: 1 })
	})

	it('checks whether a value lies within the healthy band', () => {
		expect(isInHealthyBand(9, 15)).toBe(true)
		expect(isInHealthyBand(15, 15)).toBe(true)
		expect(isInHealthyBand(8.5, 15)).toBe(false)
		expect(isInHealthyBand(15.5, 15)).toBe(false)
		expect(isInHealthyBand('9', 15)).toBe(true)
		expect(isInHealthyBand(NaN, 15)).toBe(false)
	})

	it('computes the weekly target as 80% over five days', () => {
		expect(getWeeklyTarget(10)).toBe(40)
		expect(getWeeklyTarget(15)).toBe(60)
		expect(getWeeklyTarget(20)).toBe(80)
		expect(getWeeklyTarget(25)).toBe(100)
	})
})

describe('utils/energy - once per day notification date', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('stores the local date for today', () => {
		expect(getEnergyTodayKey()).toBe('2019-01-01')
		expect(getEnergyNotifiedDate()).toBe(null)

		markEnergyNotifiedToday()
		expect(getEnergyNotifiedDate()).toBe('2019-01-01')
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe('2019-01-01')

		clearEnergyNotifiedToday()
		expect(getEnergyNotifiedDate()).toBe(null)
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe(null)
	})
})
