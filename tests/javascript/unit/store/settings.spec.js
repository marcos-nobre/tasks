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

import settingsModule from '../../../../src/store/settings.js'

import { describe, expect, it } from 'vitest'

describe('store/settings - energy defaults', () => {
	const { getters } = settingsModule

	it('falls back to 15 when dailyEnergy is missing or invalid', () => {
		expect(getters.dailyEnergy({ settings: {} })).toBe(15)
		expect(getters.dailyEnergy({ settings: { dailyEnergy: 0 } })).toBe(15)
		expect(getters.dailyEnergy({ settings: { dailyEnergy: '' } })).toBe(15)
	})

	it('keeps a configured dailyEnergy value', () => {
		expect(getters.dailyEnergy({ settings: { dailyEnergy: 20 } })).toBe(20)
		expect(getters.dailyEnergy({ settings: { dailyEnergy: '18' } })).toBe(18)
	})

	it('defaults energyEnabled to false and accepts true', () => {
		expect(getters.energyEnabled({ settings: {} })).toBe(false)
		expect(getters.energyEnabled({ settings: { energyEnabled: true } })).toBe(true)
	})
})
