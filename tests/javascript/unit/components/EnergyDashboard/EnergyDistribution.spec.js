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
	it('renders a donut with segments, center total and a textual legend', () => {
		const wrapper = mountDistribution({
			type: 'donut',
			ariaLabel: 'Energy by list',
			centerValue: '10',
			centerLabel: 'Total this week',
			items: [
				{ key: 'work', label: 'Work', color: '#111111', value: 7, valueLabel: '7 points', percentage: 70, percentageLabel: '70%' },
				{ key: 'home', label: 'Home', color: '#222222', value: 3, valueLabel: '3 points', percentage: 30, percentageLabel: '30%' },
			],
		})
		const donut = wrapper.find('.energy-distribution__donut')
		expect(donut.exists()).toBe(true)
		expect(donut.attributes('role')).toBe('img')
		expect(donut.attributes('aria-label')).toBe('Energy by list')
		expect(wrapper.find('.energy-distribution__ring').exists()).toBe(true)

		const segments = wrapper.findAll('.energy-distribution__segment')
		expect(segments).toHaveLength(2)
		expect(segments[0].attributes('stroke-dasharray')).toBe('69.2 30.8')
		expect(segments[1].attributes('stroke-dashoffset')).toBe('-70')
		expect(segments[0].attributes('style')).toContain('#111111')
		expect(segments[1].attributes('style')).toContain('#222222')

		expect(wrapper.find('.energy-distribution__center-value').text()).toBe('10')
		expect(wrapper.find('.energy-distribution__center-label').text()).toBe('Total this week')
		expect(wrapper.findAll('.energy-distribution__item')).toHaveLength(2)
		expect(wrapper.text()).toContain('Work')
		expect(wrapper.text()).toContain('70%')
		expect(wrapper.text()).toContain('7 points')
	})

	it('renders horizontal bars with widths and palette colors', () => {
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
		expect(bars[0].attributes('style')).toContain('--energy-series-1')
		expect(bars[1].attributes('style')).toContain('--energy-series-2')
		expect(wrapper.find('.energy-distribution__donut').exists()).toBe(false)
	})

	it('keeps a neutral ring without segments and no center when there is no data', () => {
		const wrapper = mountDistribution({ type: 'donut', items: [] })
		expect(wrapper.find('.energy-distribution__ring').exists()).toBe(true)
		expect(wrapper.findAll('.energy-distribution__segment')).toHaveLength(0)
		expect(wrapper.find('.energy-distribution__center').exists()).toBe(false)
		expect(wrapper.find('.energy-distribution__legend').exists()).toBe(true)
	})

	it('falls back to the series palette when an item has no color', () => {
		const wrapper = mountDistribution({
			type: 'donut',
			items: [{ key: 'a', label: 'A', value: 1, valueLabel: '1 point', percentage: 100, percentageLabel: '100%' }],
		})
		const segment = wrapper.find('.energy-distribution__segment')
		expect(segment.attributes('style')).toContain('--energy-series-1')
		expect(segment.attributes('stroke-dasharray')).toBe('100 0')
	})

	it('shows a tooltip with the segment data while hovering the donut', async () => {
		const wrapper = mountDistribution({
			type: 'donut',
			ariaLabel: 'Energy by list',
			items: [
				{ key: 'work', label: 'Work', color: '#111111', value: 7, valueLabel: '7 points', percentage: 70, percentageLabel: '70%' },
				{ key: 'home', label: 'Home', color: '#222222', value: 3, valueLabel: '3 points', percentage: 30, percentageLabel: '30%' },
			],
		})
		const segments = wrapper.findAll('.energy-distribution__segment')
		await segments[0].trigger('mouseenter')

		const tooltip = wrapper.find('.energy-distribution__tooltip')
		expect(tooltip.exists()).toBe(true)
		expect(tooltip.attributes('aria-hidden')).toBe('true')
		expect(tooltip.text()).toContain('Work')
		expect(tooltip.text()).toContain('70%')
		expect(tooltip.text()).toContain('7 points')
		expect(tooltip.attributes('style')).toContain('left: 50%')
		expect(segments[0].classes()).toContain('energy-distribution__segment--active')

		await segments[1].trigger('mousemove')
		expect(wrapper.find('.energy-distribution__tooltip').text()).toContain('Home')
		expect(segments[1].classes()).toContain('energy-distribution__segment--active')
		expect(segments[0].classes()).not.toContain('energy-distribution__segment--active')

		await segments[1].trigger('mouseleave')
		expect(wrapper.find('.energy-distribution__tooltip').exists()).toBe(false)
	})
})
