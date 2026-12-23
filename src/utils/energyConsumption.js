/**
 * Nextcloud - Tasks
 *
 * @license AGPL-3.0-or-later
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

import { getEffectiveEnergyForDay } from './energyTree.js'

/**
 * Builds a lookup map from task UID to task for a list of tasks.
 *
 * @param {Array<object>} tasks The tasks
 * @return {Map<string, object>} The task lookup
 */
export function buildTaskUidIndex(tasks) {
	const index = new Map()
	for (const task of tasks) {
		if (task?.uid) {
			index.set(task.uid, task)
		}
	}
	return index
}

/**
 * Checks whether any ancestor of a task also belongs to the same bucket.
 *
 * @param {object} task The task
 * @param {Function} qualifies Function telling whether a task belongs to the bucket
 * @param {Map<string, object>} taskIndex Lookup from UID to task
 * @return {boolean} Whether an ancestor belongs to the same bucket
 */
export function hasAncestorInBucket(task, qualifies, taskIndex) {
	const visited = new Set()
	if (task.uid !== undefined && task.uid !== null) {
		visited.add(task.uid)
	}
	let parentUid = task.related
	while (parentUid) {
		if (visited.has(parentUid)) {
			return false
		}
		visited.add(parentUid)
		const parent = taskIndex.get(parentUid)
		if (!parent) {
			return false
		}
		if (qualifies(parent)) {
			return true
		}
		parentUid = parent.related
	}
	return false
}

/**
 * Returns the tasks completed on a local day and their consumed energy.
 * Each task tree is counted once, on its highest task completed that day.
 *
 * @param {Array<object>} tasks The tasks to inspect
 * @param {moment.Moment} day The local day
 * @return {{tasks: Array<object>, consumed: number}} The completed tasks and consumed energy
 */
export function getCompletedEnergyForDate(tasks, day) {
	const list = Array.isArray(tasks) ? tasks : []
	const taskIndex = buildTaskUidIndex(list)
	const effectiveEnergyCache = new Map()
	const effectiveEnergy = task => {
		if (!effectiveEnergyCache.has(task)) {
			effectiveEnergyCache.set(task, getEffectiveEnergyForDay(task, day))
		}
		return effectiveEnergyCache.get(task)
	}
	const qualifies = task => task.completed
		&& task.completedDateMoment?.isValid?.()
		&& task.completedDateMoment.isSame(day, 'day')
		&& effectiveEnergy(task) > 0
	const completedTasks = list.filter(task => {
		return qualifies(task) && !hasAncestorInBucket(task, qualifies, taskIndex)
	})
	const consumed = completedTasks.reduce((sum, task) => sum + effectiveEnergy(task), 0)
	return {
		tasks: completedTasks,
		consumed,
	}
}

/**
 * Builds the daily energy history from the completed tasks in memory.
 * Only days with at least one rated completed task are included.
 *
 * @param {Array<object>} tasks The tasks to inspect
 * @param {object} [options] Options for building the history
 * @param {string|null} [options.oldestDate] Oldest local date key (YYYY-MM-DD) to include
 * @return {Array<{date: string, consumed: number, completedCount: number}>} The chronological history
 */
export function buildEnergyHistory(tasks, { oldestDate = null } = {}) {
	const list = Array.isArray(tasks) ? tasks : []
	const groups = new Map()
	for (const task of list) {
		if (!task?.completed || !task.completedDateMoment?.isValid?.()) {
			continue
		}
		const dateKey = task.completedDateMoment.format('YYYY-MM-DD')
		if (!groups.has(dateKey)) {
			groups.set(dateKey, {
				day: task.completedDateMoment.clone().startOf('day'),
				tasks: [],
			})
		}
		groups.get(dateKey).tasks.push(task)
	}
	const history = []
	for (const [date, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
		if (oldestDate && date < oldestDate) {
			continue
		}
		const { tasks: completedTasks, consumed } = getCompletedEnergyForDate(group.tasks, group.day)
		if (completedTasks.length > 0) {
			history.push({
				date,
				consumed,
				completedCount: completedTasks.length,
			})
		}
	}
	return history
}
