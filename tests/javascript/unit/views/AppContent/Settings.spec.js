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

import Settings from '../../../../../src/views/AppContent/Settings.vue'
import SettingsTooltip from '../../../../../src/components/SettingsTooltip.vue'
import settingsModule from '../../../../../src/store/settings.js'

import NcCheckboxRadioSwitch from '@nextcloud/vue/components/NcCheckboxRadioSwitch'
import NcTextField from '@nextcloud/vue/components/NcTextField'
import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Creates a store exposing the real settings module with a spied setSetting.
 *
 * @param {object} settings Overrides for the settings state
 * @param {object} options Additional store data (collections and calendars)
 * @param {Array} options.collections The collections offered by the store
 * @param {Array} options.calendars The calendars offered by the store
 * @param {object} options.defaultCalendar The default calendar getter result
 * @return {object} The store and the action spies
 */
const createSettingsStore = (settings = {}, { collections = [], calendars = [], defaultCalendar = null } = {}) => {
	const setSetting = vi.fn()
	const setVisibility = vi.fn()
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
				state: { collections },
				actions: { setVisibility },
			},
			calendars: {
				getters: {
					getDefaultCalendar: () => defaultCalendar,
					getSortedWritableCalendars: () => calendars,
				},
			},
		},
	})
	return { store, setSetting, setVisibility }
}

describe('Settings.vue', () => {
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

	const mountSettings = (settings = {}, options = {}) => {
		const { store, setSetting, setVisibility } = createSettingsStore(settings, options)
		const wrapper = shallowMount(Settings, {
			global: {
				plugins: [store],
				renderStubDefaultSlot: true,
			},
		})
		return { wrapper, setSetting, setVisibility }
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
		expect(select.element.value).toBe('beep')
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
		expect(AudioStub).toHaveBeenCalledWith('/apps/tasks/sounds/coin-collect.wav')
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
			.find(component => (component.props('ariaLabel') || '').includes('Play a sound when completing a task'))

		expect(checkbox).toBeDefined()
		await checkbox.vm.$emit('update:model-value', false)

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'completionSoundEnabled', value: 0 })
		wrapper.unmount()
	})

	it('saves the enabled flag when toggling the deletion sound checkbox', async () => {
		const { wrapper, setSetting } = mountSettings()
		const checkbox = wrapper.findAllComponents(NcCheckboxRadioSwitch)
			.find(component => (component.props('ariaLabel') || '').includes('Play a sound when deleting a task'))

		expect(checkbox).toBeDefined()
		await checkbox.vm.$emit('update:model-value', false)

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'deletionSoundEnabled', value: 0 })
		wrapper.unmount()
	})

	it('renders the feature toggles as switches with a tooltip description', () => {
		const { wrapper } = mountSettings()
		const switches = wrapper.findAllComponents(NcCheckboxRadioSwitch)
		const tooltips = wrapper.findAllComponents(SettingsTooltip)

		expect(switches.length).toBe(4)
		expect(switches.every(switchComponent => switchComponent.props('type') === 'switch')).toBe(true)
		expect(tooltips.length).toBe(4)
		expect(tooltips.every(tooltip => tooltip.props('description').length > 0)).toBe(true)
		wrapper.unmount()
	})

	it('shows the daily energy field only when energy management is enabled', () => {
		const enabled = mountSettings({ energyEnabled: true })
		expect(enabled.wrapper.findComponent(NcTextField).exists()).toBe(true)
		expect(enabled.wrapper.findComponent(NcTextField).props('label')).toBe('What will your daily energy spending be?')
		enabled.wrapper.unmount()

		const disabled = mountSettings({ energyEnabled: false })
		expect(disabled.wrapper.findComponent(NcTextField).exists()).toBe(false)
		disabled.wrapper.unmount()
	})

	it('shows the completed tasks period when energy management is enabled even without auto-load', () => {
		const energyOnly = mountSettings({ energyEnabled: true, loadCompletedOnStart: false })
		expect(energyOnly.wrapper.find('#completedMonths').exists()).toBe(true)
		energyOnly.wrapper.unmount()

		const disabled = mountSettings({ energyEnabled: false, loadCompletedOnStart: false })
		expect(disabled.wrapper.find('#completedMonths').exists()).toBe(false)
		disabled.wrapper.unmount()
	})

	it('saves the daily energy budget on submit', async () => {
		const { wrapper, setSetting } = mountSettings({ energyEnabled: true, dailyEnergy: 25 })
		expect(wrapper.find('.settings-page__energy-save').text()).toBe('Save')
		wrapper.vm.newDailyEnergy = '40'
		await wrapper.find('form').trigger('submit')

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'dailyEnergy', value: 40 })
		wrapper.unmount()
	})

	it('keeps related settings inside the same card', () => {
		const { wrapper } = mountSettings({ energyEnabled: true, loadCompletedOnStart: true, completionSoundEnabled: true })
		const items = wrapper.findAll('li.settings-page__item')

		expect(items.length).toBe(4)
		expect(items[1].findComponent(NcCheckboxRadioSwitch).props('id')).toBe('energyEnabled')
		expect(items[1].findComponent(NcTextField).exists()).toBe(true)
		expect(items[2].findComponent(NcCheckboxRadioSwitch).props('id')).toBe('loadCompletedOnStart')
		expect(items[2].find('#completedMonths').exists()).toBe(true)
		expect(items[3].findAllComponents(NcCheckboxRadioSwitch).map(component => component.props('id')))
			.toEqual(['completionSoundEnabled', 'deletionSoundEnabled'])
		expect(items[3].find('#completionSound').exists()).toBe(true)
		wrapper.unmount()
	})

	it('saves the default list when selecting a calendar', async () => {
		const calendars = [
			{ id: 'calendar-1', displayName: 'Personal' },
			{ id: 'calendar-2', displayName: 'Work' },
		]
		const { wrapper, setSetting } = mountSettings({}, { calendars, defaultCalendar: calendars[0] })
		const select = wrapper.find('#defaultCalendar')

		expect(select.findAll('option').map(option => option.text())).toEqual(['Personal', 'Work'])
		await select.setValue('calendar-2')

		expect(setSetting.mock.calls[0][1]).toEqual({ type: 'defaultCalendarId', value: 'calendar-2' })
		wrapper.unmount()
	})

	it('saves the visibility when changing a smart collection', async () => {
		const collections = [
			{ id: 'starred', displayName: 'Important', show: 1, icon: 'span' },
		]
		const { wrapper, setVisibility } = mountSettings({}, { collections })
		const select = wrapper.find('#visibilityCollection-starred')

		expect(select.exists()).toBe(true)
		await select.setValue('0')

		expect(setVisibility.mock.calls[0][1]).toEqual({ id: 'starred', show: 0 })
		wrapper.unmount()
	})

	it('registers the settings page as a main content route', async () => {
		const { routes } = await import('../../../../../src/router.js')
		const settingsRoute = routes.find(route => route.name === 'settings')

		expect(settingsRoute?.path).toBe('/settings')
		expect(settingsRoute?.component).toBe(Settings)
	})
})
