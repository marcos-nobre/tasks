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
 */

import { buildEnergyHistory, getCompletedEnergyContributions, getCompletedEnergyForDate } from '../../../../src/utils/energyConsumption.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

const createTask = (overrides = {}) => ({
	uid: overrides.uid || 'task',
	key: overrides.uid || 'task',
	related: null,
	completed: false,
	completedDateMoment: moment.invalid(),
	energy: 0,
	subTasks: {},
	...overrides,
})

const completedOn = (date, energy = 0, overrides = {}) => createTask({
	...overrides,
	completed: true,
	completedDateMoment: moment(date),
	energy,
})

describe('utils/energyConsumption - getCompletedEnergyForDate', () => {
	it('counts a completed task tree once using the parent rating', () => {
		const child = completedOn('2019-01-01T10:00:00', 3, { uid: 'child', related: 'parent' })
		const parent = completedOn('2019-01-01T11:00:00', 4, {
			uid: 'parent',
			subTasks: { child },
		})
		const result = getCompletedEnergyForDate([parent, child], moment('2019-01-01T12:00:00'))
		expect(result.tasks.map(task => task.uid)).toEqual(['parent'])
		expect(result.consumed).toBe(4)
	})

	it('sums an unrated parent with its subtasks completed on the same day', () => {
		const child1 = completedOn('2019-01-01T10:00:00', 2, { uid: 'child1', related: 'parent' })
		const child2 = completedOn('2019-01-01T11:00:00', 3, { uid: 'child2', related: 'parent' })
		const parent = completedOn('2019-01-01T12:00:00', 0, {
			uid: 'parent',
			subTasks: { child1, child2 },
		})
		const result = getCompletedEnergyForDate([parent, child1, child2], moment('2019-01-01T12:00:00'))
		expect(result.tasks.map(task => task.uid)).toEqual(['parent'])
		expect(result.consumed).toBe(5)
	})

	it('does not count a subtask completed on another day again through the parent', () => {
		const mondayChild = completedOn('2018-12-31T10:00:00', 3, { uid: 'mondayChild', related: 'parent' })
		const tuesdayChild = completedOn('2019-01-01T10:00:00', 2, { uid: 'tuesdayChild', related: 'parent' })
		const parent = completedOn('2019-01-01T11:00:00', 0, {
			uid: 'parent',
			subTasks: { mondayChild, tuesdayChild },
		})
		const tasks = [parent, mondayChild, tuesdayChild]

		const monday = getCompletedEnergyForDate(tasks, moment('2018-12-31T12:00:00'))
		const tuesday = getCompletedEnergyForDate(tasks, moment('2019-01-01T12:00:00'))

		expect(monday.tasks.map(task => task.uid)).toEqual(['mondayChild'])
		expect(monday.consumed).toBe(3)
		expect(tuesday.tasks.map(task => task.uid)).toEqual(['parent'])
		expect(tuesday.consumed).toBe(2)
	})

	it('ignores tasks without a valid completion date or rating', () => {
		const tasks = [
			completedOn('2019-01-01T10:00:00', 0, { uid: 'unrated' }),
			createTask({ uid: 'open', energy: 4 }),
			completedOn('2018-12-30T10:00:00', 3, { uid: 'older' }),
		]
		const result = getCompletedEnergyForDate(tasks, moment('2019-01-01T12:00:00'))
		expect(result.tasks).toEqual([])
		expect(result.consumed).toBe(0)
	})
})

describe('utils/energyConsumption - getCompletedEnergyContributions', () => {
	it('uses the rated parent as a single contribution', () => {
		const child = completedOn('2019-01-01T10:00:00', 3, { uid: 'child', related: 'parent' })
		const parent = completedOn('2019-01-01T11:00:00', 4, { uid: 'parent', subTasks: { child } })
		const contributions = getCompletedEnergyContributions([parent, child], moment('2019-01-01T12:00:00'))
		expect(contributions).toHaveLength(1)
		expect(contributions[0].task.uid).toBe('parent')
		expect(contributions[0].energy).toBe(4)
	})

	it('expands an unrated parent into the subtasks completed on that day', () => {
		const child1 = completedOn('2019-01-01T10:00:00', 2, { uid: 'child1', related: 'parent' })
		const child2 = completedOn('2019-01-01T11:00:00', 3, { uid: 'child2', related: 'parent' })
		const parent = completedOn('2019-01-01T12:00:00', 0, { uid: 'parent', subTasks: { child1, child2 } })
		const contributions = getCompletedEnergyContributions([parent, child1, child2], moment('2019-01-01T12:00:00'))
		expect(contributions.map(item => [item.task.uid, item.energy])).toEqual([['child1', 2], ['child2', 3]])
	})

	it('keeps the contribution sum equal to the consumed energy of the day', () => {
		const mondayChild = completedOn('2018-12-31T10:00:00', 3, { uid: 'mondayChild', related: 'parent' })
		const tuesdayChild = completedOn('2019-01-01T10:00:00', 2, { uid: 'tuesdayChild', related: 'parent' })
		const parent = completedOn('2019-01-01T11:00:00', 0, { uid: 'parent', subTasks: { mondayChild, tuesdayChild } })
		const standalone = completedOn('2019-01-01T09:00:00', 4, { uid: 'standalone' })
		const tasks = [parent, mondayChild, tuesdayChild, standalone]

		const day = moment('2019-01-01T12:00:00')
		const contributions = getCompletedEnergyContributions(tasks, day)
		const sum = contributions.reduce((total, item) => total + item.energy, 0)
		expect(sum).toBe(getCompletedEnergyForDate(tasks, day).consumed)
		expect(contributions.map(item => item.task.uid)).toEqual(['tuesdayChild', 'standalone'])
	})

	it('ignores tasks without a rating or completed on another day', () => {
		const unrated = completedOn('2019-01-01T10:00:00', 0, { uid: 'unrated' })
		const older = completedOn('2018-12-30T10:00:00', 3, { uid: 'older' })
		const open = createTask({ uid: 'open', energy: 4 })
		expect(getCompletedEnergyContributions([unrated, older, open], moment('2019-01-01T12:00:00'))).toEqual([])
	})
})

describe('utils/energyConsumption - buildEnergyHistory', () => {
	it('builds a chronological history from completed tasks', () => {
		const tasks = [
			completedOn('2018-12-31T10:00:00', 2.5, { uid: 'monday' }),
			completedOn('2019-01-01T10:00:00', 4, { uid: 'tuesday' }),
			completedOn('2019-01-02T10:00:00', 3, { uid: 'wednesday' }),
		]

		expect(buildEnergyHistory(tasks)).toEqual([
			{ date: '2018-12-31', consumed: 2.5, completedCount: 1 },
			{ date: '2019-01-01', consumed: 4, completedCount: 1 },
			{ date: '2019-01-02', consumed: 3, completedCount: 1 },
		])
	})

	it('groups multiple completions by local day and ignores days without rated tasks', () => {
		const tasks = [
			completedOn('2019-01-01T09:00:00', 1.5, { uid: 'one' }),
			completedOn('2019-01-01T18:00:00', 2.5, { uid: 'two' }),
			completedOn('2018-12-30T10:00:00', 0, { uid: 'unrated' }),
		]

		expect(buildEnergyHistory(tasks)).toEqual([
			{ date: '2019-01-01', consumed: 4, completedCount: 2 },
		])
	})

	it('keeps every recurring occurrence on its own completion day', () => {
		const first = completedOn('2018-12-31T10:00:00', 2, { uid: 'occurrence-1' })
		const second = completedOn('2019-01-01T10:00:00', 2, { uid: 'occurrence-2' })
		expect(buildEnergyHistory([first, second])).toEqual([
			{ date: '2018-12-31', consumed: 2, completedCount: 1 },
			{ date: '2019-01-01', consumed: 2, completedCount: 1 },
		])
	})

	it('limits the history to the oldest requested date', () => {
		const tasks = [
			completedOn('2018-11-20T10:00:00', 5, { uid: 'old' }),
			completedOn('2018-12-31T10:00:00', 2, { uid: 'recent' }),
		]
		expect(buildEnergyHistory(tasks, { oldestDate: '2018-12-01' })).toEqual([
			{ date: '2018-12-31', consumed: 2, completedCount: 1 },
		])
	})
})
