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

import Dashboard from '../../../../src/views/Dashboard.vue'
import settingsModule from '../../../../src/store/settings.js'

import { flushPromises, shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../src/services/cdav.js', () => ({
	default: {
		connect: vi.fn(() => Promise.resolve()),
	},
}))

const initialStateKeys = [
	'defaultCalendarId',
	'showHidden',
	'sortOrder',
	'sortDirection',
	'allDay',
	'initialRoute',
	'energyEnabled',
	'dailyEnergy',
	'loadCompletedOnStart',
	'completedMonths',
	'completionSoundEnabled',
	'completionSound',
	'deletionSoundEnabled',
	'calendarEnabled',
	'showTasks',
	'calendarView',
]

const defaultSettings = {
	defaultCalendarId: 'personal',
	showHidden: false,
	sortOrder: 'default',
	sortDirection: false,
	allDay: false,
	initialRoute: '/collections/all',
	energyEnabled: false,
	dailyEnergy: 25,
	loadCompletedOnStart: false,
	completedMonths: 3,
	completionSoundEnabled: true,
	completionSound: 'bubble-medium',
	deletionSoundEnabled: true,
	calendarEnabled: false,
	showTasks: false,
	calendarView: 'dayGridMonth',
}

/**
 * Renders the initial state elements the PHP side provides to the page.
 *
 * @param {object} settings The initial state values
 */
const provideInitialState = (settings) => {
	initialStateKeys.forEach(key => {
		const element = document.createElement('input')
		element.type = 'hidden'
		element.id = `initial-state-tasks-${key}`
		element.value = btoa(JSON.stringify(settings[key]))
		document.body.appendChild(element)
	})
}

describe('Dashboard.vue', () => {
	let toggleCompleted

	beforeEach(() => {
		window._nc_initial_state = new Map()
		toggleCompleted = vi.fn(async () => {})
	})

	afterEach(() => {
		document.querySelectorAll('[id^="initial-state-tasks-"]').forEach(element => element.remove())
	})

	const createDashboardStore = () => createStore({
		modules: {
			settings: {
				state: { settings: { ...settingsModule.state.settings } },
				getters: settingsModule.getters,
				mutations: settingsModule.mutations,
				actions: settingsModule.actions,
			},
		},
		getters: {
			getTaskCalendars: () => [],
		},
		actions: {
			fetchCurrentUserPrincipal: vi.fn(),
			getCalendarsAndTrashBin: vi.fn(async () => ({ calendars: [{ supportsTasks: true, owner: 'user' }] })),
			fetchPrincipalByUrl: vi.fn(),
			appendCalendar: vi.fn(),
			getTasksFromCalendar: vi.fn(async () => []),
			toggleCompleted,
		},
	})

	const mountDashboard = (store) => shallowMount(Dashboard, {
		global: {
			plugins: [store],
		},
	})

	it('loads the user settings so a disabled completion sound is respected', async () => {
		provideInitialState({
			...defaultSettings,
			completionSoundEnabled: false,
			completionSound: 'beep',
			deletionSoundEnabled: false,
		})
		const store = createDashboardStore()
		expect(store.getters.completionSoundEnabled).toBe(true)
		expect(store.getters.deletionSoundEnabled).toBe(true)

		const wrapper = mountDashboard(store)
		await flushPromises()

		expect(store.getters.completionSoundEnabled).toBe(false)
		expect(store.getters.completionSound).toBe('beep')
		expect(store.getters.deletionSoundEnabled).toBe(false)
		expect(store.state.settings.settings.defaultCalendarId).toBe('personal')
		wrapper.unmount()
	})

	it('loads the configured completion sound from the initial state', async () => {
		provideInitialState({
			...defaultSettings,
			completionSoundEnabled: true,
			completionSound: 'coin-collect',
		})
		const store = createDashboardStore()

		const wrapper = mountDashboard(store)
		await flushPromises()

		expect(store.getters.completionSoundEnabled).toBe(true)
		expect(store.getters.completionSound).toBe('coin-collect')
		wrapper.unmount()
	})

	it('completes a task from the widget using the loaded settings', async () => {
		provideInitialState({
			...defaultSettings,
			completionSoundEnabled: false,
			completionSound: 'beep',
		})
		const store = createDashboardStore()
		const wrapper = mountDashboard(store)
		await flushPromises()
		const task = { uid: 'task-1', summary: 'Lavar os pratos' }

		await wrapper.vm.onMarkAsDone(task)

		expect(toggleCompleted.mock.calls[0][1]).toBe(task)
		// The settings stay loaded for the store action that plays the sound.
		expect(store.state.settings.settings.completionSoundEnabled).toBe(false)
		wrapper.unmount()
	})
})
