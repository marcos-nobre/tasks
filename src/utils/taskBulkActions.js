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

import { isTaskSelfOrDescendant } from '../store/storeHelper.js'

/**
 * Checks whether a task may be edited in bulk.
 *
 * Mirrors the guards of the task store: tasks in read-only calendars and
 * tasks which are not PUBLIC in calendars shared with me cannot be changed.
 *
 * @param {object} task The task to check
 * @return {boolean} If the task is editable
 */
export function isTaskBulkEditable(task) {
	if (!task || !task.calendar) {
		return false
	}
	return !task.calendar.readOnly
		&& !(task.calendar.isSharedWithMe && task.class !== 'PUBLIC')
}

/**
 * Removes the tasks which are descendants of another selected task.
 *
 * Deleting, moving or duplicating a task already handles its subtasks
 * recursively, so processing a selected subtask as well would trigger
 * duplicate requests.
 *
 * @param {Array<object>} tasks The selected tasks
 * @param {Function} [getTaskByUid] Getter resolving a task uid to a task
 * @return {Array<object>} The selected tasks without selected descendants
 */
export function getSelectedRootTasks(tasks, getTaskByUid) {
	const list = Array.isArray(tasks) ? tasks : []
	const resolveTask = typeof getTaskByUid === 'function'
		? getTaskByUid
		: (uid) => list.find(task => task.uid === uid) ?? null
	return list.filter(task => {
		return !list.some(other => {
			return other !== task && isTaskSelfOrDescendant(other, task, resolveTask)
		})
	})
}

/**
 * Merges new tags into the tags of a task without duplicates.
 *
 * @param {Array<string>} tags The existing tags
 * @param {Array<string>} newTags The tags to add
 * @return {Array<string>} The merged tags
 */
export function mergeTags(tags, newTags) {
	const merged = [...(tags || [])]
	for (const tag of newTags || []) {
		if (typeof tag === 'string' && tag !== '' && !merged.includes(tag)) {
			merged.push(tag)
		}
	}
	return merged
}

/**
 * Removes tags from the tags of a task.
 *
 * @param {Array<string>} tags The existing tags
 * @param {Array<string>} tagsToRemove The tags to remove
 * @return {Array<string>} The remaining tags
 */
export function removeTags(tags, tagsToRemove) {
	const remove = new Set(tagsToRemove || [])
	return (tags || []).filter(tag => !remove.has(tag))
}

/**
 * Checks whether all tasks are completed.
 *
 * @param {Array<object>} tasks The tasks to check
 * @return {boolean} If all tasks are completed
 */
export function areAllCompleted(tasks) {
	return tasks.length > 0 && tasks.every(task => task.completed)
}

/**
 * Checks whether a task is marked as important.
 *
 * @param {object} task The task to check
 * @return {boolean} If the task is important
 */
export function isTaskImportant(task) {
	return task.priority > 0 && task.priority < 5
}

/**
 * Checks whether all tasks are marked as important.
 *
 * @param {Array<object>} tasks The tasks to check
 * @return {boolean} If all tasks are important
 */
export function areAllImportant(tasks) {
	return tasks.length > 0 && tasks.every(isTaskImportant)
}

/**
 * Checks whether all tasks are pinned.
 *
 * @param {Array<object>} tasks The tasks to check
 * @return {boolean} If all tasks are pinned
 */
export function areAllPinned(tasks) {
	return tasks.length > 0 && tasks.every(task => task.pinned)
}

/**
 * Returns the calendars the selected tasks can be moved to.
 *
 * Read-only calendars are excluded, as are calendars shared with me when
 * one of the tasks is not PUBLIC. Calendars already holding all tasks are
 * excluded as well, because moveTask would detach subtasks from their parent
 * even when the target calendar is the current one.
 *
 * @param {Array<object>} calendars The calendars to filter
 * @param {Array<object>} tasks The tasks to move
 * @return {Array<object>} The possible target calendars
 */
export function getBulkMoveTargets(calendars, tasks) {
	const list = Array.isArray(tasks) ? tasks : []
	const allowShared = list.every(task => task.class === 'PUBLIC')
	return (calendars || []).filter(calendar => {
		if (calendar.readOnly) {
			return false
		}
		if (calendar.isSharedWithMe && !allowShared) {
			return false
		}
		const holdsAllTasks = list.length > 0
			&& list.every(task => task.calendar?.id === calendar.id)
		return !holdsAllTasks
	})
}

/**
 * Normalizes the tag options offered by the bulk tag dialog.
 *
 * @param {Array<string>} allTags The tags known to the app
 * @return {Array<string>} The valid unique tags
 */
export function getBulkTagOptions(allTags) {
	const options = []
	for (const tag of allTags || []) {
		if (typeof tag === 'string' && tag !== '' && !options.includes(tag)) {
			options.push(tag)
		}
	}
	return options
}
