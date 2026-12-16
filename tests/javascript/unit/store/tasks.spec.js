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

import Task from '../../../../src/models/task.js'
import tasksModule from '../../../../src/store/tasks.js'
import { loadICS } from '../../../assets/loadAsset.js'

import moment from '@nextcloud/moment'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const { actions, mutations } = tasksModule

const l10nState = vi.hoisted(() => ({ language: 'pt_BR' }))

vi.mock('@nextcloud/l10n', async (importOriginal) => {
	const actual = await importOriginal()
	return {
		...actual,
		getLanguage: () => l10nState.language,
	}
})

const createCalendar = () => ({
	readOnly: false,
	dav: {
		createVObject: vi.fn(async (vData) => ({ data: vData, url: 'calendar-1/new-task.ics', etag: 'etag-1' })),
	},
})

const createContext = () => ({
	state: {},
	rootState: { settings: { settings: {} } },
	getters: {
		getParentTask: () => null,
		getTaskByUid: () => null,
	},
	commit: vi.fn(),
	dispatch: vi.fn(async () => {}),
})

const createdTasks = (context) => context.commit.mock.calls
	.filter(([type]) => type === 'appendTask')
	.map(([, task]) => task)

describe('store/tasks - createTask keywords', () => {
	beforeEach(() => {
		l10nState.language = 'pt_BR'
		globalThis.appVersion = '0.18.1'
	})

	afterAll(() => {
		delete globalThis.appVersion
	})

	it('sets an all-day due date from @hoje', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Lavar os pratos @hoje', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Lavar os pratos')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T00:00:00')
		expect(task.allDay).toBe(true)
		expect(task.recurrenceRule.frequency).toBe('NONE')

		const vData = calendar.dav.createVObject.mock.calls[0][0]
		expect(vData).toContain('SUMMARY:Lavar os pratos')
		expect(vData).not.toContain('hoje')
		expect(vData).toMatch(/DUE;VALUE=DATE:20190101/)
	})

	it('parses tags and keywords together', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Lavar #casa @hoje', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Lavar')
		expect(task.tags).toEqual(['casa'])
	})

	it('creates a weekly recurring task from a weekday keyword', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Academia toda sex', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Academia')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-04T00:00:00')
		expect(task.allDay).toBe(true)
		expect(task.isRecurring).toBe(true)
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.byDay).toEqual(['FR'])

		const vData = calendar.dav.createVObject.mock.calls[0][0]
		expect(vData).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR')
	})

	it('creates a timed task from an explicit hour keyword', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Reunião @hoje 15h', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Reunião')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T15:00:00')
		expect(task.allDay).toBe(false)

		const vData = calendar.dav.createVObject.mock.calls[0][0]
		// Dates are stored in UTC, so compute the expected value independent of the host timezone
		const expectedUtc = moment('2019-01-01T15:00:00').utc().format('YYYYMMDDTHHmmss')
		expect(vData).toContain(`DUE:${expectedUtc}Z`)
	})

	it('lets keywords override the caller defaults', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, {
			summary: 'Pagar conta amanhã',
			calendar,
			due: '2019-01-01T00:00:00',
			allDay: true,
		})

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Pagar conta')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-02T00:00:00')
		expect(task.allDay).toBe(true)
	})

	it('keeps caller defaults when no keyword is present', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, {
			summary: 'Tarefa comum',
			calendar,
			due: '2019-01-01T00:00:00',
			allDay: true,
		})

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Tarefa comum')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T00:00:00')
		expect(task.allDay).toBe(true)
		expect(task.recurrenceRule.frequency).toBe('NONE')
	})

	it('uses the English keywords for an English user language', async () => {
		l10nState.language = 'en'
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Gym every friday', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Gym')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-04T00:00:00')
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.byDay).toEqual(['FR'])
	})

	it('creates recurring tasks with interval and business day keywords', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Relatório a cada 3 meses', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Relatório')
		expect(task.recurrenceRule.frequency).toBe('MONTHLY')
		expect(task.recurrenceRule.interval).toBe(3)
		expect(calendar.dav.createVObject.mock.calls[0][0]).toContain('INTERVAL=3')

		const calendar2 = createCalendar()
		const context2 = createContext()
		await actions.createTask(context2, { summary: 'Fechamento todo primeiro dia útil', calendar: calendar2 })
		const [task2] = createdTasks(context2)
		expect(task2.summary).toBe('Fechamento')
		expect(task2.recurrenceRule.frequency).toBe('MONTHLY')
		expect(task2.recurrenceRule.bySetPosition).toBe(1)
		expect(calendar2.dav.createVObject.mock.calls[0][0]).toContain('BYSETPOS=1')
	})

	it('creates tasks with numeric due dates', async () => {
		const calendar = createCalendar()
		const context = createContext()
		await actions.createTask(context, { summary: 'Lavar a louça 04/12', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Lavar a louça')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-12-04T00:00:00')
		expect(task.allDay).toBe(true)
		expect(calendar.dav.createVObject.mock.calls[0][0]).toContain('DUE;VALUE=DATE:20191204')

		const calendar2 = createCalendar()
		const context2 = createContext()
		await actions.createTask(context2, { summary: 'Reunião 04/01/2027 15h', calendar: calendar2 })

		const [task2] = createdTasks(context2)
		expect(task2.summary).toBe('Reunião')
		expect(task2.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2027-01-04T15:00:00')
		expect(task2.allDay).toBe(false)
		const expectedUtc = moment('2027-01-04T15:00:00').utc().format('YYYYMMDDTHHmmss')
		expect(calendar2.dav.createVObject.mock.calls[0][0]).toContain(`DUE:${expectedUtc}Z`)
	})
})

const createEditableTask = (fixture = 'vcalendars/vcalendar-default') => {
	const calendar = { readOnly: false, isSharedWithMe: false }
	const task = new Task(loadICS(fixture), calendar)
	task.dav = { update: vi.fn(async () => {}) }
	return task
}

const createMutationContext = () => {
	const state = {}
	return {
		state,
		rootState: { settings: { settings: {} } },
		getters: {},
		commit: vi.fn((type, payload) => {
			if (mutations[type]) {
				mutations[type](state, payload)
			}
		}),
		dispatch: vi.fn(async () => {}),
	}
}

describe('store/tasks - setSummary keywords', () => {
	beforeEach(() => {
		l10nState.language = 'pt_BR'
	})

	it('applies date keywords when editing a task summary', async () => {
		const task = createEditableTask()
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Lavar os pratos @hoje' })

		expect(task.summary).toBe('Lavar os pratos')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T00:00:00')
		expect(task.allDay).toBe(true)
		expect(context.dispatch).toHaveBeenCalledTimes(1)
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', task)
	})

	it('applies recurrence and time keywords when editing a task summary', async () => {
		const task = createEditableTask()
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Academia toda sex 9h' })

		expect(task.summary).toBe('Academia')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-04T09:00:00')
		expect(task.allDay).toBe(false)
		expect(task.isRecurring).toBe(true)
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.byDay).toEqual(['FR'])
		expect(context.dispatch).toHaveBeenCalledTimes(1)
	})

	it('merges tags from the edited summary without duplicates', async () => {
		const task = createEditableTask()
		task.tags = ['casa']
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Comprar #casa #mercado #mercado pão @amanhã' })

		expect(task.summary).toBe('Comprar pão')
		expect(task.tags).toEqual(['casa', 'mercado'])
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-02T00:00:00')
	})

	it('overwrites an existing recurrence rule when a keyword is present', async () => {
		const task = createEditableTask('vcalendars/vcalendar-recurring-weekly')
		const context = createMutationContext()

		expect(task.isRecurring).toBe(true)
		expect(task.recurrenceRule.interval).toBe(2)

		await actions.setSummary(context, { task, summary: 'Academia toda sex' })

		expect(task.summary).toBe('Academia')
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.interval).toBe(1)
		expect(task.recurrenceRule.byDay).toEqual(['FR'])
		expect(context.dispatch).toHaveBeenCalledTimes(1)
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', task)
	})

	it('overwrites an existing due date when a keyword is present', async () => {
		const task = createEditableTask('vcalendars/calendar1/vcalendar-vtodo1')
		const context = createMutationContext()

		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T12:34:00')

		await actions.setSummary(context, { task, summary: 'Pagar conta amanhã' })

		expect(task.summary).toBe('Pagar conta')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-02T00:00:00')
		expect(task.allDay).toBe(true)
	})

	it('keeps existing fields when the edited summary has no keyword', async () => {
		const task = createEditableTask('vcalendars/calendar1/vcalendar-vtodo1')
		task.tags = ['antiga']
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Só renomear' })

		expect(task.summary).toBe('Só renomear')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T12:34:00')
		expect(task.tags).toEqual(['antiga'])
		expect(task.isRecurring).toBe(false)
	})
})
