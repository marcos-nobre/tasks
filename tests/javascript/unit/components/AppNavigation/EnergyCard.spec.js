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

import EnergyCard from '../../../../../src/components/AppNavigation/EnergyCard.vue'

import { emit } from '@nextcloud/event-bus'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

const createTestStore = ({ dailyEnergy = 15 } = {}) => createStore({
	state: {
		dailyEnergy,
		energyToday: 0,
		energyPlannedToday: 0,
	},
	getters: {
		dailyEnergy: state => state.dailyEnergy,
		energyToday: state => state.energyToday,
		energyPlannedToday: state => state.energyPlannedToday,
	},
})

const mountCard = (store) => shallowMount(EnergyCard, {
	global: {
		plugins: [store],
		stubs: {
			NcProgressBar: true,
			EnergyModal: true,
		},
	},
})

describe('AppNavigation/EnergyCard.vue - weekly load alert', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('shows the inline alert when the weekly load event arrives', async () => {
		const wrapper = mountCard(createTestStore())
		expect(wrapper.find('.energy-card__weekly-alert').exists()).toBe(false)

		emit('tasks:energy:weekly-load', { total: 78, limit: 15 })
		await nextTick()

		expect(wrapper.find('.energy-card__weekly-alert').exists()).toBe(true)
		expect(wrapper.find('.energy-card__weekly-alert').text()).toContain('78')
		wrapper.unmount()
	})
})
