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

import ListItemCalendar from '../../../../src/components/AppNavigation/ListItemCalendar.vue'

import { shallowMount } from '@vue/test-utils'
import { createStore } from 'vuex'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const soundState = vi.hoisted(() => ({ playTaskDeletionSound: vi.fn() }))

vi.mock('../../../../src/utils/soundEffects.js', () => ({
	playTaskDeletionSound: soundState.playTaskDeletionSound,
}))

const createCalendar = (overrides = {}) => ({
	id: 'calendar-1',
	url: 'calendar-1/',
	displayName: 'Lista',
	color: '#123456',
	owner: 'user',
	enabled: true,
	isSharedWithMe: false,
	readOnly: false,
	supportsEvents: false,
	shares: [],
	canBeShared: false,
	tasks: {},
	...overrides,
})

const mountItem = (calendar) => {
	const deleteCalendar = vi.fn(async () => {})
	const store = createStore({
		modules: {
			settings: {
				state: { settings: { deletionSoundEnabled: true } },
			},
		},
		getters: {
			getCalendarCount: () => () => 0,
			isCalendarNameUsed: () => () => false,
			getTaskByUri: () => () => null,
			getPrincipalByUrl: () => () => null,
		},
		actions: {
			changeCalendar: vi.fn(),
			deleteCalendar,
			moveTask: vi.fn(),
		},
	})
	const wrapper = shallowMount(ListItemCalendar, {
		props: { calendar },
		global: {
			plugins: [store],
		},
	})
	return { wrapper, deleteCalendar }
}

describe('ListItemCalendar.vue', () => {
	beforeEach(() => {
		soundState.playTaskDeletionSound.mockClear()
	})

	it('plays the deletion sound when scheduling the deletion of a list', async () => {
		vi.useFakeTimers()
		try {
			const calendar = createCalendar()
			const { wrapper, deleteCalendar } = mountItem(calendar)

			wrapper.vm.scheduleDelete()
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledWith({ deletionSoundEnabled: true })

			await vi.advanceTimersByTimeAsync(7000)
			expect(deleteCalendar).toHaveBeenCalledTimes(1)
			expect(deleteCalendar.mock.calls[0][1]).toEqual(calendar)
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
			wrapper.unmount()
		} finally {
			vi.useRealTimers()
		}
	})

	it('plays only once when a scheduled list deletion is cancelled', async () => {
		vi.useFakeTimers()
		try {
			const { wrapper, deleteCalendar } = mountItem(createCalendar())

			wrapper.vm.scheduleDelete()
			wrapper.vm.cancelDelete()
			await vi.advanceTimersByTimeAsync(7000)

			expect(deleteCalendar).not.toHaveBeenCalled()
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
			wrapper.unmount()
		} finally {
			vi.useRealTimers()
		}
	})

	it('does not play when unsharing a shared list', () => {
		const { wrapper, deleteCalendar } = mountItem(createCalendar({ isSharedWithMe: true }))

		wrapper.vm.scheduleDelete()
		wrapper.vm.cancelDelete()

		expect(deleteCalendar).not.toHaveBeenCalled()
		expect(soundState.playTaskDeletionSound).not.toHaveBeenCalled()
		wrapper.unmount()
	})
})
