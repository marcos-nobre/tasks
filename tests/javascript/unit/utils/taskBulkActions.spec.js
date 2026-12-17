import {
	areAllCompleted,
	areAllImportant,
	areAllPinned,
	getBulkMoveTargets,
	getBulkTagOptions,
	getSelectedRootTasks,
	isTaskBulkEditable,
	isTaskImportant,
	mergeTags,
	removeTags,
} from '../../../../src/utils/taskBulkActions.js'

import { describe, expect, it } from 'vitest'

const createCalendar = ({ id, readOnly = false, isSharedWithMe = false } = {}) => ({
	id,
	readOnly,
	isSharedWithMe,
})

const createTask = ({
	uid = 'task',
	calendar = createCalendar({ id: 'calendar-1' }),
	class: taskClass = 'PUBLIC',
	related = null,
	tags = [],
	priority = 0,
	pinned = false,
	completed = false,
} = {}) => ({
	uid,
	calendar,
	class: taskClass,
	related,
	tags,
	priority,
	pinned,
	completed,
})

describe('utils/taskBulkActions.js', () => {
	'use strict'

	describe('isTaskBulkEditable', () => {
		it('accepts writable tasks', () => {
			expect(isTaskBulkEditable(createTask())).toBe(true)
		})

		it('rejects tasks in read-only calendars', () => {
			const task = createTask({ calendar: createCalendar({ id: 'c', readOnly: true }) })
			expect(isTaskBulkEditable(task)).toBe(false)
		})

		it('rejects non-public tasks in calendars shared with me', () => {
			const task = createTask({
				calendar: createCalendar({ id: 'c', isSharedWithMe: true }),
				class: 'PRIVATE',
			})
			expect(isTaskBulkEditable(task)).toBe(false)
		})

		it('accepts public tasks in calendars shared with me', () => {
			const task = createTask({
				calendar: createCalendar({ id: 'c', isSharedWithMe: true }),
				class: 'PUBLIC',
			})
			expect(isTaskBulkEditable(task)).toBe(true)
		})

		it('rejects missing tasks', () => {
			expect(isTaskBulkEditable(null)).toBe(false)
			expect(isTaskBulkEditable({})).toBe(false)
		})
	})

	describe('getSelectedRootTasks', () => {
		const parent = createTask({ uid: 'parent' })
		const child = createTask({ uid: 'child', related: 'parent' })
		const grandChild = createTask({ uid: 'grandchild', related: 'child' })
		const other = createTask({ uid: 'other' })
		const all = [parent, child, grandChild, other]
		const getTaskByUid = (uid) => all.find(task => task.uid === uid) ?? null

		it('keeps tasks without relations in their original order', () => {
			expect(getSelectedRootTasks([other, parent], getTaskByUid)).toEqual([other, parent])
		})

		it('removes selected descendants of a selected task', () => {
			expect(getSelectedRootTasks([parent, child, grandChild, other], getTaskByUid))
				.toEqual([parent, other])
		})

		it('keeps a selected subtask when its parent is not selected', () => {
			expect(getSelectedRootTasks([child, other], getTaskByUid)).toEqual([child, other])
		})

		it('terminates on cyclic parent links', () => {
			const cyclicA = createTask({ uid: 'cyclic-a', related: 'cyclic-b' })
			const cyclicB = createTask({ uid: 'cyclic-b', related: 'cyclic-a' })
			const cycle = [cyclicA, cyclicB]
			const resolve = (uid) => cycle.find(task => task.uid === uid) ?? null
			expect(getSelectedRootTasks(cycle, resolve)).toEqual([])
		})

		it('falls back to the selected tasks when no resolver is given', () => {
			expect(getSelectedRootTasks([parent, child])).toEqual([parent])
		})

		it('accepts empty input', () => {
			expect(getSelectedRootTasks(null, getTaskByUid)).toEqual([])
		})
	})

	describe('mergeTags', () => {
		it('merges without duplicates', () => {
			expect(mergeTags(['home', 'work'], ['work', 'urgent'])).toEqual(['home', 'work', 'urgent'])
		})

		it('ignores empty and non-string tags', () => {
			expect(mergeTags(['home'], ['', null, 3, 'urgent'])).toEqual(['home', 'urgent'])
		})

		it('works with missing inputs', () => {
			expect(mergeTags(null, ['urgent'])).toEqual(['urgent'])
			expect(mergeTags(['home'], null)).toEqual(['home'])
		})
	})

	describe('removeTags', () => {
		it('removes the given tags', () => {
			expect(removeTags(['home', 'work', 'urgent'], ['work'])).toEqual(['home', 'urgent'])
		})

		it('works with missing inputs', () => {
			expect(removeTags(null, ['work'])).toEqual([])
			expect(removeTags(['home'], null)).toEqual(['home'])
		})
	})

	describe('completion, importance and pinned state', () => {
		it('checks whether all tasks are completed', () => {
			expect(areAllCompleted([])).toBe(false)
			expect(areAllCompleted([createTask({ completed: true })])).toBe(true)
			expect(areAllCompleted([
				createTask({ completed: true }),
				createTask({ completed: false }),
			])).toBe(false)
		})

		it('checks whether a task is important', () => {
			expect(isTaskImportant(createTask({ priority: 1 }))).toBe(true)
			expect(isTaskImportant(createTask({ priority: 4 }))).toBe(true)
			expect(isTaskImportant(createTask({ priority: 0 }))).toBe(false)
			expect(isTaskImportant(createTask({ priority: 5 }))).toBe(false)
		})

		it('checks whether all tasks are important', () => {
			expect(areAllImportant([])).toBe(false)
			expect(areAllImportant([
				createTask({ priority: 1 }),
				createTask({ priority: 3 }),
			])).toBe(true)
			expect(areAllImportant([
				createTask({ priority: 1 }),
				createTask({ priority: 0 }),
			])).toBe(false)
		})

		it('checks whether all tasks are pinned', () => {
			expect(areAllPinned([])).toBe(false)
			expect(areAllPinned([
				createTask({ pinned: true }),
				createTask({ pinned: true }),
			])).toBe(true)
			expect(areAllPinned([
				createTask({ pinned: true }),
				createTask({ pinned: false }),
			])).toBe(false)
		})
	})

	describe('getBulkMoveTargets', () => {
		const calendarA = createCalendar({ id: 'a' })
		const calendarB = createCalendar({ id: 'b' })
		const readOnlyCalendar = createCalendar({ id: 'c', readOnly: true })
		const sharedCalendar = createCalendar({ id: 'd', isSharedWithMe: true })

		it('excludes read-only calendars', () => {
			const task = createTask({ calendar: calendarA })
			const targets = getBulkMoveTargets([calendarA, calendarB, readOnlyCalendar], [task])
			expect(targets).toEqual([calendarB])
		})

		it('excludes calendars shared with me for non-public tasks', () => {
			const task = createTask({ calendar: calendarA, class: 'PRIVATE' })
			const targets = getBulkMoveTargets([calendarA, calendarB, sharedCalendar], [task])
			expect(targets).toEqual([calendarB])
		})

		it('keeps calendars shared with me for public tasks', () => {
			const task = createTask({ calendar: calendarA })
			const targets = getBulkMoveTargets([calendarA, calendarB, sharedCalendar], [task])
			expect(targets).toEqual([calendarB, sharedCalendar])
		})

		it('excludes calendars holding all selected tasks', () => {
			const taskA = createTask({ uid: 'a', calendar: calendarA })
			const taskB = createTask({ uid: 'b', calendar: calendarB })
			expect(getBulkMoveTargets([calendarA, calendarB], [taskA])).toEqual([calendarB])
			// With tasks spread over both calendars, each calendar still holds a task to move.
			expect(getBulkMoveTargets([calendarA, calendarB], [taskA, taskB]))
				.toEqual([calendarA, calendarB])
		})
	})

	describe('getBulkTagOptions', () => {
		it('filters invalid tags and duplicates', () => {
			expect(getBulkTagOptions(['home', '', null, 'home', 'work', 5])).toEqual(['home', 'work'])
		})

		it('accepts missing input', () => {
			expect(getBulkTagOptions(null)).toEqual([])
		})
	})
})
