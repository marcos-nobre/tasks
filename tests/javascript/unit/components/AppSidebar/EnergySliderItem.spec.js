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

import EnergySliderItem from '../../../../../src/components/AppSidebar/EnergySliderItem.vue'

import { shallowMount } from '@vue/test-utils'

import { describe, expect, it } from 'vitest'

const mountItem = ({ value = 0, readOnly = false } = {}) => shallowMount(EnergySliderItem, {
	props: {
		value,
		readOnly,
		propertyString: 'Duration',
		task: { energyTime: value },
		label: 'Duration',
	},
})

describe('AppSidebar/EnergySliderItem.vue', () => {
	it('renders a range input from 1 to 5 when editing', async () => {
		const wrapper = mountItem({ value: 3 })
		await wrapper.find('.item__content').trigger('click')

		const input = wrapper.find('input[type="range"]')
		expect(input.exists()).toBe(true)
		expect(input.attributes('min')).toBe('1')
		expect(input.attributes('max')).toBe('5')
		expect(input.attributes('step')).toBe('1')
	})

	it('does not emit when opened and closed without moving an unrated task', async () => {
		const wrapper = mountItem({ value: 0 })
		await wrapper.find('.item__content').trigger('click')
		expect(wrapper.find('input[type="range"]').element.value).toBe('1')

		wrapper.vm.setValue()
		expect(wrapper.emitted('set-value')).toBeUndefined()
	})

	it('emits the new value after moving the range', async () => {
		const wrapper = mountItem({ value: 2 })
		await wrapper.find('.item__content').trigger('click')

		const input = wrapper.find('input[type="range"]')
		await input.setValue('5')
		wrapper.vm.setValue()

		expect(wrapper.emitted('set-value')).toHaveLength(1)
		expect(wrapper.emitted('set-value')[0][0].value).toBe(5)
	})

	it('emits null when clearing the value', async () => {
		const wrapper = mountItem({ value: 4 })
		await wrapper.find('.item__content').trigger('click')
		wrapper.vm.clearValue()

		expect(wrapper.emitted('set-value')).toHaveLength(1)
		expect(wrapper.emitted('set-value')[0][0].value).toBe(null)
	})

	it('does not allow editing when read-only', async () => {
		const wrapper = mountItem({ value: 3, readOnly: true })
		await wrapper.find('.item__content').trigger('click')

		expect(wrapper.find('input[type="range"]').exists()).toBe(false)
	})
})
