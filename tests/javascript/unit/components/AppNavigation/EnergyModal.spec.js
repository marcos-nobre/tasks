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

import EnergyModal from '../../../../../src/components/AppNavigation/EnergyModal.vue'
import { recordEnergyDay } from '../../../../../src/utils/energyHistory.js'

import { shallowMount } from '@vue/test-utils'
import moment from '@nextcloud/moment'
import { createStore } from 'vuex'
import { beforeEach, describe, expect, it } from 'vitest'

const createDay = (offset, energy = 0, tasks = [], overdue = false) => ({
	date: moment().startOf('day').add(offset, 'days'),
	tasks,
	energy,
	overdue,
})

const createTestStore = ({ dailyEnergy = 15, days, remaining = 0, fittingTasks = [] } = {}) => createStore({
	state: {
		dailyEnergy,
		energyToday: 0,
		energyTodayTasks: [],
		energyPlannedTodayTasks: [],
		energyPlannedToday: 0,
		energyPlannedByDay: days || Array.from({ length: 7 }, (_, index) => createDay(index)),
		energyRemainingToday: remaining,
		energyFittingTasks: fittingTasks,
	},
	getters: {
		energyToday: state => state.energyToday,
		energyTodayTasks: state => state.energyTodayTasks,
		energyPlannedToday: state => state.energyPlannedToday,
		energyPlannedTodayTasks: state => state.energyPlannedTodayTasks,
		energyPlannedByDay: state => state.energyPlannedByDay,
		energyRemainingToday: state => state.energyRemainingToday,
		energyFittingTasks: state => state.energyFittingTasks,
		dailyEnergy: state => state.dailyEnergy,
	},
	actions: {
		setSetting() {},
	},
})

const mountModal = (store) => shallowMount(EnergyModal, {
	global: {
		plugins: [store],
		stubs: {
			NcModal: { template: '<div class="nc-modal-stub"><slot /></div>' },
			NcButton: true,
			NcTextField: true,
		},
	},
})

describe('AppNavigation/EnergyModal.vue - upcoming days', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('renders seven day rows with energy highlight and overdue badge', () => {
		const days = Array.from({ length: 7 }, (_, index) => createDay(index))
		days[0] = createDay(0, 10, [{ key: 'a' }], true)
		days[1] = createDay(1, 20, [{ key: 'b' }, { key: 'c' }])
		const wrapper = mountModal(createTestStore({ dailyEnergy: 15, days }))

		const rows = wrapper.findAll('.energy-modal__day')
		expect(rows).toHaveLength(7)
		expect(rows[0].classes()).not.toContain('energy-modal__day--over')
		expect(rows[0].find('.day__overdue').exists()).toBe(true)
		expect(rows[1].classes()).toContain('energy-modal__day--over')
		expect(rows[1].find('.day__overdue').exists()).toBe(false)
	})

	it('honors a custom daily limit when highlighting days', () => {
		const days = Array.from({ length: 7 }, (_, index) => createDay(index))
		days[0] = createDay(0, 12, [{ key: 'a' }])
		const wrapper = mountModal(createTestStore({ dailyEnergy: 10, days }))

		expect(wrapper.findAll('.energy-modal__day')[0].classes()).toContain('energy-modal__day--over')
	})

	it('shows the empty state when no tasks are planned for the next seven days', () => {
		const wrapper = mountModal(createTestStore())
		expect(wrapper.find('.energy-modal__days').exists()).toBe(false)
		expect(wrapper.find('.energy-modal__empty').exists()).toBe(true)
	})

	it('shows tasks that fit in the remaining energy today', () => {
		const tomorrowTask = {
			key: 'tomorrow',
			summary: 'Tomorrow task',
			startMoment: moment.invalid(),
			dueMoment: moment().add(1, 'day'),
			energy: 2,
		}
		const wrapper = mountModal(createTestStore({
			remaining: 4,
			fittingTasks: [tomorrowTask],
		}))
		const headings = wrapper.findAll('h3')
		expect(headings.some(h => h.text().includes('4'))).toBe(true)
		const rows = wrapper.findAll('.energy-modal__task')
		expect(rows.some(row => row.text().includes('Tomorrow task'))).toBe(true)
		wrapper.unmount()
	})

	it('shows the empty fitting state when nothing fits', () => {
		const wrapper = mountModal(createTestStore({ remaining: 0, fittingTasks: [] }))
		expect(wrapper.find('.energy-modal__days').exists()).toBe(false)
		expect(wrapper.find('.energy-modal__empty').exists()).toBe(true)
	})
})

describe('AppNavigation/EnergyModal.vue - weekly summary', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows the empty state when no history is recorded', () => {
		const wrapper = mountModal(createTestStore())
		expect(wrapper.find('.energy-modal__weekly').exists()).toBe(false)
		expect(wrapper.find('.energy-modal__empty').exists()).toBe(true)
	})

	it('renders weekly bars, healthy/over classes, trend and message', () => {
		recordEnergyDay({ date: '2018-12-25', consumed: 40, completedCount: 4 })
		recordEnergyDay({ date: '2018-12-30', consumed: 10, completedCount: 2 })
		recordEnergyDay({ date: '2018-12-31', consumed: 15, completedCount: 3 })
		recordEnergyDay({ date: '2019-01-01', consumed: 20, completedCount: 4 })

		const wrapper = mountModal(createTestStore({ dailyEnergy: 15 }))
		expect(wrapper.find('.energy-modal__weekly').exists()).toBe(true)
		expect(wrapper.findAll('.weekly__day')).toHaveLength(7)
		expect(wrapper.findAll('.weekly__day--in-band')).toHaveLength(2)
		expect(wrapper.findAll('.weekly__day--over')).toHaveLength(1)
		expect(wrapper.find('.weekly__trend').exists()).toBe(true)
		expect(wrapper.find('.weekly__message').text()).toContain('2')
		expect(wrapper.find('.weekly__message').text()).toContain('3')
		expect(wrapper.find('.energy-modal__weekly-alert').exists()).toBe(false)
	})

	it('labels the weekdays with their full names from Sunday to Saturday', () => {
		recordEnergyDay({ date: '2018-12-30', consumed: 10, completedCount: 2 })
		const wrapper = mountModal(createTestStore({ dailyEnergy: 15 }))
		const labels = wrapper.findAll('.weekly__label')
		expect(labels).toHaveLength(7)
		const sunday = moment('2018-12-30')
		expect(labels[0].text()).toBe(sunday.format('dddd'))
		expect(labels[6].text()).toBe(moment('2019-01-05').format('dddd'))
		for (let offset = 0; offset <= 6; offset++) {
			const date = sunday.clone().add(offset, 'days')
			const label = labels[offset].text()
			expect(label).toBe(date.format('dddd'))
			expect(label).not.toMatch(/\d/)
			expect(label).not.toBe(date.format('dd'))
		}
	})

	it('shows the weekly high load alert when three consecutive days are heavy', () => {
		recordEnergyDay({ date: '2018-12-30', consumed: 14, completedCount: 2 })
		recordEnergyDay({ date: '2018-12-31', consumed: 14, completedCount: 2 })
		recordEnergyDay({ date: '2019-01-01', consumed: 14, completedCount: 2 })

		const wrapper = mountModal(createTestStore({ dailyEnergy: 15 }))
		expect(wrapper.find('.energy-modal__weekly-alert').exists()).toBe(true)
		expect(wrapper.find('.energy-modal__weekly-alert').text()).toContain('42')
	})
})
