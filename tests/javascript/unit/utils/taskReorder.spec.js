import { computeGroupDropOrder, computeSortOrderChanges } from '../../../../src/utils/taskReorder.js'

import { describe, expect, it } from 'vitest'

const createTasks = (orders) => {
	return Object.keys(orders).map(key => ({ key, sortOrder: orders[key] }))
}

describe('utils/taskReorder.js', () => {
	'use strict'

	describe('computeGroupDropOrder', () => {
		const tasks = createTasks({ a: 1, b: 2, c: 3, d: 4, e: 5 })

		it('moves a contiguous block down', () => {
			const baseTasks = tasks.filter(task => !['b', 'c'].includes(task.key))
			const blockTasks = tasks.filter(task => ['b', 'c'].includes(task.key))
			const draggedTask = blockTasks[1]
			const { orderedTasks, blockStart } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask,
				newIndex: 4,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['a', 'd', 'e', 'b', 'c'])
			expect(blockStart).toBe(3)
		})

		it('moves a contiguous block up', () => {
			const baseTasks = tasks.filter(task => !['c', 'd'].includes(task.key))
			const blockTasks = tasks.filter(task => ['c', 'd'].includes(task.key))
			const draggedTask = blockTasks[1]
			const { orderedTasks, blockStart } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask,
				newIndex: 0,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['c', 'd', 'a', 'b', 'e'])
			expect(blockStart).toBe(0)
		})

		it('moves a non-contiguous block', () => {
			const baseTasks = tasks.filter(task => !['b', 'e'].includes(task.key))
			const blockTasks = tasks.filter(task => ['b', 'e'].includes(task.key))
			const draggedTask = blockTasks[1]
			const { orderedTasks } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask,
				newIndex: 1,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['b', 'e', 'a', 'c', 'd'])
		})

		it('keeps the order when dropping at the current position', () => {
			const baseTasks = tasks.filter(task => !['b', 'c'].includes(task.key))
			const blockTasks = tasks.filter(task => ['b', 'c'].includes(task.key))
			const draggedTask = blockTasks[1]
			const { orderedTasks } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask,
				newIndex: 2,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['a', 'b', 'c', 'd', 'e'])
		})

		it('clamps the block position at the end of the list', () => {
			const baseTasks = tasks.filter(task => !['b', 'c'].includes(task.key))
			const blockTasks = tasks.filter(task => ['b', 'c'].includes(task.key))
			const { orderedTasks, blockStart } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask: blockTasks[0],
				newIndex: 4,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['a', 'd', 'e', 'b', 'c'])
			expect(blockStart).toBe(3)
		})

		it('inserts tasks from another list', () => {
			const baseTasks = createTasks({ x: 1, y: 2 })
			const blockTasks = createTasks({ n1: 10, n2: 20 })
			const { orderedTasks, blockStart } = computeGroupDropOrder({
				baseTasks,
				blockTasks,
				draggedTask: blockTasks[0],
				newIndex: 2,
			})
			expect(orderedTasks.map(task => task.key)).toEqual(['x', 'y', 'n1', 'n2'])
			expect(blockStart).toBe(2)
		})
	})

	describe('computeSortOrderChanges', () => {
		it('returns no changes when the order does not change', () => {
			const tasks = createTasks({ a: 1, b: 2, c: 3, d: 4, e: 5 })
			const changes = computeSortOrderChanges({
				orderedTasks: tasks,
				movedKeys: new Set(['b', 'c']),
				sortDirection: false,
			})
			expect(changes).toEqual([])
		})

		it('computes the new sort orders for a block moved down', () => {
			const tasks = createTasks({ a: 1, b: 2, c: 3, d: 4, e: 5 })
			const orderedTasks = ['a', 'd', 'e', 'b', 'c'].map(key => tasks.find(task => task.key === key))
			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys: new Set(['b', 'c']),
				sortDirection: false,
			})
			expect(changes.map(change => [change.task.key, change.order])).toEqual([
				['b', 6],
				['c', 7],
			])
		})

		it('shifts the following tasks to keep the order monotonous', () => {
			const tasks = createTasks({ a: 1, b: 2, c: 3, d: 4, e: 5 })
			const orderedTasks = ['c', 'd', 'a', 'b', 'e'].map(key => tasks.find(task => task.key === key))
			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys: new Set(['c', 'd']),
				sortDirection: false,
			})
			expect(changes.map(change => [change.task.key, change.order])).toEqual([
				['c', 0],
				['d', 1],
				['a', 2],
				['b', 3],
			])
		})

		it('handles a non-contiguous block', () => {
			const tasks = createTasks({ a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 })
			const orderedTasks = ['b', 'e', 'a', 'c', 'd', 'f']
				.map(key => tasks.find(task => task.key === key))
			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys: new Set(['b', 'e']),
				sortDirection: false,
			})
			expect(changes.map(change => [change.task.key, change.order])).toEqual([
				['b', 0],
				['e', 1],
				['a', 2],
			])
		})

		it('computes the new sort orders for a descending list', () => {
			const tasks = createTasks({ a: 5, b: 4, c: 3, d: 2, e: 1 })
			const orderedTasks = ['a', 'd', 'e', 'b', 'c'].map(key => tasks.find(task => task.key === key))
			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys: new Set(['b', 'c']),
				sortDirection: true,
			})
			expect(changes.map(change => [change.task.key, change.order])).toEqual([
				['c', 0],
				['b', 1],
				['e', 2],
				['d', 3],
			])
		})

		it('computes the sort orders for tasks inserted from another list', () => {
			const baseTasks = createTasks({ x: 1, y: 2 })
			const newTasks = createTasks({ n1: 5, n2: 7 })
			const orderedTasks = [...baseTasks, ...newTasks]
			const changes = computeSortOrderChanges({
				orderedTasks,
				movedKeys: new Set(['n1', 'n2']),
				sortDirection: false,
			})
			expect(changes.map(change => [change.task.key, change.order])).toEqual([
				['n1', 3],
				['n2', 4],
			])
		})

		it('returns no changes without moved tasks', () => {
			const tasks = createTasks({ a: 1 })
			expect(computeSortOrderChanges({
				orderedTasks: tasks,
				movedKeys: new Set(),
				sortDirection: false,
			})).toEqual([])
		})
	})
})
