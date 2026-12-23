/**
 * Nextcloud - Tasks
 *
 * @author Raimund Schlüßler
 *
 * @copyright 2018 Raimund Schlüßler <raimund.schluessler@mailbox.org>
 *
 * @copyright 2018 Vadim Nicolai <contact@vadimnicolai.com>
 *
 * This library is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This library is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library. If not, see <http://www.gnu.org/licenses/>.
 *
 */
'use strict'

import Requests from '../services/requests.js'
import { COMPLETED_MONTHS_OPTIONS, DEFAULT_COMPLETED_MONTHS } from '../utils/completedTasks.js'
import {
	DEFAULT_COMPLETION_SOUND,
	isCompletionSoundEnabled,
	isDeletionSoundEnabled,
	normalizeCompletionSound,
} from '../utils/soundEffects.js'

import { loadState } from '@nextcloud/initial-state'
import { generateUrl } from '@nextcloud/router'

const state = {
	settings: {
		sortOrder: 'default',
		sortDirection: false,
		loadCompletedOnStart: false,
		completedMonths: DEFAULT_COMPLETED_MONTHS,
		completionSoundEnabled: true,
		completionSound: DEFAULT_COMPLETION_SOUND,
		deletionSoundEnabled: true,
	},
}

const getters = {
	/**
	 * Returns the sort order how to sort tasks
	 *
	 * @param {object} state The store data
	 * @return {string} The sort order
	 */
	sortOrder: (state) => state.settings.sortOrder,

	/**
	 * Returns the sort direction how to sort tasks
	 *
	 * @param {object} state The store data
	 * @return {string} The sort direction
	 */
	sortDirection: (state) => state.settings.sortDirection,

	/**
	 * Returns if all-day is default
	 *
	 * @param {object} state The store data
	 * @return {string} Whether all-day is default
	 */
	allDay: (state) => state.settings.allDay,

	/**
	 * Returns the initial route
	 *
	 * @param {object} state The store data
	 * @return {string} Whether all-day is default
	 */
	initialRoute: (state) => state.settings.initialRoute,

	/**
	 * Returns whether we can show tasks in the Calendar app
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether we can show tasks in Calendar app
	 */
	showTaskInCalendar: (state) => state.settings.calendarEnabled && state.settings.showTasks,

	/**
	 * Returns the current view of the Calendar app
	 *
	 * @param {object} state The store data
	 * @return {string} The current view of the Calendar app
	 */
	calendarView: (state) => state.settings.calendarView,

	/**
	 * Returns whether the energy management feature is enabled
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether energy management is enabled
	 */
	energyEnabled: (state) => !!state.settings.energyEnabled,

	/**
	 * Returns the daily energy budget
	 *
	 * @param {object} state The store data
	 * @return {number} The daily energy budget
	 */
	dailyEnergy: (state) => Number(state.settings.dailyEnergy) || 15,

	/**
	 * Returns whether completed tasks are loaded automatically on start
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether completed tasks are loaded automatically
	 */
	loadCompletedOnStart: (state) => !!state.settings.loadCompletedOnStart,

	/**
	 * Returns how many months of completed tasks are loaded automatically
	 *
	 * @param {object} state The store data
	 * @return {number} The period in months; 0 means all completed tasks
	 */
	completedMonths: (state) => {
		const months = Number(state.settings.completedMonths)
		return COMPLETED_MONTHS_OPTIONS.includes(months) ? months : DEFAULT_COMPLETED_MONTHS
	},

	/**
	 * Returns whether a sound is played when completing a task
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether the completion sound is enabled
	 */
	completionSoundEnabled: (state) => isCompletionSoundEnabled(state.settings.completionSoundEnabled),

	/**
	 * Returns the sound played when completing a task
	 *
	 * @param {object} state The store data
	 * @return {string} The id of the completion sound
	 */
	completionSound: (state) => normalizeCompletionSound(state.settings.completionSound),

	/**
	 * Returns whether a sound is played when deleting a task
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether the deletion sound is enabled
	 */
	deletionSoundEnabled: (state) => isDeletionSoundEnabled(state.settings.deletionSoundEnabled),
}

const mutations = {
	/**
	 * Sets all settings
	 *
	 * @param {object} state Default state
	 * @param {object} settings The settings object
	 */
	setSettings(state, settings) {
		state.settings = settings
	},

	/**
	 * Sets a setting value
	 *
	 * @param {object} state Default state
	 * @param {object} payload The setting object
	 */
	setSetting(state, payload) {
		state.settings[payload.type] = payload.value
	},
}

const actions = {
	/**
	 * Writes a setting to the server
	 *
	 * @param {object} context The store context
	 * @param {object} payload The setting to save
	 * @return {Promise}
	 */
	setSetting(context, payload) {
		context.commit('setSetting', payload)
		return new Promise(function() {
			Requests.post(generateUrl('apps/tasks/api/v1/settings/{type}', payload), { value: payload.value })
		})
	},

	/**
	 * Requests all app settings from the server
	 *
	 * @param {object} context The store object
	 * @param {object} context.commit The store mutations
	 */
	loadSettings({ commit }) {
		commit('setSettings', {
			defaultCalendarId: loadState('tasks', 'defaultCalendarId'),
			showHidden: loadState('tasks', 'showHidden'),
			sortOrder: loadState('tasks', 'sortOrder'),
			sortDirection: loadState('tasks', 'sortDirection'),
			allDay: loadState('tasks', 'allDay'),
			initialRoute: loadState('tasks', 'initialRoute'),
			energyEnabled: loadState('tasks', 'energyEnabled'),
			dailyEnergy: loadState('tasks', 'dailyEnergy'),
			loadCompletedOnStart: loadState('tasks', 'loadCompletedOnStart'),
			completedMonths: loadState('tasks', 'completedMonths'),
			completionSoundEnabled: loadState('tasks', 'completionSoundEnabled'),
			completionSound: loadState('tasks', 'completionSound'),
			deletionSoundEnabled: loadState('tasks', 'deletionSoundEnabled'),
			calendarEnabled: loadState('tasks', 'calendarEnabled'),
			showTasks: loadState('tasks', 'showTasks'),
			calendarView: loadState('tasks', 'calendarView'),
		})
	},
}

export default { state, getters, mutations, actions }
