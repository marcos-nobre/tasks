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
	formatEnergy,
	getEnergyNotifiedDate,
	getEnergyTodayKey,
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
	})
})
