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

import EnergyBarChart from '../../../../../src/components/EnergyDashboard/EnergyBarChart.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountChart = (props) => shallowMount(EnergyBarChart, { props })

describe('EnergyDashboard/EnergyBarChart.vue', () => {
	it('renders one column per item with values and labels', () => {
		const wrapper = mountChart({
			items: [
				{ key: 'a', label: 'Sunday', value: 5, valueLabel: '5', tone: 'normal' },
				{ key: 'b', label: 'Monday', value: 10, valueLabel: '10', tone: 'over' },
			],
			limit: 15,
		})
		expect(wrapper.findAll('.energy-bar-chart__column')).toHaveLength(2)
		expect(wrapper.text()).toContain('Sunday')
		expect(wrapper.text()).toContain('10')
		expect(wrapper.findAll('.energy-bar-chart__limit')).toHaveLength(2)
	})

	it('scales the bars against the limit and marks over-limit bars', () => {
		const wrapper = mountChart({
			items: [
				{ key: 'a', label: 'A', value: 15, valueLabel: '15', tone: 'normal' },
				{ key: 'b', label: 'B', value: 30, valueLabel: '30', tone: 'normal' },
				{ key: 'c', label: 'C', value: 0, valueLabel: '0', tone: 'empty' },
			],
			limit: 15,
		})
		const bars = wrapper.findAll('.energy-bar-chart__bar')
		expect(bars[0].attributes('style')).toContain('height: 50%')
		expect(bars[1].attributes('style')).toContain('height: 100%')
		expect(bars[1].classes()).toContain('energy-bar-chart__bar--over')
		expect(bars[2].classes()).toContain('energy-bar-chart__bar--empty')
	})

	it('marks in-band bars and renders the limit label', () => {
		const wrapper = mountChart({
			items: [{ key: 'a', label: 'A', value: 12, valueLabel: '12', tone: 'in-band' }],
			limit: 15,
			limitLabel: 'Daily limit: 15 points',
		})
		expect(wrapper.find('.energy-bar-chart__bar').classes()).toContain('energy-bar-chart__bar--in-band')
		expect(wrapper.find('.energy-bar-chart__limit-label').text()).toBe('Daily limit: 15 points')
	})

	it('omits the limit marker when no limit is given', () => {
		const wrapper = mountChart({
			items: [{ key: 'a', label: 'A', value: 4, valueLabel: '4' }],
		})
		expect(wrapper.find('.energy-bar-chart__limit').exists()).toBe(false)
	})

	it('marks days outside the loaded history period as unavailable', () => {
		const wrapper = mountChart({
			items: [{ key: 'a', label: 'A', value: 0, valueLabel: '0', unavailable: true }],
		})
		expect(wrapper.find('.energy-bar-chart__bar').classes()).toContain('energy-bar-chart__bar--unavailable')
	})

	it('adds a tooltip and accessible label to each column', () => {
		const wrapper = mountChart({
			ariaLabel: 'Weekly chart',
			items: [{ key: 'a', label: 'Monday', value: 12, valueLabel: '12', tone: 'in-band' }],
		})
		const column = wrapper.find('.energy-bar-chart__column')
		expect(column.attributes('tabindex')).toBe('0')
		expect(column.attributes('aria-label')).toBe('Monday: 12')
		expect(column.find('.energy-bar-chart__tooltip').text()).toBe('Monday: 12')
	})

	it('highlights the selected column and dims the others', () => {
		const wrapper = mountChart({
			items: [
				{ key: 'a', label: 'A', value: 4, valueLabel: '4', tone: 'normal' },
				{ key: 'b', label: 'B', value: 8, valueLabel: '8', tone: 'normal' },
			],
			selectedKey: 'b',
		})
		expect(wrapper.find('.energy-bar-chart').classes()).toContain('energy-bar-chart--selection')
		const columns = wrapper.findAll('.energy-bar-chart__column')
		expect(columns[0].classes()).not.toContain('energy-bar-chart__column--selected')
		expect(columns[1].classes()).toContain('energy-bar-chart__column--selected')
	})

	it('renders a compact sparkline without labels, tooltip or limit marker', () => {
		const wrapper = mountChart({
			compact: true,
			limit: 15,
			limitLabel: 'Daily limit: 15 points',
			items: [{ key: 'a', label: 'A', value: 4, valueLabel: '4', tone: 'normal' }],
		})
		expect(wrapper.find('.energy-bar-chart').classes()).toContain('energy-bar-chart--compact')
		expect(wrapper.find('.energy-bar-chart__value').exists()).toBe(false)
		expect(wrapper.find('.energy-bar-chart__label').exists()).toBe(false)
		expect(wrapper.find('.energy-bar-chart__tooltip').exists()).toBe(false)
		expect(wrapper.find('.energy-bar-chart__limit').exists()).toBe(false)
		expect(wrapper.find('.energy-bar-chart__column').attributes('tabindex')).toBeUndefined()
	})
})
