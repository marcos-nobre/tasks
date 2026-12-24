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

import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'

import EnergyDashboard from '../../../../../src/views/AppContent/EnergyDashboard.vue'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'

vi.mock('@nextcloud/vue/composables/useIsDarkTheme', () => ({
	useIsDarkTheme: () => ref(true),
}))

const createStoreMock = () => createStore({
	state: {
		energyEnabled: true,
		energyToday: 0,
		energyTodayTasks: [],
		energyPlannedToday: 0,
		energyPlannedTodayTasks: [],
		energyPlannedByDay: [],
		energyRemainingToday: 15,
		energyFittingTasks: [],
		energyHistory: [],
		energyHistoryStatus: 'ready',
		dailyEnergy: 15,
		completedMonths: 3,
		getAllTasks: [],
	},
	getters: {
		energyEnabled: state => state.energyEnabled,
		energyToday: state => state.energyToday,
		energyTodayTasks: state => state.energyTodayTasks,
		energyPlannedToday: state => state.energyPlannedToday,
		energyPlannedTodayTasks: state => state.energyPlannedTodayTasks,
		energyPlannedByDay: state => state.energyPlannedByDay,
		energyRemainingToday: state => state.energyRemainingToday,
		energyFittingTasks: state => state.energyFittingTasks,
		energyHistory: state => state.energyHistory,
		energyHistoryStatus: state => state.energyHistoryStatus,
		dailyEnergy: state => state.dailyEnergy,
		completedMonths: state => state.completedMonths,
		getAllTasks: state => state.getAllTasks,
	},
	actions: {
		setSetting() {},
	},
})

describe('views/AppContent/EnergyDashboard.vue - dark theme', () => {
	it('adds the dark theme class when Nextcloud uses a dark theme', () => {
		const store = createStoreMock()
		const wrapper = shallowMount(EnergyDashboard, {
			global: {
				plugins: [store],
				mocks: {
					$route: { query: {} },
					$router: { push: vi.fn() },
				},
			},
		})
		expect(wrapper.classes()).toContain('energy-dashboard--dark')
	})
})
