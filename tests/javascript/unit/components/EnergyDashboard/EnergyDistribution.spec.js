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

import EnergyDistribution from '../../../../../src/components/EnergyDashboard/EnergyDistribution.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountDistribution = (props) => shallowMount(EnergyDistribution, { props })

describe('EnergyDashboard/EnergyDistribution.vue', () => {
	it('renders a donut with the list colors and a textual legend', () => {
		const wrapper = mountDistribution({
			type: 'donut',
			ariaLabel: 'Energy by list',
			items: [
				{ key: 'work', label: 'Work', color: '#111111', value: 7, valueLabel: '7 points', percentage: 70, percentageLabel: '70%' },
				{ key: 'home', label: 'Home', color: '#222222', value: 3, valueLabel: '3 points', percentage: 30, percentageLabel: '30%' },
			],
		})
		const donut = wrapper.find('.energy-distribution__donut')
		expect(donut.exists()).toBe(true)
		expect(donut.attributes('aria-label')).toBe('Energy by list')
		expect(donut.attributes('style')).toContain('conic-gradient')
		expect(donut.attributes('style')).toContain('#111111 0% 70%')
		expect(wrapper.findAll('.energy-distribution__item')).toHaveLength(2)
		expect(wrapper.text()).toContain('Work')
		expect(wrapper.text()).toContain('70%')
	})

	it('renders horizontal bars with widths from the percentages', () => {
		const wrapper = mountDistribution({
			type: 'bars',
			items: [
				{ key: 'work', label: 'work', value: 6, valueLabel: '6 points', percentage: 60, percentageLabel: '60%' },
				{ key: 'home', label: 'home', value: 4, valueLabel: '4 points', percentage: 40, percentageLabel: '40%' },
			],
		})
		const bars = wrapper.findAll('.energy-distribution__bar')
		expect(bars).toHaveLength(2)
		expect(bars[0].attributes('style')).toContain('width: 60%')
		expect(bars[1].attributes('style')).toContain('width: 40%')
		expect(wrapper.find('.energy-distribution__donut').exists()).toBe(false)
	})

	it('uses fallback colors and a neutral background without data', () => {
		const wrapper = mountDistribution({ type: 'donut', items: [] })
		expect(wrapper.find('.energy-distribution__donut').attributes('style')).toContain('var(--color-background-dark)')

		const withItem = mountDistribution({
			type: 'donut',
			items: [{ key: 'a', label: 'A', value: 1, valueLabel: '1 point', percentage: 100, percentageLabel: '100%' }],
		})
		expect(withItem.find('.energy-distribution__donut').attributes('style')).toContain('conic-gradient')
	})
})
