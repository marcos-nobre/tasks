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

import AppNavigationSettings from '../../../../src/components/AppNavigation/AppNavigationSettings.vue'
import settingsModule from '../../../../src/store/settings.js'

import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Creates a store exposing the real settings module with a spied setSetting.
 *
 * @param {object} settings Overrides for the settings state
 * @return {object} The store and the setSetting spy
 */
const createSettingsStore = (settings = {}) => {
	const setSetting = vi.fn()
	const store = createStore({
		modules: {
			settings: {
				state: {
					settings: {
						...settingsModule.state.settings,
						...settings,
					},
				},
				getters: settingsModule.getters,
				mutations: settingsModule.mutations,
				actions: {
					...settingsModule.actions,
					setSetting,
				},
			},
			collections: {
				state: { collections: [] },
			},
			calendars: {
				getters: {
					getDefaultCalendar: () => null,
					getSortedWritableCalendars: () => [],
				},
			},
		},
	})
	return { store, setSetting }
}

describe('AppNavigationSettings.vue', () => {
	let originalAudio
	let originalWebroots
	let nowSpy

	beforeEach(() => {
		originalAudio = window.Audio
		originalWebroots = window._oc_appswebroots
		window._oc_appswebroots = { tasks: '/apps/tasks' }
		let clock = new Date('2026-01-01T00:00:00Z').getTime()
		nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => {
			clock += 10000
			return clock
		})
	})

	afterEach(() => {
		nowSpy.mockRestore()
		window.Audio = originalAudio
		if (originalWebroots === undefined) {
			delete window._oc_appswebroots
		} else {
			window._oc_appswebroots = originalWebroots
		}
	})

	const mountSettings = (settings = {}) => {
		const { store, setSetting } = createSettingsStore(settings)
		const wrapper = shallowMount(AppNavigationSettings, {
			global: {
				plugins: [store],
				renderStubDefaultSlot: true,
			},
		})
		return { wrapper, setSetting }
	}

	it('offers the completion sound option enabled by default with all sounds', () => {
		const { wrapper } = mountSettings()
		const select = wrapper.find('#completionSound')

		expect(wrapper.findComponent(NcCheckboxRadioSwitch).exists()).toBe(true)
		expect(wrapper.text()).toContain('Play a sound when completing a task')
		expect(wrapper.text()).toContain('Completion sound')
		expect(wrapper.text()).toContain('Play a sound when deleting a task')
		expect(select.exists()).toBe(true)
		expect(select.findAll('option').map(option => option.attributes('value'))).toEqual([
			'bubble-medium',
			'bubble-low',
			'bubble-low-2',
			'beep',
			'coin-collect',
		])
		expect(select.element.value).toBe('bubble-medium')
		wrapper.unmount()
	})

	it('saves the completion sound and plays it as a preview', async () => {
		const play = vi.fn(() => Promise.resolve())
		const AudioStub = vi.fn(function(url) {
			this.url = url
			this.play = play
		})
		window.Audio = AudioStub
		const { wrapper, setSetting } = mountSettings()

		await wrapper.find('#completionSound').setValue('coin-collect')

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'completionSound', value: 'coin-collect' })
		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/img/sounds/coin-collect.wav')
		expect(play).toHaveBeenCalledTimes(1)
		wrapper.unmount()
	})

	it('hides the sound select when the completion sound is disabled', () => {
		const { wrapper } = mountSettings({ completionSoundEnabled: false })

		expect(wrapper.find('#completionSound').exists()).toBe(false)
		wrapper.unmount()
	})

	it('saves the enabled flag when toggling the completion sound checkbox', async () => {
		const { wrapper, setSetting } = mountSettings()
		const checkbox = wrapper.findAllComponents(NcCheckboxRadioSwitch)
			.find(component => component.text().includes('Play a sound when completing a task'))

		expect(checkbox).toBeDefined()
		await checkbox.vm.$emit('update:model-value', false)

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'completionSoundEnabled', value: 0 })
		wrapper.unmount()
	})

	it('saves the enabled flag when toggling the deletion sound checkbox', async () => {
		const { wrapper, setSetting } = mountSettings()
		const checkbox = wrapper.findAllComponents(NcCheckboxRadioSwitch)
			.find(component => component.text().includes('Play a sound when deleting a task'))

		expect(checkbox).toBeDefined()
		await checkbox.vm.$emit('update:model-value', false)

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'deletionSoundEnabled', value: 0 })
		wrapper.unmount()
	})
})
