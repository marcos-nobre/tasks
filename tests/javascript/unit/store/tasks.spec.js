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

import calendarsModule from '../../../../src/store/calendars.js'
import Task from '../../../../src/models/task.js'
import tasksModule from '../../../../src/store/tasks.js'
import { loadICS } from '../../../assets/loadAsset.js'

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import moment from '@nextcloud/moment'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

const { actions, mutations } = tasksModule

const l10nState = vi.hoisted(() => ({ language: 'pt_BR' }))
const soundState = vi.hoisted(() => ({
	playTaskCompletionSound: vi.fn(),
	playTaskDeletionSound: vi.fn(),
}))

vi.mock('@nextcloud/l10n', async (importOriginal) => {
	const actual = await importOriginal()
	return {
		...actual,
		getLanguage: () => l10nState.language,
	}
})

vi.mock('../../../../src/utils/soundEffects.js', () => ({
	playTaskCompletionSound: soundState.playTaskCompletionSound,
	playTaskDeletionSound: soundState.playTaskDeletionSound,
}))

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

const createFakeTask = (overrides = {}) => ({
	key: overrides.key || 'task',
	uid: overrides.uid ?? overrides.key ?? 'task',
	related: null,
	subTasks: {},
	summary: overrides.summary || 'Task',
	closed: false,
	completed: false,
	completedDateMoment: moment.invalid(),
	startMoment: moment.invalid(),
	dueMoment: moment.invalid(),
	energy: 0,
	energyTime: 0,
	energyComplexity: 0,
	calendar: { readOnly: false, isSharedWithMe: false },
	class: 'PUBLIC',
	...overrides,
})

describe('store/tasks - energy getters', () => {
	// The test clock is fixed at 2019-01-01T12:34:56
	const today = moment()

	it('sums energy (average ratings) of tasks completed today', () => {
		const tasks = [
			createFakeTask({ key: '1', completed: true, closed: true, completedDateMoment: moment(today), energy: 2.5 }),
			createFakeTask({ key: '2', completed: true, closed: true, completedDateMoment: moment(today).subtract(1, 'day'), energy: 4 }),
			createFakeTask({ key: '3', completed: true, closed: true, completedDateMoment: moment(today), energy: 0 }),
			createFakeTask({ key: '4' }),
		]
		const getters = { getAllTasks: tasks }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		expect(energyTodayTasks.map(task => task.key)).toEqual(['1'])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(2.5)
	})

	it('sums energy of open tasks scheduled for today or overdue', () => {
		const tasks = [
			createFakeTask({ key: 'today', dueMoment: moment(today), energy: 1.5 }),
			createFakeTask({ key: 'overdue', startMoment: moment(today).subtract(5, 'days'), energy: 4 }),
			createFakeTask({ key: 'tomorrow', dueMoment: moment(today).add(1, 'day'), energy: 3 }),
			createFakeTask({ key: 'closed', closed: true, dueMoment: moment(today), energy: 3 }),
			createFakeTask({ key: 'unrated', dueMoment: moment(today), energy: 0 }),
			createFakeTask({ key: 'nodate', energy: 2 }),
		]
		const getters = { getAllTasks: tasks }
		const energyPlannedTodayTasks = tasksModule.getters.energyPlannedTodayTasks({}, getters)
		expect(energyPlannedTodayTasks.map(task => task.key)).toEqual(['today', 'overdue'])
		expect(tasksModule.getters.energyPlannedToday({}, { energyPlannedTodayTasks })).toBe(5.5)
	})

	it('does not count a task completed today in the forecast', () => {
		const completedToday = createFakeTask({
			key: 'done',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			dueMoment: moment(today),
			energy: 3,
		})
		const getters = { getAllTasks: [completedToday] }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		const energyPlannedTodayTasks = tasksModule.getters.energyPlannedTodayTasks({}, getters)
		expect(energyTodayTasks).toHaveLength(1)
		expect(energyPlannedTodayTasks).toHaveLength(0)
	})

	it('counts a completed task tree once, using the parent rating when present', () => {
		const child1 = createFakeTask({
			key: 'child1',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 2,
		})
		const child2 = createFakeTask({
			key: 'child2',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 3,
		})
		const parent = createFakeTask({
			key: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 4,
			subTasks: { child1, child2 },
		})
		const tasks = [parent, child1, child2]
		const getters = { getAllTasks: tasks }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		expect(energyTodayTasks.map(task => task.key)).toEqual(['parent'])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(4)
	})

	it('sums subtasks into an unrated completed parent', () => {
		const child1 = createFakeTask({
			key: 'child1',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 2,
		})
		const child2 = createFakeTask({
			key: 'child2',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 3,
		})
		const parent = createFakeTask({
			key: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 0,
			subTasks: { child1, child2 },
		})
		const tasks = [parent, child1, child2]
		const getters = { getAllTasks: tasks }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		expect(energyTodayTasks.map(task => task.key)).toEqual(['parent'])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(5)
	})

	it('counts a completed child alone when the parent is not in the bucket', () => {
		const child = createFakeTask({
			key: 'child',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 2,
		})
		const parent = createFakeTask({
			key: 'parent',
			closed: false,
			energy: 0,
			subTasks: { child },
		})
		const tasks = [parent, child]
		const getters = { getAllTasks: tasks }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		expect(energyTodayTasks.map(task => task.key)).toEqual(['child'])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(2)
	})

	it('does not double count parent and children scheduled for today', () => {
		const child1 = createFakeTask({
			key: 'child1',
			related: 'parent',
			dueMoment: moment(today),
			energy: 1.5,
		})
		const child2 = createFakeTask({
			key: 'child2',
			related: 'parent',
			dueMoment: moment(today),
			energy: 2.5,
		})
		const parent = createFakeTask({
			key: 'parent',
			dueMoment: moment(today),
			energy: 0,
			subTasks: { child1, child2 },
		})
		const tasks = [parent, child1, child2]
		const getters = { getAllTasks: tasks }
		const energyPlannedTodayTasks = tasksModule.getters.energyPlannedTodayTasks({}, getters)
		expect(energyPlannedTodayTasks.map(task => task.key)).toEqual(['parent'])
		expect(tasksModule.getters.energyPlannedToday({}, { energyPlannedTodayTasks })).toBe(4)
	})

	it('does not plan subtasks already completed today again through the parent', () => {
		const childDone = createFakeTask({
			key: 'childDone',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 3,
		})
		const childOpen = createFakeTask({
			key: 'childOpen',
			related: 'parent',
			dueMoment: moment(today),
			energy: 2,
		})
		const parent = createFakeTask({
			key: 'parent',
			dueMoment: moment(today),
			energy: 0,
			subTasks: { childDone, childOpen },
		})
		const tasks = [parent, childDone, childOpen]
		const getters = { getAllTasks: tasks }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		const energyPlannedTodayTasks = tasksModule.getters.energyPlannedTodayTasks({}, getters)
		expect(energyTodayTasks.map(task => task.key)).toEqual(['childDone'])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(3)
		expect(energyPlannedTodayTasks.map(task => task.key)).toEqual(['parent'])
		expect(tasksModule.getters.energyPlannedToday({}, { energyPlannedTodayTasks })).toBe(2)
		const days = tasksModule.getters.energyPlannedByDay({}, getters)
		expect(days[0].tasks.map(task => task.key)).toEqual(['parent'])
		expect(days[0].energy).toBe(2)
	})

	it('groups planned energy by day for the next seven days', () => {
		const tasks = [
			createFakeTask({ key: 'today', dueMoment: moment(today), energy: 1.5 }),
			createFakeTask({ key: 'overdue', startMoment: moment(today).subtract(2, 'days'), energy: 4 }),
			createFakeTask({ key: 'tomorrow', dueMoment: moment(today).add(1, 'day'), energy: 3 }),
			createFakeTask({ key: 'later', startMoment: moment(today).add(3, 'days'), energy: 2 }),
			createFakeTask({ key: 'nextweek', dueMoment: moment(today).add(7, 'day'), energy: 5 }),
			createFakeTask({ key: 'nodate', energy: 2 }),
			createFakeTask({ key: 'unrated', dueMoment: moment(today), energy: 0 }),
			createFakeTask({ key: 'closed', closed: true, dueMoment: moment(today), energy: 6 }),
		]
		const getters = { getAllTasks: tasks }
		const days = tasksModule.getters.energyPlannedByDay({}, getters)

		expect(days).toHaveLength(7)
		expect(days[0].date.format('YYYY-MM-DD')).toBe('2019-01-01')
		expect(days[0].tasks.map(task => task.key)).toEqual(['today', 'overdue'])
		expect(days[0].energy).toBe(5.5)
		expect(days[0].overdue).toBe(true)
		expect(days[1].date.format('YYYY-MM-DD')).toBe('2019-01-02')
		expect(days[1].tasks.map(task => task.key)).toEqual(['tomorrow'])
		expect(days[1].energy).toBe(3)
		expect(days[1].overdue).toBe(false)
		expect(days[3].tasks.map(task => task.key)).toEqual(['later'])
		expect(days[3].energy).toBe(2)
		expect(days[6].tasks).toEqual([])
		expect(days[6].energy).toBe(0)
		expect(days.reduce((sum, day) => sum + day.energy, 0)).toBe(10.5)
	})

	it('does not flag overdue on today when only today tasks exist', () => {
		const tasks = [createFakeTask({ key: 'today', dueMoment: moment(today), energy: 2 })]
		const getters = { getAllTasks: tasks }
		const days = tasksModule.getters.energyPlannedByDay({}, getters)
		expect(days[0].overdue).toBe(false)
	})

	it('applies the task tree rule per day bucket', () => {
		const child1 = createFakeTask({
			key: 'child1',
			related: 'parent',
			dueMoment: moment(today),
			energy: 1.5,
		})
		const child2 = createFakeTask({
			key: 'child2',
			related: 'parent',
			dueMoment: moment(today),
			energy: 2.5,
		})
		const parent = createFakeTask({
			key: 'parent',
			dueMoment: moment(today),
			energy: 0,
			subTasks: { child1, child2 },
		})
		const tasks = [parent, child1, child2]
		const getters = { getAllTasks: tasks }
		const days = tasksModule.getters.energyPlannedByDay({}, getters)
		expect(days[0].tasks.map(task => task.key)).toEqual(['parent'])
		expect(days[0].energy).toBe(4)
	})

	it('does not count a subtask completed on another day in today\'s consumption', () => {
		const mondayChild = createFakeTask({
			key: 'mondayChild',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today).subtract(1, 'day'),
			energy: 3,
		})
		const parent = createFakeTask({
			key: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 0,
			subTasks: { mondayChild },
		})
		const getters = { getAllTasks: [parent, mondayChild] }
		const energyTodayTasks = tasksModule.getters.energyTodayTasks({}, getters)
		expect(energyTodayTasks).toEqual([])
		expect(tasksModule.getters.energyToday({}, { energyTodayTasks })).toBe(0)
	})
})

describe('store/tasks - derived energy history', () => {
	const completedOn = (date, overrides = {}) => createFakeTask({
		completed: true,
		closed: true,
		completedDateMoment: moment(date),
		...overrides,
	})

	it('derives the history from completed tasks using the same tree rules', () => {
		const mondayChild = completedOn('2018-12-31T10:00:00', {
			key: 'mondayChild',
			uid: 'mondayChild',
			related: 'parent',
			energy: 3,
		})
		const tuesdayChild = completedOn('2019-01-01T10:00:00', {
			key: 'tuesdayChild',
			uid: 'tuesdayChild',
			related: 'parent',
			energy: 2,
		})
		const parent = completedOn('2019-01-01T11:00:00', {
			key: 'parent',
			uid: 'parent',
			energy: 0,
			subTasks: { mondayChild, tuesdayChild },
		})
		const wednesday = completedOn('2019-01-02T10:00:00', {
			key: 'wednesday',
			uid: 'wednesday',
			energy: 4,
		})
		const getAllTasks = [parent, mondayChild, tuesdayChild, wednesday]

		const history = tasksModule.getters.energyHistory({}, {
			getAllTasks,
			energyHistoryStatus: 'ready',
		})

		expect(history).toEqual([
			{ date: '2018-12-31', consumed: 3, completedCount: 1 },
			{ date: '2019-01-01', consumed: 2, completedCount: 1 },
			{ date: '2019-01-02', consumed: 4, completedCount: 1 },
		])
	})

	it('keeps the history empty until the completed tasks finished loading', () => {
		const task = completedOn('2019-01-01T10:00:00', { key: 'done', energy: 4 })
		for (const energyHistoryStatus of ['idle', 'loading', 'error']) {
			expect(tasksModule.getters.energyHistory({}, {
				getAllTasks: [task],
				energyHistoryStatus,
			})).toEqual([])
		}
	})

	it('limits the history to the configured completed tasks period', () => {
		const oldTask = completedOn('2018-11-20T10:00:00', { key: 'old', uid: 'old', energy: 5 })
		const recentTask = completedOn('2018-12-31T10:00:00', { key: 'recent', uid: 'recent', energy: 2 })
		const getters = {
			getAllTasks: [oldTask, recentTask],
			energyHistoryStatus: 'ready',
		}

		expect(tasksModule.getters.energyHistory({}, getters, {}, { completedMonths: 1 })).toEqual([
			{ date: '2018-12-31', consumed: 2, completedCount: 1 },
		])
		expect(tasksModule.getters.energyHistory({}, getters, {}, { completedMonths: 0 })).toHaveLength(2)
	})

	it('stores the energy history loading status', () => {
		const state = { energyHistoryStatus: 'idle' }
		mutations.setEnergyHistoryStatus(state, 'error')
		expect(state.energyHistoryStatus).toBe('error')
		expect(tasksModule.getters.energyHistoryStatus({})).toBe('idle')
	})
})

describe('store/tasks - energy remaining and fitting tasks', () => {
	const today = moment()
	const rootStateFor = (dailyEnergy = 15) => ({
		settings: { settings: { dailyEnergy } },
	})

	it('computes the remaining energy for today and clamps it at zero', () => {
		const getters = { energyToday: 5, energyPlannedToday: 4 }
		expect(tasksModule.getters.energyRemainingToday({}, getters, rootStateFor(15), { dailyEnergy: 15 })).toBe(6)
		expect(tasksModule.getters.energyRemainingToday({}, { energyToday: 12, energyPlannedToday: 8 }, rootStateFor(15), { dailyEnergy: 15 })).toBe(0)
		expect(tasksModule.getters.energyRemainingToday({}, getters, {}, {})).toBe(6)
	})

	it('lists open tasks that fit in the remaining energy, ordered by day then energy', () => {
		const tasks = [
			createFakeTask({ key: 'tomorrow', dueMoment: moment(today).add(1, 'day'), energy: 2 }),
			createFakeTask({ key: 'later-high', dueMoment: moment(today).add(3, 'day'), energy: 4 }),
			createFakeTask({ key: 'later-low', dueMoment: moment(today).add(3, 'day'), energy: 1.5 }),
			createFakeTask({ key: 'today', dueMoment: moment(today), energy: 1 }),
			createFakeTask({ key: 'overdue', startMoment: moment(today).subtract(1, 'day'), energy: 1 }),
			createFakeTask({ key: 'too-big', dueMoment: moment(today).add(2, 'day'), energy: 7 }),
			createFakeTask({ key: 'unrated', dueMoment: moment(today).add(2, 'day'), energy: 0 }),
			createFakeTask({ key: 'closed', closed: true, dueMoment: moment(today).add(2, 'day'), energy: 1 }),
		]
		const getters = {
			getAllTasks: tasks,
			energyToday: 5,
			energyPlannedToday: 4,
			energyPlannedTodayTasks: [tasks[3], tasks[4]],
		}
		const fitting = tasksModule.getters.energyFittingTasks({}, getters, rootStateFor(15), { dailyEnergy: 15 })
		expect(fitting.map(task => task.key)).toEqual(['tomorrow', 'later-high', 'later-low'])
	})

	it('limits the fitting list to five tasks and honors the custom limit', () => {
		const tasks = Array.from({ length: 7 }, (_, index) => createFakeTask({
			key: `task-${index}`,
			dueMoment: moment(today).add(1, 'day'),
			energy: index + 1,
		}))
		const getters = {
			getAllTasks: tasks,
			energyToday: 0,
			energyPlannedToday: 0,
			energyPlannedTodayTasks: [],
		}
		const fitting = tasksModule.getters.energyFittingTasks({}, getters, rootStateFor(4), { dailyEnergy: 4 })
		expect(fitting.map(task => task.key)).toEqual(['task-3', 'task-2', 'task-1', 'task-0'])
		const limited = tasksModule.getters.energyFittingTasks({}, { ...getters, energyPlannedToday: 0 }, rootStateFor(15), { dailyEnergy: 15 })
		expect(limited).toHaveLength(5)
		expect(limited.map(task => task.key)).toEqual(['task-6', 'task-5', 'task-4', 'task-3', 'task-2'])
	})

	it('sizes a fitting task tree by its open energy only', () => {
		const childDone = createFakeTask({
			key: 'childDone',
			related: 'parent',
			completed: true,
			closed: true,
			completedDateMoment: moment(today),
			energy: 3,
		})
		const childOpen = createFakeTask({
			key: 'childOpen',
			related: 'parent',
			dueMoment: moment(today).add(1, 'day'),
			energy: 2,
		})
		const parent = createFakeTask({
			key: 'parent',
			dueMoment: moment(today).add(1, 'day'),
			energy: 0,
			subTasks: { childDone, childOpen },
		})
		const tasks = [parent, childDone, childOpen]
		const getters = {
			getAllTasks: tasks,
			energyToday: 0,
			energyPlannedToday: 0,
			energyPlannedTodayTasks: [],
		}
		const fitting = tasksModule.getters.energyFittingTasks({}, getters, rootStateFor(3), { dailyEnergy: 3 })
		expect(fitting.map(task => task.key)).toEqual(['parent'])
	})

	it('returns no fitting tasks when nothing remains today', () => {
		const tasks = [createFakeTask({ key: 'future', dueMoment: moment(today).add(1, 'day'), energy: 1 })]
		const getters = {
			getAllTasks: tasks,
			energyToday: 10,
			energyPlannedToday: 5,
			energyPlannedTodayTasks: [],
		}
		expect(tasksModule.getters.energyFittingTasks({}, getters, rootStateFor(15), { dailyEnergy: 15 })).toEqual([])
	})
})

describe('store/tasks - setEnergy action', () => {
	const energyICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Nextcloud Tasks
BEGIN:VTODO
UID:energy-action-task
SUMMARY:Energy action
END:VTODO
END:VCALENDAR`

	it('commits and updates the task', async () => {
		const Task = (await import('../../../../src/models/task.js')).default
		const task = new Task(energyICS, { readOnly: false, isSharedWithMe: false })
		const context = createContext()
		context.commit = vi.fn((type, payload) => {
			if (type === 'setEnergy') {
				tasksModule.mutations.setEnergy({}, payload)
			}
		})

		await actions.setEnergy(context, { task, time: 4, complexity: 2 })

		expect(task.energyTime).toBe(4)
		expect(task.energyComplexity).toBe(2)
		expect(task.energy).toBe(3)
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', task)
		expect(context.dispatch).toHaveBeenCalledWith('checkEnergyLimit', task)
	})

	it('ignores read-only tasks', async () => {
		const Task = (await import('../../../../src/models/task.js')).default
		const task = new Task(energyICS, { readOnly: true, isSharedWithMe: false })
		const context = createContext()

		await actions.setEnergy(context, { task, time: 3, complexity: 2 })

		expect(task.energyTime).toBe(0)
		expect(context.dispatch).not.toHaveBeenCalled()
	})

	it('does nothing when the values do not change', async () => {
		const Task = (await import('../../../../src/models/task.js')).default
		const task = new Task(energyICS, { readOnly: false, isSharedWithMe: false })
		const context = createContext()

		await actions.setEnergy(context, { task, time: 0, complexity: 0 })

		expect(context.commit).not.toHaveBeenCalled()
		expect(context.dispatch).not.toHaveBeenCalled()
	})
})

describe('store/tasks - energy keyword on createTask', () => {
	it('sets energy ratings from !duration/complexity', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Lavar !2/4', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Lavar')
		expect(task.energyTime).toBe(2)
		expect(task.energyComplexity).toBe(4)
		expect(task.energy).toBe(3)
		expect(task.due).toBe(null)
		expect(context.dispatch).toHaveBeenCalledWith('checkEnergyLimit', task)
	})

	it('combines energy and due date keywords', async () => {
		const calendar = createCalendar()
		const context = createContext()

		await actions.createTask(context, { summary: 'Lavar @hoje !4/2', calendar })

		const [task] = createdTasks(context)
		expect(task.summary).toBe('Lavar')
		expect(task.energyTime).toBe(4)
		expect(task.energyComplexity).toBe(2)
		expect(task.energy).toBe(3)
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T00:00:00')
		expect(task.allDay).toBe(true)
	})
})

describe('store/tasks - checkEnergyLimit action', () => {
	const createLimitContext = ({ energyEnabled = true, dailyEnergy = 25, task, today = 0, planned = 0 } = {}) => ({
		rootState: { settings: { settings: { energyEnabled, dailyEnergy } } },
		getters: {
			energyTodayTasks: today ? [task] : [],
			energyPlannedTodayTasks: planned ? [task] : [],
			energyToday: today,
			energyPlannedToday: planned,
		},
	})

	const collectEvents = async (run) => {
		const events = []
		const handler = (payload) => events.push(payload)
		subscribe('tasks:energy:limit-exceeded', handler)
		try {
			await run()
		} finally {
			unsubscribe('tasks:energy:limit-exceeded', handler)
		}
		return events
	}

	const task = { key: 'task' }

	it('emits an event when the task counts for today and the total exceeds the limit', async () => {
		const context = createLimitContext({ task, planned: 26 })
		const events = await collectEvents(() => actions.checkEnergyLimit(context, task))
		expect(events).toEqual([{ total: 26, limit: 25 }])
	})

	it('does not emit when energy management is disabled', async () => {
		const context = createLimitContext({ task, planned: 26, energyEnabled: false })
		const events = await collectEvents(() => actions.checkEnergyLimit(context, task))
		expect(events).toEqual([])
	})

	it('does not emit when the total is within the limit', async () => {
		const context = createLimitContext({ task, today: 12.5, planned: 12.5 })
		const events = await collectEvents(() => actions.checkEnergyLimit(context, task))
		expect(events).toEqual([])
	})

	it('falls back to the default limit of 15 when dailyEnergy is missing', async () => {
		const context = createLimitContext({ task, planned: 16, dailyEnergy: 0 })
		const events = await collectEvents(() => actions.checkEnergyLimit(context, task))
		expect(events).toEqual([{ total: 16, limit: 15 }])
	})

	it('does not emit when the task does not count for today', async () => {
		const otherTask = { key: 'other' }
		const context = createLimitContext({ task: otherTask, planned: 26 })
		const events = await collectEvents(() => actions.checkEnergyLimit(context, task))
		expect(events).toEqual([])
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

	it('applies energy keywords when editing a task summary', async () => {
		const task = createEditableTask()
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Lavar !2/3' })

		expect(task.summary).toBe('Lavar')
		expect(task.energyTime).toBe(2)
		expect(task.energyComplexity).toBe(3)
		expect(task.energy).toBe(2.5)
		expect(task.due).toBe(null)
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', task)
		expect(context.dispatch).toHaveBeenCalledWith('checkEnergyLimit', task)
		expect(context.dispatch).toHaveBeenCalledTimes(2)
	})

	it('combines energy and date keywords when editing a task summary', async () => {
		const task = createEditableTask()
		const context = createMutationContext()

		await actions.setSummary(context, { task, summary: 'Reunião @hoje !4/2' })

		expect(task.summary).toBe('Reunião')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T00:00:00')
		expect(task.allDay).toBe(true)
		expect(task.energyTime).toBe(4)
		expect(task.energyComplexity).toBe(2)
		expect(task.energy).toBe(3)
		expect(context.dispatch).toHaveBeenCalledWith('checkEnergyLimit', task)
	})

	it('keeps the existing due date when adding an energy keyword', async () => {
		const task = createEditableTask('vcalendars/calendar1/vcalendar-vtodo1')
		const context = createMutationContext()

		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T12:34:00')

		await actions.setSummary(context, { task, summary: 'Pagar !2/2' })

		expect(task.summary).toBe('Pagar')
		expect(task.dueMoment.format('YYYY-MM-DDTHH:mm:ss')).toBe('2019-01-01T12:34:00')
		expect(task.energyTime).toBe(2)
		expect(task.energyComplexity).toBe(2)
		expect(task.energy).toBe(2)
	})
})

describe('store/tasks - setTaskParent', () => {
	const createParentContext = (tasks) => {
		const byUid = new Map(tasks.map(task => [task.uid, task]))
		const context = createContext()
		context.getters = {
			getParentTask: (task) => tasks.find(search => search.uid === task.related) || null,
			getTaskByUid: (uid) => byUid.get(uid) || null,
		}
		return context
	}

	it('refuses to make a task a subtask of itself', async () => {
		const task = new Task(loadICS('vcalendars/vcalendar-default'), createCalendar())
		const context = createParentContext([task])
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

		await actions.setTaskParent(context, { task, parent: task })

		expect(warn).toHaveBeenCalled()
		warn.mockRestore()
		expect(task.related).toBeNull()
		expect(context.commit).not.toHaveBeenCalled()
		expect(context.dispatch).not.toHaveBeenCalled()
	})

	it('refuses to make a task a subtask of one of its descendants', async () => {
		const parent = new Task(loadICS('vcalendars/vcalendar-default'), createCalendar())
		const child = new Task(loadICS('vcalendars/vcalendar-due-2019'), createCalendar())
		child.related = parent.uid
		const context = createParentContext([parent, child])
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

		await actions.setTaskParent(context, { task: parent, parent: child })

		expect(warn).toHaveBeenCalled()
		warn.mockRestore()
		expect(parent.related).toBeNull()
		expect(context.commit).not.toHaveBeenCalled()
		expect(context.dispatch).not.toHaveBeenCalled()
	})

	it('moves a task below a task outside of its subtree', async () => {
		const parent = new Task(loadICS('vcalendars/vcalendar-default'), createCalendar())
		const child = new Task(loadICS('vcalendars/vcalendar-due-2019'), createCalendar())
		const context = createParentContext([parent, child])

		await actions.setTaskParent(context, { task: child, parent })

		expect(child.related).toBe(parent.uid)
		expect(parent.subTasks[child.uid]).toBe(child)
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', child)
	})

	it('clears the parent when no parent is given', async () => {
		const parent = new Task(loadICS('vcalendars/vcalendar-default'), createCalendar())
		const child = new Task(loadICS('vcalendars/vcalendar-due-2019'), createCalendar())
		child.related = parent.uid
		parent.subTasks[child.uid] = child
		const context = createParentContext([parent, child])

		await actions.setTaskParent(context, { task: child, parent: null })

		expect(child.related).toBeNull()
		expect(context.commit).toHaveBeenCalledWith('deleteTaskFromParent', { task: child, parent })
		expect(context.dispatch).toHaveBeenCalledWith('updateTask', child)
	})
})

const createSubtaskStoreContext = (stubs = {}) => {
	const state = { tasks: {}, deletedTasks: {}, deleteInterval: null }
	const calendar = {
		id: 'calendar-1',
		readOnly: false,
		isSharedWithMe: false,
		loadedCompleted: false,
		tasks: {},
		dav: {
			createVObject: vi.fn(async (vData) => ({ data: vData, url: 'calendar-1/new-task.ics', etag: 'etag-1' })),
		},
	}
	const defaultHandlers = {
		updateTask: async () => {},
		checkEnergyLimit: async () => {},
		clearTaskDeletion: async () => {},
		getTasksFromCalendar: async () => {},
	}
	const context = {
		state,
		rootState: { settings: { settings: {} } },
		getters: {},
		commit: vi.fn((type, payload) => {
			const mutation = mutations[type] || calendarsModule.mutations[type]
			if (mutation) {
				mutation(state, payload)
			}
		}),
		dispatch: vi.fn(),
	}
	context.dispatch.mockImplementation(async (type, payload) => {
		const handler = stubs[type] || defaultHandlers[type]
		if (handler) {
			return handler(payload, context)
		}
		if (actions[type]) {
			return actions[type](context, payload)
		}
	})
	context.getters = {
		getParentTask: (task) => Object.values(task.calendar.tasks).find(search => search.uid === task.related) || null,
		getTaskByUid: (uid) => Object.values(calendar.tasks).find(task => task.uid === uid) || null,
		getTasksByParent: (parent) => Object.values(calendar.tasks).filter(task => task.related === parent.uid),
	}
	const register = (task) => {
		task.dav = {
			url: `calendar-1/${task.uid}.ics`,
			update: vi.fn(async () => {}),
			delete: vi.fn(async () => {}),
		}
		calendar.tasks[task.uid] = task
		state.tasks[task.key] = task
		return task
	}
	const createParent = (options = {}) => {
		const parent = new Task(loadICS('vcalendars/vcalendar-subtask-parent'), calendar)
		if (options.uid) {
			parent.uid = options.uid
		}
		parent.loadedCompleted = options.loadedCompleted !== false
		if (options.complete !== undefined) {
			parent.complete = options.complete
		}
		return register(parent)
	}
	const addChild = (parent, options = {}) => {
		const child = new Task(loadICS('vcalendars/vcalendar-subtask-child'), calendar)
		child.uid = options.uid || `subtask-child-${Object.keys(parent.subTasks).length + 1}`
		if (options.complete !== undefined) {
			child.complete = options.complete
		}
		if (options.status === 'CANCELLED') {
			child.status = 'CANCELLED'
		}
		child.related = parent.uid
		parent.subTasks[child.uid] = child
		return register(child)
	}
	/**
	 * Simulates the server returning the completed subtasks of a parent.
	 *
	 * @param {object} payload The action payload
	 */
	const loadCompletedSubtasks = (payload) => {
		const parent = calendar.tasks[payload.related]
			|| Object.values(state.tasks).find(task => task.uid === payload.related)
		if (parent) {
			parent.loadedCompleted = true
		}
	}
	return { context, calendar, createParent, addChild, register, loadCompletedSubtasks, stubs }
}

describe('store/tasks - subtask percent complete', () => {
	beforeEach(() => {
		l10nState.language = 'pt_BR'
		globalThis.appVersion = '0.19.0'
	})

	afterAll(() => {
		delete globalThis.appVersion
	})

	it('derives the parent percentage from its completed subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent()
		const children = [addChild(parent), addChild(parent), addChild(parent), addChild(parent)]

		await actions.toggleCompleted(context, children[0])
		expect(parent.complete).toBe(25)

		await actions.toggleCompleted(context, children[1])
		expect(parent.complete).toBe(50)

		await actions.toggleCompleted(context, children[2])
		expect(parent.complete).toBe(75)

		await actions.toggleCompleted(context, children[3])
		// The derived value stops at 99 %, completing the task is up to the user
		expect(parent.complete).toBe(99)
		expect(parent.completed).toBe(false)
		expect(parent.status).toBe('IN-PROCESS')

		await actions.toggleCompleted(context, parent)
		expect(parent.complete).toBe(100)
		expect(parent.completed).toBe(true)
		expect(parent.status).toBe('COMPLETED')
	})

	it('updates the parent when a completed subtask is reopened', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })
		const children = [
			addChild(parent, { complete: 100 }),
			addChild(parent, { complete: 100 }),
			addChild(parent, { complete: 100 }),
			addChild(parent, { complete: 100 }),
		]

		await actions.toggleCompleted(context, children[0])

		expect(children[0].complete).toBe(0)
		expect(parent.complete).toBe(75)
		expect(parent.completed).toBe(false)
		expect(parent.status).toBe('IN-PROCESS')
	})

	it('leaves tasks without subtasks alone', async () => {
		const { context, createParent } = createSubtaskStoreContext()
		const task = createParent()

		await actions.setPercentComplete(context, { task, complete: 100 })

		expect(task.complete).toBe(100)
		expect(context.dispatch).not.toHaveBeenCalledWith('recalculateSubtaskPercentComplete', expect.anything())
	})

	it('reopens all non-cancelled subtasks when a completed parent is unchecked', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })
		const childDone = addChild(parent, { uid: 'subtask-done', complete: 100 })
		const grandChildDone = addChild(childDone, { uid: 'subtask-grandchild', complete: 100 })
		const childCancelled = addChild(parent, { uid: 'subtask-cancelled', status: 'CANCELLED', complete: 100 })

		await actions.toggleCompleted(context, parent)

		expect(parent.complete).toBe(0)
		expect(parent.status).toBe('NEEDS-ACTION')
		expect(childDone.complete).toBe(0)
		expect(grandChildDone.complete).toBe(0)
		// A cancelled subtask is left untouched
		expect(childCancelled.status).toBe('CANCELLED')
		expect(childCancelled.complete).toBe(100)
	})

	it('reopens a parent that was only completed by its status', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'subtask-done', complete: 100 })
		// Completed on the server without PERCENT-COMPLETE (e.g. another client)
		parent.setStatus('COMPLETED')
		expect(parent.completed).toBe(true)
		expect(parent.complete).toBe(0)

		await actions.toggleCompleted(context, parent)

		expect(parent.completed).toBe(false)
		expect(parent.complete).toBe(0)
		expect(parent.status).toBe('NEEDS-ACTION')
		expect(child.complete).toBe(0)
	})

	it('leaves cancelled subtasks out of the total', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 25 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		const open = addChild(parent, { uid: 'open-1', complete: 0 })
		addChild(parent, { uid: 'open-2', complete: 0 })
		addChild(parent, { uid: 'cancelled-1', status: 'CANCELLED' })

		await actions.toggleCompleted(context, open)

		// Two of the three counted subtasks are done (the cancelled one is ignored).
		expect(parent.complete).toBe(67)
	})

	it('recalculates the parent when a subtask is cancelled', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 67 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		addChild(parent, { uid: 'done-2', complete: 100 })
		const open = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setStatus(context, { task: open, status: 'CANCELLED' })

		expect(open.status).toBe('CANCELLED')
		expect(parent.complete).toBe(99)
		expect(parent.completed).toBe(false)
	})

	it('keeps a completed parent completed when its remaining subtasks are done', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })
		const done1 = addChild(parent, { uid: 'done-1', complete: 100 })
		addChild(parent, { uid: 'done-2', complete: 100 })

		await actions.setStatus(context, { task: done1, status: 'CANCELLED' })

		expect(parent.complete).toBe(100)
		expect(parent.completed).toBe(true)
		expect(parent.status).toBe('COMPLETED')
	})

	it('does not complete a cancelled parent while cancelling its subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 50 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		const open = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setStatus(context, { task: parent, status: 'CANCELLED' })

		expect(open.status).toBe('CANCELLED')
		expect(parent.status).toBe('CANCELLED')
		expect(parent.completed).toBe(false)
		expect(parent.complete).toBe(50)
		const parentPercentCalls = context.dispatch.mock.calls.filter(([type, payload]) => {
			return type === 'setPercentComplete' && payload?.task === parent
		})
		expect(parentPercentCalls).toHaveLength(0)
	})

	it('does not rewrite cancelled parents', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 50 })
		parent.status = 'CANCELLED'
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.toggleCompleted(context, child)

		expect(parent.status).toBe('CANCELLED')
		expect(parent.complete).toBe(50)
	})

	it('does not write to parents in read-only calendars', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 50 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })
		calendar.readOnly = true

		await actions.setPercentComplete(context, { task: child, complete: 100 })

		expect(parent.complete).toBe(50)
		expect(context.dispatch).not.toHaveBeenCalledWith('updateTask', parent)
	})

	it('does not write to non-public parents in shared calendars', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 50 })
		parent.class = 'PRIVATE'
		const child = addChild(parent, { uid: 'open-1', complete: 0 })
		calendar.isSharedWithMe = true

		await actions.setPercentComplete(context, { task: child, complete: 100 })

		expect(parent.complete).toBe(50)
		expect(context.dispatch).not.toHaveBeenCalledWith('updateTask', parent)
	})

	it('skips the parent when propagation is disabled', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setPercentComplete(context, { task: child, complete: 100, propagateParent: false })

		expect(parent.complete).toBe(0)
		expect(context.dispatch).not.toHaveBeenCalledWith('syncParentPercentComplete', expect.anything())
	})

	it('fetches completed subtasks before deriving when they are not loaded', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ loadedCompleted: false, complete: 25 })
		const children = [
			addChild(parent, { uid: 'done-1', complete: 100 }),
			addChild(parent, { uid: 'done-2', complete: 100 }),
			addChild(parent, { uid: 'open-1', complete: 0 }),
			addChild(parent, { uid: 'open-2', complete: 0 }),
		]

		await actions.toggleCompleted(context, children[2])

		expect(context.dispatch).toHaveBeenCalledWith('getTasksFromCalendar', {
			calendar,
			completed: true,
			related: parent.uid,
		})
		// The fetch failed, so the stored value is left untouched.
		expect(parent.complete).toBe(25)
		expect(context.dispatch).not.toHaveBeenCalledWith('updateTask', parent)
	})

	it('derives the percentage after completed subtasks were fetched', async () => {
		const { context, createParent, addChild, loadCompletedSubtasks, stubs } = createSubtaskStoreContext()
		stubs.getTasksFromCalendar = loadCompletedSubtasks
		const parent = createParent({ loadedCompleted: false, complete: 25 })
		const children = [
			addChild(parent, { uid: 'done-1', complete: 100 }),
			addChild(parent, { uid: 'done-2', complete: 100 }),
			addChild(parent, { uid: 'open-1', complete: 0 }),
			addChild(parent, { uid: 'open-2', complete: 0 }),
		]

		await actions.toggleCompleted(context, children[2])

		expect(parent.loadedCompleted).toBe(true)
		expect(parent.complete).toBe(75)
	})

	it('skips the completed subtasks query when the calendar is fully loaded', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		calendar.loadedCompleted = true
		const parent = createParent({ loadedCompleted: false, complete: 25 })
		const children = [
			addChild(parent, { uid: 'done-1', complete: 100 }),
			addChild(parent, { uid: 'done-2', complete: 100 }),
			addChild(parent, { uid: 'open-1', complete: 0 }),
			addChild(parent, { uid: 'open-2', complete: 0 }),
		]

		await actions.toggleCompleted(context, children[2])

		expect(context.dispatch).not.toHaveBeenCalledWith('getTasksFromCalendar', expect.anything())
		expect(parent.complete).toBe(75)
	})

	it('propagates the derived percentage up the subtask chain', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const grandParent = createParent({ uid: 'subtask-grandparent', complete: 50 })
		const uncle = createParent({ uid: 'subtask-uncle', complete: 100 })
		uncle.related = grandParent.uid
		grandParent.subTasks[uncle.uid] = uncle
		const parent = createParent({ uid: 'subtask-parent', complete: 0 })
		parent.related = grandParent.uid
		grandParent.subTasks[parent.uid] = parent
		const childA = addChild(parent, { uid: 'subtask-a', complete: 0 })
		const childB = addChild(parent, { uid: 'subtask-b', complete: 0 })

		await actions.toggleCompleted(context, childA)
		expect(parent.complete).toBe(50)
		expect(grandParent.complete).toBe(50)

		await actions.toggleCompleted(context, childB)
		expect(parent.complete).toBe(99)
		expect(parent.completed).toBe(false)
		// The parent only counts as done for the grandparent once the user completes it
		expect(grandParent.complete).toBe(50)

		await actions.toggleCompleted(context, parent)
		expect(parent.complete).toBe(100)
		expect(parent.completed).toBe(true)
		expect(grandParent.complete).toBe(99)
		expect(grandParent.completed).toBe(false)
	})

	it('stops when the parent is already in the sync chain', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ uid: 'chain-parent', complete: 50 })
		const child = addChild(parent, { uid: 'chain-child', complete: 100 })

		await actions.syncParentPercentComplete(context, { task: child, syncChain: ['chain-parent'] })

		expect(parent.complete).toBe(50)
	})

	it('ignores a self-referencing parent link', async () => {
		const { context, createParent } = createSubtaskStoreContext()
		const task = createParent({ uid: 'self-task', complete: 0 })
		task.related = task.uid

		await expect(actions.setPercentComplete(context, { task, complete: 100 })).resolves.toBeUndefined()

		expect(task.complete).toBe(100)
	})

	it('completes open subtasks when the status is set to completed', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setStatus(context, { task: parent, status: 'COMPLETED' })

		expect(child.complete).toBe(100)
		expect(child.completed).toBe(true)
		expect(parent.complete).toBe(100)
		expect(parent.status).toBe('COMPLETED')
	})

	it('completes open subtasks when the completed date is set', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setCompletedDate(context, { task: parent, completedDate: moment('2018-12-31T12:00:00') })

		expect(child.complete).toBe(100)
		expect(parent.complete).toBe(100)
		expect(parent.completed).toBe(true)
	})

	it('ignores a completed date in the future when completing subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })
		const future = moment('2020-01-01T12:00:00')

		await actions.setCompletedDate(context, { task: parent, completedDate: future })

		expect(child.complete).toBe(0)
		expect(child.completed).toBe(false)
		expect(parent.complete).toBe(0)
		expect(parent.completed).toBe(false)
	})

	it('recalculates the parent when a new subtask is created', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		addChild(parent, { uid: 'done-2', complete: 100 })
		addChild(parent, { uid: 'done-3', complete: 100 })

		const child = await actions.createTask(context, { summary: 'Lavar os pratos', calendar, related: parent.uid })

		expect(child.related).toBe(parent.uid)
		expect(parent.subTasks[child.uid]).toBe(child)
		expect(parent.complete).toBe(75)
		expect(parent.completed).toBe(false)
	})

	it('recalculates the parent when a subtask is deleted', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 67 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		addChild(parent, { uid: 'done-2', complete: 100 })
		const open = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.deleteTask(context, { task: open, dav: true })

		expect(parent.subTasks[open.uid]).toBeUndefined()
		expect(parent.complete).toBe(99)
		expect(parent.completed).toBe(false)
	})

	it('does not recalculate the deleted task when deleting a parent', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ uid: 'to-delete', complete: 0 })
		const child = addChild(parent, { uid: 'to-delete-child', complete: 0 })

		await actions.deleteTask(context, { task: parent, dav: true })

		expect(child.dav.delete).toHaveBeenCalled()
		expect(parent.dav.delete).toHaveBeenCalled()
		expect(context.dispatch).not.toHaveBeenCalledWith(
			'recalculateSubtaskPercentComplete',
			expect.objectContaining({ task: parent }),
		)
	})

	it('recalculates both parents when a subtask is moved', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const oldParent = createParent({ uid: 'old-parent', complete: 50 })
		const movedChild = addChild(oldParent, { uid: 'moved-child', complete: 100 })
		addChild(oldParent, { uid: 'old-open', complete: 0 })
		const newParent = createParent({ uid: 'new-parent', complete: 0 })
		addChild(newParent, { uid: 'new-open', complete: 0 })

		await actions.setTaskParent(context, { task: movedChild, parent: newParent })

		expect(movedChild.related).toBe(newParent.uid)
		expect(oldParent.subTasks[movedChild.uid]).toBeUndefined()
		expect(newParent.subTasks[movedChild.uid]).toBe(movedChild)
		expect(oldParent.complete).toBe(0)
		expect(newParent.complete).toBe(50)
	})

	it('recalculates the parent when a subtask is duplicated into it', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })
		const done = addChild(parent, { uid: 'done-1', complete: 100 })

		const copy = await actions.duplicateTask(context, { task: done, calendar, parent })

		expect(copy.related).toBe(parent.uid)
		expect(parent.complete).toBe(67)
	})

	it('derives the duplicated task percentage from its duplicated subtasks', async () => {
		const { context, calendar, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })
		addChild(parent, { uid: 'done-1', complete: 100 })

		const copy = await actions.duplicateTask(context, { task: parent, calendar })

		expect(Object.keys(copy.subTasks)).toHaveLength(2)
		expect(copy.complete).toBe(50)
		expect(copy.loadedCompleted).toBe(true)
		// All duplicated subtasks are known locally, no server query is needed
		expect(context.dispatch).not.toHaveBeenCalledWith('getTasksFromCalendar', expect.anything())
	})

	it('does not keep the update flag stuck on read-only tasks', async () => {
		const { context, calendar, createParent } = createSubtaskStoreContext()
		const task = createParent()
		calendar.readOnly = true

		await actions.updateTask(context, task)

		expect(task.updateRunning).toBe(false)
	})
})

describe('store/tasks - completion sound', () => {
	beforeEach(() => {
		l10nState.language = 'pt_BR'
		soundState.playTaskCompletionSound.mockClear()
	})

	it('plays the configured sound once when completing a task with open subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const settings = { completionSoundEnabled: true, completionSound: 'beep' }
		context.rootState.settings.settings = settings
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })
		addChild(parent, { uid: 'open-2', complete: 0 })

		await actions.toggleCompleted(context, parent)

		expect(soundState.playTaskCompletionSound).toHaveBeenCalledTimes(1)
		expect(soundState.playTaskCompletionSound).toHaveBeenCalledWith(settings)
	})

	it('does not play when reopening a completed task', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })
		addChild(parent, { uid: 'done-1', complete: 100 })

		await actions.toggleCompleted(context, parent)

		expect(soundState.playTaskCompletionSound).not.toHaveBeenCalled()
	})

	it('plays when a subtask is completed by the user', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.toggleCompleted(context, child)

		expect(soundState.playTaskCompletionSound).toHaveBeenCalledTimes(1)
	})

	it('does not play for completion cascades with notify disabled', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setPercentComplete(context, { task: child, complete: 100, propagateParent: false, notify: false })

		expect(soundState.playTaskCompletionSound).not.toHaveBeenCalled()
	})

	it('does not play when the parent percentage is derived from its subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'done-1', complete: 100 })
		addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.recalculateSubtaskPercentComplete(context, { task: parent })

		expect(parent.complete).toBe(50)
		expect(soundState.playTaskCompletionSound).not.toHaveBeenCalled()
	})

	it('plays once when the status is set to completed', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setStatus(context, { task: parent, status: 'COMPLETED' })

		expect(parent.completed).toBe(true)
		expect(soundState.playTaskCompletionSound).toHaveBeenCalledTimes(1)
	})

	it('plays once when the completed date completes the task', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setCompletedDate(context, { task: parent, completedDate: moment('2018-12-31T12:00:00') })

		expect(parent.completed).toBe(true)
		expect(soundState.playTaskCompletionSound).toHaveBeenCalledTimes(1)
	})

	it('does not play when the completed date is in the future', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.setCompletedDate(context, { task: parent, completedDate: moment('2020-01-01T12:00:00') })

		expect(parent.completed).toBe(false)
		expect(soundState.playTaskCompletionSound).not.toHaveBeenCalled()
	})

	it('does not play when the completed date changes on an already completed task', async () => {
		const { context, createParent } = createSubtaskStoreContext()
		const parent = createParent({ complete: 100 })

		await actions.setCompletedDate(context, { task: parent, completedDate: moment('2018-12-31T12:00:00') })

		expect(soundState.playTaskCompletionSound).not.toHaveBeenCalled()
	})
})

describe('store/tasks - deletion sound', () => {
	beforeEach(() => {
		l10nState.language = 'pt_BR'
		soundState.playTaskDeletionSound.mockClear()
	})

	it('plays the deletion sound once when deleting a task with subtasks', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const settings = { deletionSoundEnabled: true }
		context.rootState.settings.settings = settings
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.deleteTask(context, { task: parent, dav: true })

		expect(child.dav.delete).toHaveBeenCalled()
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
		expect(soundState.playTaskDeletionSound).toHaveBeenCalledWith(settings)
	})

	it('does not play for silent deletes with notify disabled', async () => {
		const { context, createParent, addChild } = createSubtaskStoreContext()
		const parent = createParent({ complete: 0 })
		const child = addChild(parent, { uid: 'open-1', complete: 0 })

		await actions.deleteTask(context, { task: child, dav: true, notify: false })

		expect(child.dav.delete).toHaveBeenCalled()
		expect(soundState.playTaskDeletionSound).not.toHaveBeenCalled()
	})

	it('does not play when the task is in a read-only calendar', async () => {
		const { context, calendar, createParent } = createSubtaskStoreContext()
		calendar.readOnly = true
		const task = createParent({ complete: 0 })

		await actions.deleteTask(context, { task, dav: true })

		expect(soundState.playTaskDeletionSound).not.toHaveBeenCalled()
	})

	it('plays the deletion sound when the deletion is scheduled', async () => {
		vi.useFakeTimers()
		try {
			const { context, createParent } = createSubtaskStoreContext()
			const settings = { deletionSoundEnabled: true }
			context.rootState.settings.settings = settings
			const task = createParent({ uid: 'scheduled-delete', complete: 0 })

			await actions.scheduleTaskDeletion(context, task)
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledWith(settings)

			// The countdown removes the task silently afterwards.
			await vi.advanceTimersByTimeAsync(7000)
			expect(context.dispatch).toHaveBeenCalledWith('deleteTask', { task, dav: true, notify: false })
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
		} finally {
			vi.useRealTimers()
		}
	})

	it('plays only once when a scheduled deletion is cancelled', async () => {
		vi.useFakeTimers()
		try {
			const { context, createParent } = createSubtaskStoreContext()
			const task = createParent({ uid: 'cancelled-delete', complete: 0 })

			await actions.scheduleTaskDeletion(context, task)
			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)

			await vi.advanceTimersByTimeAsync(3000)
			await actions.clearTaskDeletion(context, task)
			await vi.advanceTimersByTimeAsync(7000)

			expect(soundState.playTaskDeletionSound).toHaveBeenCalledTimes(1)
		} finally {
			vi.useRealTimers()
		}
	})

	it('does not play when scheduling a deletion in a read-only calendar', async () => {
		const { context, calendar, createParent } = createSubtaskStoreContext()
		calendar.readOnly = true
		const task = createParent({ complete: 0 })

		await actions.scheduleTaskDeletion(context, task)

		expect(soundState.playTaskDeletionSound).not.toHaveBeenCalled()
	})
})
