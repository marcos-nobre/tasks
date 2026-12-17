import { computeSubtaskCompletion, getCountedSubtasks, hasSubtasks, isSubtaskDone } from '../../../../src/utils/subtaskCompletion.js'

import { describe, expect, it } from 'vitest'

const createSubtask = (uid, overrides = {}) => ({
	uid,
	status: null,
	closed: false,
	complete: 0,
	...overrides,
})

const doneSubtask = (uid) => createSubtask(uid, { status: 'COMPLETED', closed: true, complete: 100 })

const createParent = (subTasks) => ({
	uid: 'parent',
	subTasks: Object.fromEntries(subTasks.map(subTask => [subTask.uid, subTask])),
})

describe('utils/subtaskCompletion.js', () => {
	'use strict'

	describe('computeSubtaskCompletion', () => {
		it('returns null when the task has no subtasks', () => {
			expect(computeSubtaskCompletion({ uid: 'parent', subTasks: {} })).toBeNull()
			expect(computeSubtaskCompletion({ uid: 'parent' })).toBeNull()
		})

		it('returns the rounded percentage of done subtasks', () => {
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), doneSubtask('b'), createSubtask('c'), createSubtask('d'),
			]))).toBe(50)
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), createSubtask('b'), createSubtask('c'),
			]))).toBe(33)
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), doneSubtask('b'), createSubtask('c'),
			]))).toBe(67)
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), doneSubtask('b'), doneSubtask('c'), createSubtask('d'),
			]))).toBe(75)
			expect(computeSubtaskCompletion(createParent([
				createSubtask('a'), createSubtask('b'),
			]))).toBe(0)
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), doneSubtask('b'),
			]))).toBe(100)
		})

		it('counts a subtask as done when it is closed', () => {
			expect(isSubtaskDone(createSubtask('a', { closed: true, complete: 50 }))).toBe(true)
			expect(isSubtaskDone(createSubtask('a', { status: 'COMPLETED', closed: true }))).toBe(true)
			expect(isSubtaskDone(createSubtask('a', { closed: false, complete: 100 }))).toBe(true)
			expect(isSubtaskDone(createSubtask('a', { closed: false, complete: 50 }))).toBe(false)
		})

		it('leaves cancelled subtasks out of both numerator and denominator', () => {
			const cancelled = createSubtask('cancelled', { status: 'CANCELLED', closed: true, complete: 100 })

			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), cancelled,
			]))).toBe(100)
			expect(computeSubtaskCompletion(createParent([
				doneSubtask('a'), createSubtask('b'), cancelled,
			]))).toBe(50)
			expect(computeSubtaskCompletion(createParent([
				cancelled, createSubtask('b', { status: 'CANCELLED' }),
			]))).toBeNull()
		})

		it('ignores a subtask pointing at the task itself', () => {
			const parent = createParent([doneSubtask('a')])
			parent.subTasks.parent = parent

			expect(getCountedSubtasks(parent)).toHaveLength(1)
			expect(computeSubtaskCompletion(parent)).toBe(100)
		})
	})

	describe('hasSubtasks', () => {
		it('detects tasks with and without subtasks', () => {
			expect(hasSubtasks(createParent([createSubtask('a')]))).toBe(true)
			expect(hasSubtasks(createParent([]))).toBe(false)
			expect(hasSubtasks({ uid: 'parent' })).toBe(false)
			expect(hasSubtasks(null)).toBe(false)
		})

		it('is true even when all subtasks are cancelled', () => {
			expect(hasSubtasks(createParent([createSubtask('a', { status: 'CANCELLED' })]))).toBe(true)
		})
	})
})
