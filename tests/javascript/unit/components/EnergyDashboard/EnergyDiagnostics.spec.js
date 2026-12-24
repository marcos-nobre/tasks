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

import EnergyDiagnostics from '../../../../../src/components/EnergyDashboard/EnergyDiagnostics.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountDiagnostics = (props) => shallowMount(EnergyDiagnostics, { props })

describe('EnergyDashboard/EnergyDiagnostics.vue', () => {
	it('renders the alerts with their tone', () => {
		const wrapper = mountDiagnostics({
			items: [
				{ key: 'today-over', tone: 'error', message: 'Today is above the daily limit' },
				{ key: 'overdue', tone: 'warning', message: 'There are overdue tasks' },
			],
			emptyText: 'Nothing needs attention right now',
		})
		const items = wrapper.findAll('.energy-diagnostics__item')
		expect(items).toHaveLength(2)
		expect(items[0].classes()).toContain('energy-diagnostics__item--error')
		expect(items[1].text()).toContain('There are overdue tasks')
		expect(items[0].find('.energy-diagnostics__icon').attributes('aria-hidden')).toBe('true')
		expect(items[1].find('.energy-diagnostics__message').text()).toBe('There are overdue tasks')
	})

	it('shows the empty text when there are no alerts', () => {
		const wrapper = mountDiagnostics({ items: [], emptyText: 'Nothing needs attention right now' })
		expect(wrapper.find('.energy-diagnostics').exists()).toBe(false)
		expect(wrapper.find('.energy-diagnostics__empty').text()).toBe('Nothing needs attention right now')
	})

	it('renders nothing when there are no alerts and no empty text is provided', () => {
		const wrapper = mountDiagnostics({ items: [], emptyText: '' })
		expect(wrapper.find('.energy-diagnostics').exists()).toBe(false)
		expect(wrapper.find('.energy-diagnostics__empty').exists()).toBe(false)
	})
})
