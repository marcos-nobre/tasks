import { breakRelatedCycles, isTaskInList, isTaskSelfOrDescendant, isTaskToday, parseString, sort } from '../../../../src/store/storeHelper.js'
import Task from '../../../../src/models/task.js'

import { loadICS } from '../../../assets/loadAsset.js'

import { describe, expect, it } from 'vitest'

const vCalendarNames = [
	'vcalendars/vcalendar-due-2019',
	'vcalendars/vcalendar-due-2018',
	'vcalendars/vcalendar-due-undefined',
	'vcalendars/vcalendar-due-2015',
]

const tasks = vCalendarNames.map((vCalendar) => { return new Task(loadICS(vCalendar)) })

describe('storeHelper - sort', () => {
	'use strict'

	it('Tests descending sort by due date.', () => {
		const clonedTasks = tasks.slice(0)
		const expectedTasks = [tasks[3], tasks[1], tasks[0], tasks[2]]
		const receivedTasks = sort(clonedTasks, 'due', 0)
		expect(receivedTasks).toEqual(expectedTasks)
	})

	it('Tests ascending sort by due date.', () => {
		const clonedTasks = tasks.slice(0)
		const expectedTasks = [tasks[2], tasks[0], tasks[1], tasks[3]]
		const receivedTasks = sort(clonedTasks, 'due', 1)
		expect(receivedTasks).toEqual(expectedTasks)
	})

	it('Tests descending sort by tags', () => {
		const clonedTasks = tasks.slice(0)

		clonedTasks[0].tags = ['B', 'C']
		clonedTasks[1].tags = ['A', 'D']
		clonedTasks[2].tags = []
		clonedTasks[3].tags = ['B']

		const expectedOrder = [clonedTasks[2], clonedTasks[1], clonedTasks[3], clonedTasks[0]]
		const receivedTasks = sort(clonedTasks.slice(), 'tags', 0)

		expect(receivedTasks).toEqual(expectedOrder)
		expect(receivedTasks[0].tags).toHaveLength(0)
		expect(receivedTasks[1].tags[0]).toBe('A')
		expect(receivedTasks[2].tags[0]).toBe('B')
		expect(receivedTasks[3].tags[0]).toBe('B')
		expect(receivedTasks[3].tags[1]).toBe('C')
		expect(receivedTasks[3].tags).toHaveLength(2)
	})
})

describe('storeHelper - isTaskToday', () => {
	'use strict'

	it('returns true for overdue tasks', () => {
		// The test clock is fixed at 2019-01-01T12:34:56
		expect(isTaskToday(tasks[1])).toBe(true) // due 2018-11-19
		expect(isTaskToday(tasks[3])).toBe(true) // due 2015-11-19
	})

	it('returns false for future tasks and tasks without dates', () => {
		expect(isTaskToday(tasks[0])).toBe(false) // due 2019-11-19
		expect(isTaskToday(tasks[2])).toBe(false) // due undefined
	})
})

describe('storeHelper - parseString', () => {
	'use strict'

	it('returns the whole summary if no delimiters are present', () => {
		const summary = 'plain summary without special delimiters'
		const result = parseString(summary)
		expect(result).toEqual({ summary, tags: [] })
	})

	it('returns the summary and single tag found', () => {
		const summary = 'summary and #tag'
		const result = parseString(summary)
		expect(result).toEqual({ summary: 'summary and', tags: ['tag'] })
	})

	it('returns the summary and multiple tags found', () => {
		const summary = 'summary and #tag1 #tag2'
		const result = parseString(summary)
		expect(result).toEqual({ summary: 'summary and', tags: ['tag1', 'tag2'] })
	})

	it('returns the summary and multiple tags found in varying order', () => {
		const summary = '#tag1 summary and #tag2 #tag3 more summary #tag4'
		const result = parseString(summary)
		expect(result).toEqual({ summary: 'summary and more summary', tags: ['tag1', 'tag2', 'tag3', 'tag4'] })
	})
})

describe('storeHelper - cyclic subtasks', () => {
	'use strict'

	const createTask = (vCalendar) => new Task(loadICS(vCalendar))

	it('stops if a task is its own subtask', () => {
		const task = createTask('vcalendars/vcalendar-default')
		task.related = task.uid
		task.subTasks[task.uid] = task

		expect(() => isTaskInList(task, 'today')).not.toThrow()
		expect(isTaskInList(task, 'today')).toBe(false)
		expect(() => isTaskInList(task, 'starred')).not.toThrow()
		expect(isTaskInList(task, 'starred')).toBe(false)
	})

	it('stops on a cycle between two tasks and still finds matching subtasks', () => {
		const taskA = createTask('vcalendars/vcalendar-default')
		const taskB = createTask('vcalendars/vcalendar-due-2019')
		taskA.related = taskB.uid
		taskB.related = taskA.uid
		taskA.subTasks[taskB.uid] = taskB
		taskB.subTasks[taskA.uid] = taskA
		taskB.priority = 1

		expect(() => isTaskInList(taskA, 'starred')).not.toThrow()
		expect(isTaskInList(taskA, 'starred')).toBe(true)
	})

	it('breaks a task that is its own parent', () => {
		const task = createTask('vcalendars/vcalendar-default')
		task.related = task.uid
		task.subTasks[task.uid] = task

		const broken = breakRelatedCycles([task])

		expect(broken).toEqual([task])
		expect(task.related).toBeNull()
		expect(task.subTasks[task.uid]).toBeUndefined()
	})

	it('breaks a cycle between two tasks and keeps the remaining link', () => {
		const taskA = createTask('vcalendars/vcalendar-default')
		const taskB = createTask('vcalendars/vcalendar-due-2019')
		taskA.related = taskB.uid
		taskB.related = taskA.uid
		taskA.subTasks[taskB.uid] = taskB
		taskB.subTasks[taskA.uid] = taskA

		const broken = breakRelatedCycles([taskA, taskB])

		expect(broken).toHaveLength(1)
		expect(taskA.related).toBeNull()
		expect(taskB.related).toBe(taskA.uid)
		expect(taskA.subTasks[taskB.uid]).toBe(taskB)
		expect(taskB.subTasks[taskA.uid]).toBeUndefined()
	})

	it('leaves a valid subtask chain untouched', () => {
		const parent = createTask('vcalendars/vcalendar-default')
		const child = createTask('vcalendars/vcalendar-due-2019')
		child.related = parent.uid
		parent.subTasks[child.uid] = child

		expect(breakRelatedCycles([parent, child])).toEqual([])
		expect(child.related).toBe(parent.uid)
		expect(parent.subTasks[child.uid]).toBe(child)
	})
})

describe('storeHelper - isTaskSelfOrDescendant', () => {
	'use strict'

	it('detects the task itself and its descendants as new parent', () => {
		const root = new Task(loadICS('vcalendars/vcalendar-default'))
		const child = new Task(loadICS('vcalendars/vcalendar-due-2019'))
		const grandChild = new Task(loadICS('vcalendars/vcalendar-due-2018'))
		const other = new Task(loadICS('vcalendars/vcalendar-due-2015'))
		child.related = root.uid
		grandChild.related = child.uid
		const byUid = new Map([root, child, grandChild, other].map(task => [task.uid, task]))
		const getTaskByUid = (uid) => byUid.get(uid) || null

		expect(isTaskSelfOrDescendant(root, root, getTaskByUid)).toBe(true)
		expect(isTaskSelfOrDescendant(root, child, getTaskByUid)).toBe(true)
		expect(isTaskSelfOrDescendant(root, grandChild, getTaskByUid)).toBe(true)
		expect(isTaskSelfOrDescendant(root, other, getTaskByUid)).toBe(false)
		expect(isTaskSelfOrDescendant(grandChild, root, getTaskByUid)).toBe(false)
	})
})
