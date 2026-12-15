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
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 *
 */

import RecurrenceItem from '../../../../../src/components/AppSidebar/RecurrenceItem.vue'

import { shallowMount } from '@vue/test-utils'

import { describe, expect, it } from 'vitest'

const baseRule = {
	recurrenceRuleValue: null,
	frequency: 'NONE',
	interval: 1,
	count: null,
	until: null,
	byDay: [],
	byMonth: [],
	byMonthDay: [],
	bySetPosition: null,
	isUnsupported: false,
}

const mountItem = (rule) => shallowMount(RecurrenceItem, {
	props: {
		task: {
			recurrenceRule: { ...baseRule, ...rule },
		},
		readOnly: false,
	},
})

describe('AppSidebar/RecurrenceItem.vue - recurrenceSummary', () => {
	it('returns the default summary when the task does not repeat', () => {
		const wrapper = mountItem({})
		expect(wrapper.vm.isRecurring).toBe(false)
		expect(wrapper.vm.recurrenceSummary).toBe('Does not repeat')
	})

	it('describes the first weekday of the month', () => {
		const wrapper = mountItem({
			frequency: 'MONTHLY',
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			bySetPosition: 1,
		})
		expect(wrapper.vm.recurrenceSummary).toBe('Monthly on the first weekday of the month')
	})

	it('describes the last weekday of the month', () => {
		const wrapper = mountItem({
			frequency: 'MONTHLY',
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			bySetPosition: -1,
		})
		expect(wrapper.vm.recurrenceSummary).toBe('Monthly on the last weekday of the month')
	})

	it('describes a fixed day of the month', () => {
		const wrapper = mountItem({
			frequency: 'MONTHLY',
			byMonthDay: [1],
		})
		expect(wrapper.vm.recurrenceSummary).toBe('Monthly on day 1')
	})

	it('describes weekly weekdays', () => {
		const wrapper = mountItem({
			frequency: 'WEEKLY',
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
		})
		expect(wrapper.vm.recurrenceSummary).toBe('Weekly on weekdays')
	})

	it('describes yearly rules', () => {
		const wrapper = mountItem({
			frequency: 'YEARLY',
			byMonth: [1],
			byMonthDay: [1],
		})
		expect(wrapper.vm.recurrenceSummary).toBe('Yearly in January on day 1')
	})
})
