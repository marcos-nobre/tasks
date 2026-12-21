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

import EnergyLimitModal from '../../../../src/components/EnergyLimitModal.vue'
import { ENERGY_REACHED_STORAGE_KEY } from '../../../../src/utils/energy.js'

import { emit } from '@nextcloud/event-bus'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'

const createTestStore = ({ energyToday = 0, energyEnabled = true, dailyEnergy = 25 } = {}) => createStore({
	state: { energyToday, energyEnabled, dailyEnergy },
	getters: {
		energyToday: state => state.energyToday,
		energyEnabled: state => state.energyEnabled,
		dailyEnergy: state => state.dailyEnergy,
	},
	mutations: {
		setEnergyToday(state, value) {
			state.energyToday = value
		},
		setDailyEnergy(state, value) {
			state.dailyEnergy = value
		},
		setEnergyEnabled(state, value) {
			state.energyEnabled = value
		},
	},
})

const mountModal = (store) => shallowMount(EnergyLimitModal, {
	global: {
		plugins: [store],
	},
})

describe('EnergyLimitModal.vue', () => {
	beforeEach(() => {
		localStorage.clear()
	})

	it('opens with the exceeded variant on the limit exceeded event', async () => {
		const wrapper = mountModal(createTestStore())
		expect(wrapper.vm.open).toBe(false)

		emit('tasks:energy:limit-exceeded', { total: 26, limit: 25 })
		await nextTick()

		expect(wrapper.vm.open).toBe(true)
		expect(wrapper.vm.variant).toBe('exceeded')
		expect(wrapper.vm.total).toBe(26)
		expect(wrapper.vm.limit).toBe(25)
		wrapper.unmount()
	})

	it('opens the reached variant once per day when consumption reaches the limit', async () => {
		const store = createTestStore({ energyToday: 24.5, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()

		expect(wrapper.vm.open).toBe(true)
		expect(wrapper.vm.variant).toBe('reached')
		expect(wrapper.vm.total).toBe(25)
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe('2019-01-01')

		wrapper.vm.open = false
		store.commit('setEnergyToday', 26)
		await nextTick()
		expect(wrapper.vm.open).toBe(false)
		wrapper.unmount()
	})

	it('reopens after dropping below the limit and reaching it again', async () => {
		const store = createTestStore({ energyToday: 24, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()
		expect(wrapper.vm.open).toBe(true)
		wrapper.vm.open = false

		store.commit('setEnergyToday', 12)
		await nextTick()
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe(null)

		store.commit('setEnergyToday', 25)
		await nextTick()
		expect(wrapper.vm.open).toBe(true)
		expect(wrapper.vm.variant).toBe('reached')
		expect(wrapper.vm.total).toBe(25)
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe('2019-01-01')
		wrapper.unmount()
	})

	it('clears the guard when the daily limit rises above consumed energy', async () => {
		const store = createTestStore({ energyToday: 24, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()
		expect(wrapper.vm.open).toBe(true)
		wrapper.vm.open = false

		store.commit('setDailyEnergy', 30)
		await nextTick()
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe(null)

		store.commit('setDailyEnergy', 25)
		await nextTick()
		expect(wrapper.vm.open).toBe(true)
		wrapper.unmount()
	})

	it('does not reopen on the same day after remounting', async () => {
		localStorage.setItem(ENERGY_REACHED_STORAGE_KEY, '2019-01-01')
		const store = createTestStore({ energyToday: 24, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()

		expect(wrapper.vm.open).toBe(false)
		wrapper.unmount()
	})

	it('reopens when the stored date is from another day', async () => {
		localStorage.setItem(ENERGY_REACHED_STORAGE_KEY, '2018-12-31')
		const store = createTestStore({ energyToday: 24, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()

		expect(wrapper.vm.open).toBe(true)
		expect(wrapper.vm.variant).toBe('reached')
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe('2019-01-01')
		wrapper.unmount()
	})

	it('does not open when the feature is disabled', async () => {
		const store = createTestStore({ energyToday: 24, energyEnabled: false })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 25)
		await nextTick()

		expect(wrapper.vm.open).toBe(false)
		expect(localStorage.getItem(ENERGY_REACHED_STORAGE_KEY)).toBe(null)
		wrapper.unmount()
	})

	it('does not open below the limit, including fractional values', async () => {
		const store = createTestStore({ energyToday: 24, dailyEnergy: 25 })
		const wrapper = mountModal(store)

		store.commit('setEnergyToday', 24.5)
		await nextTick()
		expect(wrapper.vm.open).toBe(false)
		wrapper.unmount()
	})
})
