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
import { loadICS } from '../../../assets/loadAsset.js'

import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../../src/store/cdav-requests.js', () => ({
	findVTODObyState: vi.fn(),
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
