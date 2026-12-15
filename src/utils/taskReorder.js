/**
 * Nextcloud - Tasks
 *
 * This library is free software; you can redistribute it and/or
 * modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or any later version.
 *
 * This library is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU AFFERO GENERAL PUBLIC LICENSE for more details.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library. If not, see <http://www.gnu.org/licenses/>.
 *
 */

/**
 * Moves a block of tasks to the drop position.
 *
 * `newIndex` is the index at which the actually dragged task was dropped
 * in the complete list. The rest of the block keeps its relative order.
 *
 * @param {object} data Destructuring object
 * @param {Array} data.baseTasks The ordered tasks without the dragged block
 * @param {Array} data.blockTasks The tasks in the dragged block, in display order
 * @param {object} data.draggedTask The task that was actually dragged
 * @param {number} data.newIndex The index where the dragged task was dropped
 * @return {{ orderedTasks: Array, blockStart: number }}
 */
export function computeGroupDropOrder({ baseTasks, blockTasks, draggedTask, newIndex }) {
	let rank = draggedTask ? blockTasks.indexOf(draggedTask) : -1
	if (rank === -1 && draggedTask) {
		rank = blockTasks.findIndex(task => task.key === draggedTask.key)
	}
	rank = Math.max(rank, 0)
	const blockStart = Math.min(Math.max(newIndex - rank, 0), baseTasks.length)
	const orderedTasks = [
		...baseTasks.slice(0, blockStart),
		...blockTasks,
		...baseTasks.slice(blockStart),
	]
	return { orderedTasks, blockStart }
}

/**
 * Computes the new sort orders for an ordered list of tasks.
 *
 * Only changes for the moved block and for tasks that have to be shifted
 * to keep the sort order strictly monotonous are returned. The tasks are
 * not mutated, so the caller can decide how to persist the changes.
 *
 * @param {object} data Destructuring object
 * @param {Array} data.orderedTasks The tasks in display order after the move
 * @param {Set<string>} data.movedKeys The keys of the tasks in the moved block
 * @param {boolean} data.sortDirection Whether the list is displayed in descending order
 * @return {Array<{ task: object, order: number }>} The sort order changes
 */
export function computeSortOrderChanges({ orderedTasks, movedKeys, sortDirection }) {
	if (!movedKeys || movedKeys.size === 0 || orderedTasks.length === 0) {
		return []
	}
	const ascendingTasks = sortDirection ? [...orderedTasks].reverse() : [...orderedTasks]
	const movedIndices = []
	ascendingTasks.forEach((task, index) => {
		if (movedKeys.has(task.key)) {
			movedIndices.push(index)
		}
	})
	if (movedIndices.length === 0) {
		return []
	}
	const start = movedIndices[0]
	const blockSize = movedIndices.length
	// The moved tasks have to be contiguous in the ordered list.
	for (let i = 0; i < blockSize; i++) {
		if (movedIndices[i] !== start + i) {
			return []
		}
	}

	const simulatedOrders = ascendingTasks.map(task => task.sortOrder)
	const prevOrder = start > 0 ? simulatedOrders[start - 1] : null
	const nextOrder = start + blockSize < ascendingTasks.length
		? ascendingTasks[start + blockSize].sortOrder
		: null
	let baseOrder
	if (prevOrder === null) {
		baseOrder = nextOrder !== null ? Math.max(nextOrder - blockSize, 0) : 0
	} else {
		baseOrder = prevOrder + 1
	}
	for (let i = 0; i < blockSize; i++) {
		simulatedOrders[start + i] = baseOrder + i
	}

	// Make sure the sort orders are strictly monotonous.
	for (let i = 1; i < ascendingTasks.length; i++) {
		if (simulatedOrders[i] <= simulatedOrders[i - 1]) {
			simulatedOrders[i] = simulatedOrders[i - 1] + 1
		}
	}

	const changes = []
	ascendingTasks.forEach((task, index) => {
		if (simulatedOrders[index] !== task.sortOrder) {
			changes.push({ task, order: simulatedOrders[index] })
		}
	})
	return changes
}
