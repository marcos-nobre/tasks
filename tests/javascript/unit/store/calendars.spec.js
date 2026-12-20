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

import calendars, { Calendar } from '../../../../src/store/calendars.js'
import { findVTODObyState } from '../../../../src/store/cdav-requests.js'
import Task from '../../../../src/models/task.js'
import { loadICS } from '../../../assets/loadAsset.js'

import { beforeEach, describe, expect, it, vi } from 'vitest'

const soundState = vi.hoisted(() => ({ playTaskDeletionSound: vi.fn() }))

vi.mock('../../../../src/store/cdav-requests.js', () => ({
	findVTODObyState: vi.fn(),
}))

vi.mock('../../../../src/utils/soundEffects.js', () => ({
	playTaskDeletionSound: soundState.playTaskDeletionSound,
}))

const createCalendar = () => Calendar({
	url: 'calendar-1/tmp',
	displayname: 'Calendar 1',
	color: '#123456',
	owner: 'user',
	enabled: true,
	isWriteable: () => true,
	isShareable: () => true,
	shares: [],
	components: ['VTODO'],
})

const createContext = () => ({
	state: {},
	getters: {
		getTasksByParent: () => [],
		getTaskByUid: () => null,
	},
	commit: vi.fn(),
	dispatch: vi.fn(async () => {}),
})

const vtodoResponse = (vCalendar, url) => ({
	data: vCalendar,
	url,
	etag: 'etag-1',
	update: vi.fn(async () => {}),
})

const appendedTasks = (context) => context.commit.mock.calls
	.filter(([type]) => type === 'appendTasksToCalendar')
	.flatMap(([, { tasks }]) => tasks)

describe('store/calendars - getTasksFromCalendar with cyclic related-to', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('clears a self-referencing related-to and updates the task', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/vcalendar-related-to-self'), 'calendar-1/self.ics'),
		])
		const context = createContext()
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

		await calendars.actions.getTasksFromCalendar(context, { calendar })

		expect(warn).toHaveBeenCalled()
		warn.mockRestore()
		const [task] = appendedTasks(context)
		expect(task.related).toBeNull()
		expect(task.vtodo.hasProperty('related-to')).toBe(false)
		expect(task.subTasks[task.uid]).toBeUndefined()
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', task)
		expect(context.dispatch).toHaveBeenCalledTimes(1)
	})

	it('does not touch tasks without a related-to link', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/vcalendar-default'), 'calendar-1/default.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar })

		const [task] = appendedTasks(context)
		expect(task.related).toBeNull()
		expect(context.dispatch).not.toHaveBeenCalled()
	})

	it('keeps a valid subtask chain and does not update anything', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo3'), 'calendar-1/parent.ics'),
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo3_1'), 'calendar-1/child.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar })

		const tasks = appendedTasks(context)
		const parent = tasks.find(task => task.uid === 'pwen4kz20g')
		const child = tasks.find(task => task.uid === 'pwen4kz23g')
		expect(child.related).toBe('pwen4kz20g')
		expect(parent.subTasks[child.uid]).toBe(child)
		expect(context.dispatch).not.toHaveBeenCalled()
	})

	it('keeps a link to a parent task that is not loaded', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo3_1'), 'calendar-1/child.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar })

		const [child] = appendedTasks(context)
		expect(child.related).toBe('pwen4kz20g')
		expect(context.dispatch).not.toHaveBeenCalled()
	})
})

describe('store/calendars - related completed queries and calendar cleanup', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it('loads the parent, not the calendar, when querying completed subtasks', async () => {
		const calendar = createCalendar()
		const parent = new Task(loadICS('vcalendars/calendar1/vcalendar-vtodo4'), calendar)
		calendar.tasks[parent.key] = parent
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo4_1'), 'calendar-1/child.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, related: parent.uid })

		expect(calendar.loadedCompleted).toBe(false)
		expect(parent.loadedCompleted).toBe(true)
	})

	it('marks the calendar when completed tasks of the whole calendar are loaded', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo5'), 'calendar-1/done.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true })

		expect(calendar.loadedCompleted).toBe(true)
	})

	it('marks the calendar when all completed tasks are loaded without a time range', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo5'), 'calendar-1/done.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, completedSince: null })

		expect(findVTODObyState).toHaveBeenCalledWith(calendar, true, null, null)
		expect(calendar.loadedCompleted).toBe(true)
	})

	it('keeps the calendar incomplete when completed tasks are loaded for a period', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo5'), 'calendar-1/done.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, completedSince: '20190101T000000Z' })

		expect(findVTODObyState).toHaveBeenCalledWith(calendar, true, null, '20190101T000000Z')
		expect(calendar.loadedCompleted).toBe(false)
		expect(appendedTasks(context).map(task => task.uid)).toEqual(['pwen4kz40g'])
	})

	it('drops completed tasks older than the requested period', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockResolvedValue([
			vtodoResponse(loadICS('vcalendars/calendar1/vcalendar-vtodo5'), 'calendar-1/done.ics'),
		])
		const context = createContext()

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, completedSince: '20200101T000000Z' })

		expect(appendedTasks(context)).toHaveLength(0)
		expect(calendar.loadedCompleted).toBe(false)
	})

	it('keeps the calendar when a completed tasks query fails', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockRejectedValue(new Error('Network error'))
		const context = createContext()
		const error = vi.spyOn(console, 'error').mockImplementation(() => {})

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, completedSince: '20190101T000000Z' })

		error.mockRestore()
		expect(context.commit).not.toHaveBeenCalledWith('deleteCalendar', calendar)
		expect(calendar.loadedCompleted).toBe(false)
	})

	it('keeps the calendar when a completed subtasks query fails', async () => {
		const calendar = createCalendar()
		const parent = new Task(loadICS('vcalendars/calendar1/vcalendar-vtodo4'), calendar)
		calendar.tasks[parent.key] = parent
		findVTODObyState.mockRejectedValue(new Error('Network error'))
		const context = createContext()
		const error = vi.spyOn(console, 'error').mockImplementation(() => {})

		await calendars.actions.getTasksFromCalendar(context, { calendar, completed: true, related: parent.uid })

		error.mockRestore()
		expect(context.commit).not.toHaveBeenCalledWith('deleteCalendar', calendar)
		expect(calendar.loadedCompleted).toBe(false)
		expect(parent.loadedCompleted).toBe(false)
	})

	it('removes the calendar when the initial calendar load fails', async () => {
		const calendar = createCalendar()
		findVTODObyState.mockRejectedValue(new Error('Network error'))
		const context = createContext()
		const error = vi.spyOn(console, 'error').mockImplementation(() => {})

		await calendars.actions.getTasksFromCalendar(context, { calendar })

		error.mockRestore()
		expect(context.commit).toHaveBeenCalledWith('deleteCalendar', calendar)
	})

	it('does not remove another calendar when the calendar is unknown', () => {
		const first = createCalendar()
		const second = createCalendar()
		const state = { calendars: [first, second] }

		calendars.mutations.deleteCalendar(state, createCalendar())

		expect(state.calendars).toEqual([first, second])
	})

	it('removes the given calendar', () => {
		const first = createCalendar()
		const second = createCalendar()
		const state = { calendars: [first, second] }

		calendars.mutations.deleteCalendar(state, second)

		expect(state.calendars).toEqual([first])
	})
})

describe('store/calendars - deletion sound', () => {
	beforeEach(() => {
		soundState.playTaskDeletionSound.mockClear()
	})

	it('plays the deletion sound when deleting a calendar permanently', async () => {
		const calendar = { delete: vi.fn(async () => {}) }
		const settings = { deletionSoundEnabled: true }
		const context = createContext()
		context.rootState = { settings: { settings } }

		await calendars.actions.deleteCalendarPermanently(context, { calendar })

		expect(calendar.delete).toHaveBeenCalledWith({ 'X-NC-CalDAV-No-Trashbin': 1 })
		expect(context.commit).toHaveBeenCalledWith('removeDeletedCalendar', { calendar })
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledWith(settings)
	})

	it('plays the deletion sound when deleting a calendar object permanently', async () => {
		const vobject = { dav: { delete: vi.fn(async () => {}) } }
		const settings = { deletionSoundEnabled: true }
		const context = createContext()
		context.rootState = { settings: { settings } }

		await calendars.actions.deleteCalendarObjectPermanently(context, { vobject })

		expect(vobject.dav.delete).toHaveBeenCalledWith({ 'X-NC-CalDAV-No-Trashbin': 1 })
		expect(context.commit).toHaveBeenCalledWith('removeDeletedCalendarObject', { vobject })
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledWith(settings)
	})
})
