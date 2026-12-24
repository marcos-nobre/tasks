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

import EnergyMetricCard from '../../../../../src/components/EnergyDashboard/EnergyMetricCard.vue'
import EnergyBarChart from '../../../../../src/components/EnergyDashboard/EnergyBarChart.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const fakeIcon = { template: '<span class="fake-icon" />' }

const mountCard = (props) => shallowMount(EnergyMetricCard, {
	props,
	global: {
		stubs: {
			NcProgressBar: {
				props: ['value', 'error', 'ariaLabel', 'size'],
				template: '<div class="progress-stub" :data-value="value" :data-error="String(error)" :data-label="ariaLabel" />',
			},
		},
	},
})

describe('EnergyDashboard/EnergyMetricCard.vue', () => {
	it('renders the icon tile, label, big value, hint and tone', () => {
		const wrapper = mountCard({
			label: 'Consumed today',
			value: '6/15',
			hint: 'Healthy: 9–15',
			tone: 'success',
			icon: fakeIcon,
		})
		expect(wrapper.find('.energy-metric-card').classes()).toContain('energy-metric-card--success')
		expect(wrapper.find('.energy-metric-card__icon').exists()).toBe(true)
		expect(wrapper.find('.energy-metric-card__icon').classes()).toContain('energy-metric-card__icon--success')
		expect(wrapper.find('.energy-metric-card__label').text()).toBe('Consumed today')
		expect(wrapper.find('.energy-metric-card__value').text()).toBe('6/15')
		expect(wrapper.find('.energy-metric-card__hint').text()).toBe('Healthy: 9–15')
		expect(wrapper.find('.energy-metric-card__progress').exists()).toBe(false)
	})

	it('defaults the icon tone to primary and supports compact cards', () => {
		const wrapper = mountCard({
			label: 'Average duration',
			value: '3,3/5',
			icon: fakeIcon,
			compact: true,
		})
		expect(wrapper.find('.energy-metric-card').classes()).toContain('energy-metric-card--compact')
		expect(wrapper.find('.energy-metric-card__icon').classes()).toContain('energy-metric-card__icon--primary')
	})

	it('renders a clamped progress bar with error state and accessible label', () => {
		const wrapper = mountCard({
			label: 'Committed today',
			value: '18/15',
			progress: 120,
			progressError: true,
			progressLabel: 'Daily limit: 15 points',
		})
		const progress = wrapper.find('.progress-stub')
		expect(progress.exists()).toBe(true)
		expect(progress.attributes('data-value')).toBe('100')
		expect(progress.attributes('data-error')).toBe('true')
		expect(progress.attributes('data-label')).toBe('Daily limit: 15 points')
	})

	it('renders the sparkline as a compact bar chart with the card tone', () => {
		const wrapper = mountCard({
			label: 'Consumed today',
			value: '6/15',
			tone: 'success',
			sparkline: [0, 5, 10],
		})
		const chart = wrapper.findComponent(EnergyBarChart)
		expect(chart.exists()).toBe(true)
		expect(chart.props('compact')).toBe(true)
		expect(chart.props('items').map(item => item.value)).toEqual([0, 5, 10])
		expect(chart.props('items')[0].tone).toBe('in-band')
		expect(wrapper.find('.energy-metric-card__sparkline').attributes('aria-hidden')).toBe('true')
	})
})
