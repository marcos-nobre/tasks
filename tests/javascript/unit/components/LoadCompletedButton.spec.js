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
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 */

import LoadCompletedButton from '../../../../src/components/LoadCompletedButton.vue'
import { store } from '../setupStore.js'

import { shallowMount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'

const mountButton = (calendars) => shallowMount(LoadCompletedButton, {
	props: { calendars },
	global: {
		plugins: [store],
	},
})

describe('LoadCompletedButton.vue', () => {
	afterEach(() => {
		store.commit('setSetting', { type: 'loadCompletedOnStart', value: false })
	})

	it('keeps the existing labels when automatic loading is disabled', () => {
		const wrapper = mountButton([{ id: 'calendar-1', displayName: 'Calendar 1', loadedCompleted: false }])

		expect(wrapper.vm.buttonStrings.text).toBe('Load the completed tasks of list "Calendar 1".')
	})

	it('shows the load all label when automatic loading is enabled', () => {
		store.commit('setSetting', { type: 'loadCompletedOnStart', value: true })
		const wrapper = mountButton([{ id: 'calendar-1', displayName: 'Calendar 1', loadedCompleted: false }])

		expect(wrapper.vm.buttonStrings.text).toBe('Load all completed tasks')
		expect(wrapper.vm.loadedCompleted).toBe(false)
	})

	it('hides the button once all completed tasks are loaded', () => {
		store.commit('setSetting', { type: 'loadCompletedOnStart', value: true })
		const wrapper = mountButton([{ id: 'calendar-1', displayName: 'Calendar 1', loadedCompleted: true }])

		expect(wrapper.vm.loadedCompleted).toBe(true)
	})
})
