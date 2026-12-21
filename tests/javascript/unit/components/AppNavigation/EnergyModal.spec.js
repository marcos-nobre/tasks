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

import { shallowMount } from '@vue/test-utils'
import moment from '@nextcloud/moment'
import { createStore } from 'vuex'
import { describe, expect, it } from 'vitest'

const createDay = (offset, energy = 0, tasks = [], overdue = false) => ({
	date: moment().startOf('day').add(offset, 'days'),
	tasks,
	energy,
	overdue,
})

const createTestStore = ({ dailyEnergy = 15, days } = {}) => createStore({
	state: {
		dailyEnergy,
		energyToday: 0,
		energyTodayTasks: [],
		energyPlannedTodayTasks: [],
		energyPlannedToday: 0,
		energyPlannedByDay: days || Array.from({ length: 7 }, (_, index) => createDay(index)),
	},
	getters: {
		energyToday: state => state.energyToday,
		energyTodayTasks: state => state.energyTodayTasks,
		energyPlannedToday: state => state.energyPlannedToday,
		energyPlannedTodayTasks: state => state.energyPlannedTodayTasks,
		energyPlannedByDay: state => state.energyPlannedByDay,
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
})
