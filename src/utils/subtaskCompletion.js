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
 * Checks whether a task has subtasks.
 *
 * @param {object} task The task to check
 * @return {boolean} Whether the task has at least one subtask
 */
export function hasSubtasks(task) {
	return Object.keys(task?.subTasks || {}).length > 0
}

/**
 * Returns the direct subtasks that count towards the completion percentage
 * of a task. Cancelled subtasks are left out entirely.
 *
 * @param {object} task The parent task
 * @return {Array<object>} The counted subtasks
 */
export function getCountedSubtasks(task) {
	return Object.values(task?.subTasks || {}).filter(subTask => {
		return subTask && subTask !== task && subTask.uid !== task.uid && subTask.status !== 'CANCELLED'
	})
}

/**
 * Checks whether a subtask counts as done.
 *
 * @param {object} subTask The subtask to check
 * @return {boolean} Whether the subtask counts as done
 */
export function isSubtaskDone(subTask) {
	return !!subTask.closed || Number(subTask.complete) >= 100
}

/**
 * Highest percentage derived from subtasks. A task is completed at 100 %, so
 * the derived value stops at 99 % to keep the final check an explicit action
 * of the user.
 */
export const MAX_SUBTASK_COMPLETE = 99

/**
 * Computes the completion percentage of a task from its direct subtasks.
 * Returns null when the task has no counted subtasks.
 *
 * @param {object} task The parent task
 * @return {number|null} The completion percentage (0-99) or null
 */
export function computeSubtaskCompletion(task) {
	const subTasks = getCountedSubtasks(task)
	if (subTasks.length === 0) {
		return null
	}
	const done = subTasks.filter(isSubtaskDone).length
	return Math.min(MAX_SUBTASK_COMPLETE, Math.round(done / subTasks.length * 100))
}
