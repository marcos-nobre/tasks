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
 */

import EnergyLimitCard from '../../../../../src/components/EnergyDashboard/EnergyLimitCard.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountCard = (props) => shallowMount(EnergyLimitCard, {
	props,
	global: {
		stubs: {
			NcButton: { emits: ['click'], template: '<button @click="$emit(\'click\')"><slot /></button>' },
			NcTextField: { template: '<input />' },
		},
	},
})

const suggestion = (overrides = {}) => ({
	suggestion: 12,
	sampleSize: 14,
	requiredSampleSize: 10,
	windowDays: 28,
	...overrides,
})

describe('EnergyDashboard/EnergyLimitCard.vue', () => {
	it('emits the parsed daily energy when saving the form', async () => {
		const wrapper = mountCard({ dailyEnergy: 15, suggestion: null })
		wrapper.vm.newDailyEnergy = '0'
		await wrapper.find('form').trigger('submit')
		expect(wrapper.emitted('save')).toEqual([[1]])

		wrapper.vm.newDailyEnergy = '20'
		await wrapper.find('form').trigger('submit')
		expect(wrapper.emitted('save')[1]).toEqual([20])
	})

	it('shows the suggestion and emits it only on confirmation', async () => {
		const wrapper = mountCard({ dailyEnergy: 15, suggestion: suggestion() })
		expect(wrapper.text()).toContain('Suggested daily limit: 12 points')
		expect(wrapper.text()).toContain('14 recorded days in the last 28 days')
		const button = wrapper.findAll('button').find(item => item.text().includes('Use suggestion'))
		expect(button).toBeDefined()
		await button.trigger('click')
		expect(wrapper.emitted('applySuggestion')).toEqual([[12]])
	})

	it('does not offer the suggestion when it matches the current limit', () => {
		const wrapper = mountCard({ dailyEnergy: 12, suggestion: suggestion() })
		const button = wrapper.findAll('button').find(item => item.text().includes('Use suggestion'))
		expect(button).toBeUndefined()
	})

	it('explains the minimum sample when there is not enough history', () => {
		const wrapper = mountCard({
			dailyEnergy: 15,
			suggestion: suggestion({ suggestion: null, sampleSize: 4 }),
		})
		expect(wrapper.text()).toContain('4 of 10 recorded days')
		expect(wrapper.findAll('button').some(item => item.text().includes('Use suggestion'))).toBe(false)
	})
})
