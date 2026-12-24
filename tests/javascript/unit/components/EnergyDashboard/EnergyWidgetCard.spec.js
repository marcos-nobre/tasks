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

import EnergyWidgetCard from '../../../../../src/components/EnergyDashboard/EnergyWidgetCard.vue'

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

const mountWidget = (props, slots = {}) => shallowMount(EnergyWidgetCard, {
	props,
	slots,
})

describe('EnergyDashboard/EnergyWidgetCard.vue', () => {
	it('renders the icon tile, title, subtitle and slot content', () => {
		const wrapper = mountWidget({
			title: 'Energy by list',
			subtitle: 'Energy consumed by list in the selected week',
			icon: { template: '<span class="fake-icon" />' },
			iconTone: 'success',
		}, {
			default: '<p class="slot-body">Body</p>',
		})
		expect(wrapper.find('.energy-widget__icon').exists()).toBe(true)
		expect(wrapper.find('.energy-widget__icon').classes()).toContain('energy-widget__icon--success')
		expect(wrapper.find('.energy-widget__title').text()).toBe('Energy by list')
		expect(wrapper.find('.energy-widget__subtitle').text()).toBe('Energy consumed by list in the selected week')
		expect(wrapper.find('.slot-body').exists()).toBe(true)
		expect(wrapper.find('.energy-widget__actions').exists()).toBe(false)
	})

	it('renders the actions slot when provided', () => {
		const wrapper = mountWidget({ title: 'Daily energy', iconTone: 'warning' }, {
			actions: '<button class="slot-action">Action</button>',
		})
		expect(wrapper.find('.energy-widget__icon').exists()).toBe(false)
		expect(wrapper.find('.energy-widget__actions').exists()).toBe(true)
		expect(wrapper.find('.slot-action').exists()).toBe(true)
	})
})
