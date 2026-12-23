/**
 * Nextcloud - Tasks
 *
 * @author Raimund Schlüßler
 *
 * @copyright 2018 Raimund Schlüßler <raimund.schluessler@mailbox.org>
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
'use strict'

import { Calendar } from './calendars.js'
import { findVTODObyUid } from './cdav-requests.js'
import { dayOfTask, isParentInList, isTaskSelfOrDescendant, isTaskToday, momentToICALTime, parseString } from './storeHelper.js'
import { applyRecurrenceRuleToTask, getDefaultRecurrenceRuleObject } from '../models/recurrenceRule.js'
import SyncStatus from '../models/syncStatus.js'
import Task from '../models/task.js'

import { showError } from '@nextcloud/dialogs'
import { emit } from '@nextcloud/event-bus'
import { getLanguage, translate as t } from '@nextcloud/l10n'
import moment from '@nextcloud/moment'

import ICAL from 'ical.js'
import { randomUUID } from '../utils/crypto.js'
import { getEffectiveEnergy, getOpenEffectiveEnergy } from '../utils/energyTree.js'
import { playTaskCompletionSound, playTaskDeletionSound } from '../utils/soundEffects.js'
import { computeSubtaskCompletion, MAX_SUBTASK_COMPLETE } from '../utils/subtaskCompletion.js'
import { parseTaskKeywords } from '../utils/taskKeywords.js'
import {
	buildCompletedOccurrenceTask,
	getNextOccurrence,
} from '../utils/recurrenceOccurrence.js'

/**
 * Returns the configured daily energy limit with a safe fallback.
 *
 * @param {object} rootState The root state
 * @param {object} rootGetters The root getters
 * @return {number} The daily energy limit
 */
function getDailyEnergyLimit(rootState, rootGetters) {
	const fromGetters = Number(rootGetters?.dailyEnergy)
	if (Number.isFinite(fromGetters) && fromGetters > 0) {
		return fromGetters
	}
	const fromState = Number(rootState?.settings?.settings?.dailyEnergy)
	if (Number.isFinite(fromState) && fromState > 0) {
		return fromState
	}
	return 15
}

/**
 * Builds a lookup map from task UID to task for a list of tasks.
 *
 * @param {Array<Task>} tasks The tasks
 * @return {Map<string, Task>} The task lookup
 */
function buildTaskUidIndex(tasks) {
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
 * @param {Task} task The task
 * @param {Function} qualifies Function telling whether a task belongs to the bucket
 * @param {Map<string, Task>} taskIndex Lookup from UID to task
 * @return {boolean} Whether an ancestor belongs to the same bucket
 */
function hasAncestorInBucket(task, qualifies, taskIndex) {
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
 * Checks whether a task already has the given completion percentage and a
 * matching completed state, so setting the percentage would change nothing.
 *
 * @param {Task} task The task to check
 * @param {number} complete The target completion percentage
 * @return {boolean} Whether the task already is in that completion state
 */
function hasCompletionState(task, complete) {
	if (Number(task.complete) !== complete) {
		return false
	}
	if (complete === 100) {
		return task.completed && task.status === 'COMPLETED'
	}
	return !task.completed
}

const state = {
	tasks: {},
	searchQuery: '',
	filter: {
		tags: [],
	},
	showCompletedSubtasks: true,
	showAllSubtasks: true,
	deletedTasks: {},
	deleteInterval: null,
}

const getters = {
	/**
	 * Returns all tasks corresponding to the calendar
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The store root state
	 * @return {Array<Task>} The tasks
	 */
	getTasksByCalendarId: (state, getters, rootState) =>
		/**
		 * @param {string} calendarId The Id of the calendar in question
		 * @return {Array<Task>} The tasks
		 */
		(calendarId) => {
			const calendar = getters.getCalendarById(calendarId)
			if (calendar) {
				return Object.values(calendar.tasks)
			}
			return []
		},

	/**
	 * Returns all tasks which are direct children of the current task
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The store root state
	 * @return {Array<Task>} The sub-tasks of the current task
	 */
	getTasksByParent: (state, getters, rootState) =>
		/**
		 * @param {object} parent The parent task
		 * @return {Array<Task>} The sub-tasks of the current task
		 */
		(parent) => {
			return getters.getTasksByCalendarId(parent.calendar.id)
				.filter(task => {
					return task.related === parent.uid
				})
		},

	/**
	 * Returns all tasks of all calendars
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Array} All tasks in store
	 */
	getAllTasks: (state, getters) => {
		let tasks = []
		getters.getTaskCalendars.forEach(calendar => {
			tasks = tasks.concat(Object.values(calendar.tasks))
		})
		return tasks
	},

	/**
	 * Returns the task currently opened by route
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The store root state
	 * @return {Task} The task
	 */
	getTaskByRoute: (state, getters, rootState) => (route) => {
		// If a calendar is given, only search in that calendar.
		if (route.params.calendarId) {
			const calendar = getters.getCalendarById(route.params.calendarId)
			if (!calendar) {
				return null
			}
			return Object.values(calendar.tasks).find(task => {
				return task.uri === route.params.taskId
			})
		}
		// Else, we have to search all calendars
		return getters.getTaskByUri(route.params.taskId)
	},

	/**
	 * Returns the task by Uri
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Task} The task
	 */
	getTaskByUri: (state, getters) =>
		/**
		 * @param {string} taskUri The Uri of the task in question
		 * @return {Task} The task
		 */
		(taskUri) => {
			// We have to search in all calendars
			let task
			for (const calendar of getters.getTaskCalendars) {
				task = Object.values(calendar.tasks).find(task => {
					return task.uri === taskUri
				})
				if (task) return task
			}
			return null
		},

	/**
	 * Returns the task by Uri
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Task} The task
	 */
	getTaskByUid: (state, getters) =>
		/**
		 * @param {string} taskUid The Uid of the task in question
		 * @return {Task} The task
		 */
		(taskUid) => {
			// We have to search in all calendars
			let task
			for (const calendar of getters.getTaskCalendars) {
				task = Object.values(calendar.tasks).find(task => {
					return task.uid === taskUid
				})
				if (task) return task
			}
			return null
		},

	/**
	 * Returns the root tasks from a given object
	 *
	 * @return {Array<Task>}
	 */
	findRootTasks: () =>
		/**
		 * @param {object} tasks The tasks to search in
		 * @return {Array<Task>}
		 */
		(tasks) => {
			return Object.values(tasks).filter(task => {
				/**
				 * Check if the task has the related field set.
				 * If it has, then check if the parent task is available
				 * (otherwise it might happen, that this task is not shown at all)
				 */
				return !task.related || !isParentInList(task, tasks)
			})
		},

	/**
	 * Returns the closed root tasks from a given object
	 *
	 * @return {Array<Task>}
	 */
	findClosedRootTasks: () =>
		/**
		 * @param {object} tasks The tasks to search in
		 * @return {Array<Task>}
		 */
		(tasks) => {
			return Object.values(tasks).filter(task => {
				/**
				 * Check if the task has the related field set.
				 * If it has, then check if the parent task is available
				 * (otherwise it might happen, that this task is not shown at all)
				 */
				return (!task.related || !isParentInList(task, tasks)) && task.closed
			})
		},

	/**
	 * Returns the not closed root tasks from a given object
	 *
	 * @return {Array<Task>}
	 */
	findOpenRootTasks: () =>
		/**
		 * @param {object} tasks The tasks to search in
		 * @return {Array<Task>}
		 */
		(tasks) => {
			return Object.values(tasks).filter(task => {
				/**
				 * Check if the task has the related field set.
				 * If it has, then check if the parent task is available
				 * (otherwise it might happen, that this task is not shown at all)
				 */
				return (!task.related || !isParentInList(task, tasks)) && !task.closed
			})
		},

	/**
	 * Returns the parent task of a given task
	 *
	 * @return {Task} The parent task
	 */
	getParentTask: () =>
		/**
		 * @param {Task} task The task of which to find the parent
		 * @return {Task} The parent task
		 */
		(task) => {
			const tasks = task.calendar.tasks
			return Object.values(tasks).find(search => search.uid === task.related) || null
		},

	/**
	 * Returns the current search query
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The store root state
	 * @return {string} The current search query
	 */
	searchQuery: (state, getters, rootState) => {
		return state.searchQuery
	},

	/**
	 * Returns the current filter
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The store root state
	 * @return {string} The current filter
	 */
	filter: (state, getters, rootState) => {
		return state.filter
	},

	/**
	 * Returns whether completed subtasks are shown in the lists
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether completed subtasks are shown
	 */
	showCompletedSubtasks: (state) => state.showCompletedSubtasks,

	/**
	 * Returns whether subtasks are shown in the lists
	 *
	 * @param {object} state The store data
	 * @return {boolean} Whether subtasks are shown
	 */
	showAllSubtasks: (state) => state.showAllSubtasks,

	/**
	 * Returns all tags of all tasks
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Array<string>} All tags
	 */
	tags: (state, getters) => {
		const tasks = getters.getAllTasks
		return tasks.reduce((tags, task) => {
			// Add each tag to the tags array if it's not present yet
			task.tags.forEach((tag) => {
				if (!tags.includes(tag)) {
					tags.push(tag)
				}
			})
			return tags
		}, []).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
	},

	/**
	 * Returns all tasks completed today with an energy rating.
	 * Each task tree is counted once, on its highest task completed today.
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Array<Task>} The tasks completed today
	 */
	energyTodayTasks: (state, getters) => {
		const today = moment()
		const tasks = getters.getAllTasks || []
		const taskIndex = buildTaskUidIndex(tasks)
		const effectiveEnergyCache = new Map()
		const effectiveEnergy = task => {
			if (!effectiveEnergyCache.has(task)) {
				effectiveEnergyCache.set(task, getEffectiveEnergy(task))
			}
			return effectiveEnergyCache.get(task)
		}
		const qualifies = task => task.completed
			&& task.completedDateMoment.isValid()
			&& task.completedDateMoment.isSame(today, 'day')
			&& effectiveEnergy(task) > 0
		return tasks.filter(task => {
			return qualifies(task) && !hasAncestorInBucket(task, qualifies, taskIndex)
		})
	},

	/**
	 * Returns the energy consumed by tasks completed today
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {number} The energy consumed today
	 */
	energyToday: (state, getters) => {
		return getters.energyTodayTasks.reduce((sum, task) => sum + getEffectiveEnergy(task), 0)
	},

	/**
	 * Returns all open tasks scheduled for today (today or overdue) with an energy rating.
	 * Each task tree is counted once, on its highest task scheduled for today.
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Array<Task>} The tasks scheduled for today
	 */
	energyPlannedTodayTasks: (state, getters) => {
		const tasks = getters.getAllTasks || []
		const taskIndex = buildTaskUidIndex(tasks)
		const effectiveEnergyCache = new Map()
		const effectiveEnergy = task => {
			if (!effectiveEnergyCache.has(task)) {
				effectiveEnergyCache.set(task, getOpenEffectiveEnergy(task))
			}
			return effectiveEnergyCache.get(task)
		}
		const qualifies = task => !task.closed
			&& isTaskToday(task)
			&& effectiveEnergy(task) > 0
		return tasks.filter(task => {
			return qualifies(task) && !hasAncestorInBucket(task, qualifies, taskIndex)
		})
	},

	/**
	 * Returns the energy planned for open tasks scheduled for today (today or overdue)
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {number} The energy planned for today
	 */
	energyPlannedToday: (state, getters) => {
		return getters.energyPlannedTodayTasks.reduce((sum, task) => sum + getOpenEffectiveEnergy(task), 0)
	},

	/**
	 * Returns the energy still available today (daily limit minus consumed
	 * and planned energy, never negative).
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The root state
	 * @param {object} rootGetters The root getters
	 * @return {number} The remaining energy for today
	 */
	energyRemainingToday: (state, getters, rootState, rootGetters) => {
		const limit = getDailyEnergyLimit(rootState, rootGetters)
		return Math.max(0, limit - (getters.energyToday || 0) - (getters.energyPlannedToday || 0))
	},

	/**
	 * Returns open tasks that fit in the remaining energy for today.
	 * Tasks already scheduled for today/overdue, closed or without an
	 * effective energy rating are excluded. Ordered by day (nearest first)
	 * and energy (highest first), limited to 5 tasks.
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @param {object} rootState The root state
	 * @param {object} rootGetters The root getters
	 * @return {Array<Task>} The tasks that fit in today's remaining energy
	 */
	energyFittingTasks: (state, getters, rootState, rootGetters) => {
		const limit = getDailyEnergyLimit(rootState, rootGetters)
		const remaining = Math.max(0, limit - (getters.energyToday || 0) - (getters.energyPlannedToday || 0))
		if (remaining <= 0) {
			return []
		}
		const tasks = getters.getAllTasks || []
		const plannedTodayTasks = getters.energyPlannedTodayTasks || []
		const plannedTodaySet = new Set(plannedTodayTasks)
		const taskIndex = buildTaskUidIndex(tasks)
		const effectiveEnergyCache = new Map()
		const effectiveEnergy = task => {
			if (!effectiveEnergyCache.has(task)) {
				effectiveEnergyCache.set(task, getOpenEffectiveEnergy(task))
			}
			return effectiveEnergyCache.get(task)
		}
		const qualifies = task => !task.closed
			&& !plannedTodaySet.has(task)
			&& !isTaskToday(task)
			&& effectiveEnergy(task) > 0
			&& effectiveEnergy(task) <= remaining
		const candidates = tasks.filter(task => {
			return qualifies(task)
				&& !hasAncestorInBucket(task, ancestor => plannedTodaySet.has(ancestor) || qualifies(ancestor), taskIndex)
		})
		return candidates.sort((a, b) => {
			const dayA = dayOfTask(a)
			const dayB = dayOfTask(b)
			const validDayA = Number.isFinite(dayA) ? dayA : Infinity
			const validDayB = Number.isFinite(dayB) ? dayB : Infinity
			if (validDayA !== validDayB) {
				return validDayA - validDayB
			}
			return effectiveEnergy(b) - effectiveEnergy(a)
		}).slice(0, 5)
	},

	/**
	 * Returns the planned energy for the next seven days (today to +6).
	 * Overdue tasks are grouped into today's bucket with overdue: true.
	 * Each task tree is counted once per bucket.
	 *
	 * @param {object} state The store data
	 * @param {object} getters The store getters
	 * @return {Array<{date: object, tasks: Array<Task>, energy: number, overdue: boolean}>} The planned energy by day
	 */
	energyPlannedByDay: (state, getters) => {
		const today = moment().startOf('day')
		const days = Array.from({ length: 7 }, (_, index) => ({
			date: today.clone().add(index, 'days'),
			tasks: [],
			energy: 0,
			overdue: false,
		}))
		const tasks = getters.getAllTasks || []
		const taskIndex = buildTaskUidIndex(tasks)
		const effectiveEnergyCache = new Map()
		const effectiveEnergy = task => {
			if (!effectiveEnergyCache.has(task)) {
				effectiveEnergyCache.set(task, getOpenEffectiveEnergy(task))
			}
			return effectiveEnergyCache.get(task)
		}
		const bucketByTask = new Map()
		const diffByTask = new Map()
		const candidatesByBucket = days.map(() => new Set())
		const candidates = []
		for (const task of tasks) {
			if (task.closed || effectiveEnergy(task) <= 0) {
				continue
			}
			const diff = dayOfTask(task)
			if (!Number.isFinite(diff)) {
				continue
			}
			const bucketIndex = diff < 0 ? 0 : diff
			if (bucketIndex < 0 || bucketIndex > 6) {
				continue
			}
			bucketByTask.set(task, bucketIndex)
			diffByTask.set(task, diff)
			candidatesByBucket[bucketIndex].add(task)
			candidates.push(task)
		}
		for (const task of candidates) {
			const bucketIndex = bucketByTask.get(task)
			const bucketCandidates = candidatesByBucket[bucketIndex]
			if (hasAncestorInBucket(task, parent => bucketCandidates.has(parent), taskIndex)) {
				continue
			}
			days[bucketIndex].tasks.push(task)
			days[bucketIndex].energy += effectiveEnergy(task)
			if (bucketIndex === 0 && diffByTask.get(task) < 0) {
				days[bucketIndex].overdue = true
			}
		}
		return days
	},
}

const mutations = {

	/**
	 * Stores tasks into state
	 *
	 * @param {object} state Default state
	 * @param {Array<Task>} tasks Tasks
	 */
	appendTasks(state, tasks = []) {
		state.tasks = tasks.reduce(function(list, task) {
			if (task instanceof Task) {
				list[task.key] = task
			} else {
				console.error('Wrong task object', task)
			}
			return list
		}, state.tasks)
	},

	/**
	 * Stores task into state
	 *
	 * @param {object} state Default state
	 * @param {Task} task The task to append
	 */
	appendTask(state, task) {
		state.tasks[task.key] = task
	},

	/**
	 * Deletes a task from state
	 *
	 * @param {object} state Default state
	 * @param {Task} task The task to delete
	 */
	deleteTask(state, task) {
		if (state.tasks[task.key] && task instanceof Task) {
			delete state.tasks[task.key]
		}
	},

	/**
	 * Deletes a task from the parent
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to delete from the parents subtask list
	 * @param {Task} data.parent The parent task
	 */
	deleteTaskFromParent(state, { task, parent }) {
		if (task instanceof Task) {
			// Remove task from parents subTask list if necessary
			if (task.related && parent) {
				delete parent.subTasks[task.uid]
			}
		}
	},

	/**
	 * Adds a task to parent task as subtask
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to add to the parents subtask list
	 * @param {Task} data.parent The parent task
	 */
	addTaskToParent(state, { task, parent }) {
		// A task must never be its own subtask.
		if (task.related && parent && task !== parent && task.uid !== parent.uid) {
			parent.subTasks[task.uid] = task
		}
	},

	/**
	 * Toggles the completed state of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {number} data.complete The complete value
	 */
	setComplete(state, { task, complete }) {
		task.complete = complete
	},

	/**
	 * Toggles the starred state of a task
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task
	 */
	toggleStarred(state, task) {
		if (+task.priority < 1 || +task.priority > 4) {
			task.priority = 1
		} else {
			task.priority = 0
		}
	},

	/**
	 * Toggles the pinned state of a task
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task
	 */
	togglePinned(state, task) {
		task.pinned = !task.pinned
	},

	/**
	 * Toggles the visibility of the subtasks
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task
	 */
	toggleSubtasksVisibility(state, task) {
		task.hideSubtasks = !task.hideSubtasks
	},

	/**
	 * Toggles the visibility of the completed subtasks
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task
	 */
	toggleCompletedSubtasksVisibility(state, task) {
		task.hideCompletedSubtasks = !task.hideCompletedSubtasks
	},

	/**
	 * Toggles whether completed subtasks are shown in the lists
	 *
	 * @param {object} state The store data
	 */
	toggleShowCompletedSubtasks(state) {
		state.showCompletedSubtasks = !state.showCompletedSubtasks
	},

	/**
	 * Toggles whether subtasks are shown in the lists
	 *
	 * @param {object} state The store data
	 */
	toggleShowAllSubtasks(state) {
		state.showAllSubtasks = !state.showAllSubtasks
	},

	/**
	 * Sets the summary of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.summary The summary
	 */
	setSummary(state, { task, summary }) {
		task.summary = summary
	},

	/**
	 * Sets the note of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.note The note
	 */
	setNote(state, { task, note }) {
		task.note = note
	},

	/**
	 * Sets the tags of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {Array} data.tags The array of tags
	 */
	setTags(state, { task, tags }) {
		task.tags = tags
	},

	/**
	 * Adds a tag to a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.tag The tag to add
	 */
	addTag(state, { task, tag }) {
		task.tags = task.tags.concat([tag])
	},

	/**
	 * Adds an alarm to a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {object} data.alarm The alarm to add
	 */
	addAlarm(state, { task, alarm }) {
		task.addAlarm(alarm)
	},

	/**
	 * Adds an alarm to a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {object} data.alarm The alarm to add
	 * @param {number} data.index The index of the alarm-item to remove
	 */
	updateAlarm(state, { task, alarm, index }) {
		task.updateAlarm(alarm, index)
	},

	/**
	 * Removes an alarm from a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {number[]} data.indexes The indexes of the alarm-items to remove
	 */
	removeAlarm(state, { task, indexes }) {
		task.removeAlarm(indexes)
	},

	/**
	 * Sets the priority of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.priority The priority
	 */
	setPriority(state, { task, priority }) {
		task.priority = priority
	},

	/**
	 * Sets the location of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.location The location
	 */
	setLocation(state, { task, location }) {
		task.location = location
	},

	/**
	 * Sets the url of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.url The url
	 */
	setUrl(state, { task, url }) {
		task.customUrl = url
	},

	/**
	 * Sets the energy ratings of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {number} data.time The duration rating (1-5 or 0/unset)
	 * @param {number} data.complexity The complexity rating (1-5 or 0/unset)
	 */
	setEnergy(state, { task, time, complexity }) {
		if (time !== undefined) {
			task.energyTime = time
		}
		if (complexity !== undefined) {
			task.energyComplexity = complexity
		}
	},

	/**
	 * Sets the classification of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.classification The classification
	 */
	setClassification(state, { task, classification }) {
		task.class = classification
	},

	/**
	 * Sets the status of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.status The status
	 */
	setStatus(state, { task, status }) {
		task.status = status
	},

	/**
	 * Sets the sort order of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {number} data.order The sort order
	 */
	setSortOrder(state, { task, order }) {
		task.sortOrder = order
	},

	/**
	 * Sets the due date of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {moment} data.due The due date moment
	 * @param {boolean} data.allDay Whether the date is all-day
	 */
	setDue(state, { task, due, allDay }) {
		if (due === null) {
			// If the date is null, just set (remove) it.
			task.due = due
		} else {
			// Check, that the due date is after the start date.
			// If it is not, shift the start date to keep the difference between start and due equal.
			let start = task.startMoment
			if (start.isValid() && due.isBefore(start)) {
				const currentdue = task.dueMoment
				if (currentdue.isValid()) {
					start.subtract(currentdue.diff(due), 'ms')
				} else {
					start = due.clone()
				}
				task.start = momentToICALTime(start, allDay)
			}
			// Set the due date, convert it to ICALTime first.
			task.due = momentToICALTime(due, allDay)
		}
	},

	/**
	 * Sets the start date of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {moment} data.start The start date moment
	 * @param {boolean} data.allDay Whether the date is all-day
	 */
	setStart(state, { task, start, allDay }) {
		if (start === null) {
			// If the date is null, just set (remove) it.
			task.start = start
		} else {
			// Check, that the start date is before the due date.
			// If it is not, shift the due date to keep the difference between start and due equal.
			let due = task.dueMoment
			if (due.isValid() && start.isAfter(due)) {
				const currentstart = task.startMoment
				if (currentstart.isValid()) {
					due.add(start.diff(currentstart), 'ms')
				} else {
					due = start.clone()
				}
				task.due = momentToICALTime(due, allDay)
			}
			// Set the due date, convert it to ICALTime first.
			task.start = momentToICALTime(start, allDay)
		}
	},

	/**
	 * Sets the completed date of a task
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {moment|null} data.completedDate The completed date moment
	 */
	setCompletedDate(state, { task, completedDate }) {
		if (completedDate !== null) {
			// Check that the completed date is in the past.
			const now = moment(ICAL.Time.fromJSDate(new Date(), true), 'YYYYMMDDTHHmmssZ')
			if (completedDate.isAfter(now)) {
				showError(t('tasks', 'Completion date must be in the past.'))
				return
			}
			// Convert completed date to ICALTime first
			completedDate = momentToICALTime(completedDate, false)
		}
		// Set the completed date
		task.completedDate = completedDate
	},

	/**
	 * Toggles if the start and due dates of a task are all day
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task
	 */
	toggleAllDay(state, task) {
		task.allDay = !task.allDay
	},

	/**
	 * Move task to a different calendar
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {Calendar} data.calendar The calendar to move the task to
	 */
	setTaskCalendar(state, { task, calendar }) {
		task.calendar = calendar
	},

	/**
	 * Move task to a different calendar
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {string} data.related The uid of the related task
	 */
	setTaskParent(state, { task, related }) {
		task.related = related
	},

	/**
	 * Update a task etag
	 *
	 * @param {object} state The store object
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 */
	updateTaskEtag(state, { task }) {
		if (state.tasks[task.key] && task instanceof Task) {
			// replace task object data
			state.tasks[task.key].dav.etag = task.conflict
		} else {
			console.error('Error while replacing the etag of following task ', task)
		}
	},

	/**
	 * Resets the sync status
	 *
	 * @param {object} state The store object
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 */
	resetStatus(state, { task }) {
		if (state.tasks[task.key] && task instanceof Task) {
			// replace task object data
			state.tasks[task.key].syncStatus = null
		}
	},

	/**
	 * Update a task
	 *
	 * @param {object} state The store data
	 * @param {Task} task The task to update
	 */
	updateTask(state, task) {
		if (state.tasks[task.key] && task instanceof Task) {
			// replace task object data
			state.tasks[task.key].updateTask(task.jCal)

		} else {
			console.error('Error while replacing the following task ', task)
		}
	},

	/**
	 * Sets the search query
	 *
	 * @param {object} state The store data
	 * @param {string} searchQuery The search query
	 */
	setSearchQuery(state, searchQuery) {
		state.searchQuery = searchQuery
	},

	/**
	 * Sets the filter
	 *
	 * @param {object} state The store data
	 * @param {string} filter The filter
	 */
	setFilter(state, filter) {
		state.filter.tags = filter.tags
		state.filter = filter
	},

	addTaskForDeletion(state, { task }) {
		state.deletedTasks[task.key] = task
	},

	clearTaskFromDeletion(state, { task }) {
		if (state.deletedTasks[task.key] && task instanceof Task) {
			delete state.deletedTasks[task.key]
		}
	},

	/**
	 * Sets the delete countdown value
	 *
	 * @param {object} state The store data
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task
	 * @param {number} data.countdown The countdown value
	 */
	setTaskDeleteCountdown(state, { task, countdown }) {
		task.deleteCountdown = countdown
	},
}

/**
 * Parses tags and date/time/recurrence keywords from a task summary.
 *
 * @param {string} summary The raw task summary
 * @return {{tags: string[], keywords: object}} The parsed tags and keywords
 */
function parseTaskSummary(summary) {
	const parsed = parseString(summary)
	const keywords = parseTaskKeywords(parsed.summary, {
		now: moment(),
		locale: getLanguage(),
	})
	return { tags: parsed.tags, keywords }
}

const actions = {

	/**
	 * Creates a new task
	 *
	 * @param {object} context The store mutations
	 * @param {object} taskData The data of the new task
	 * @return {Promise}
	 */
	async createTask(context, taskData) {
		if (!taskData.calendar) {
			taskData.calendar = context.getters.getDefaultCalendar
		}

		// Don't try to create tasks in read-only calendars
		if (taskData.calendar.readOnly) {
			return
		}
		const task = new Task('BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Nextcloud Tasks v' + appVersion + '\nEND:VCALENDAR', taskData.calendar)

		const { tags, keywords } = parseTaskSummary(taskData.summary)

		task.created = ICAL.Time.fromJSDate(new Date(), true)
		task.summary = keywords.summary
		task.tags = tags
		task.hidesubtasks = 0
		if (taskData.priority) {
			task.priority = taskData.priority
		}
		if (taskData.complete) {
			task.complete = taskData.complete
		}
		if (taskData.note) {
			task.note = taskData.note
		}
		if (keywords.due) {
			// Keywords take precedence over defaults passed by the caller
			task.due = momentToICALTime(moment(keywords.due), keywords.allDay)
		} else {
			if (taskData.due) {
				task.due = taskData.due
			}
			if (taskData.start) {
				task.start = taskData.start
			}
			if (taskData.allDay) {
				task.allDay = taskData.allDay
			}
		}
		if (keywords.energyTime !== null) {
			task.energyTime = keywords.energyTime
		}
		if (keywords.energyComplexity !== null) {
			task.energyComplexity = keywords.energyComplexity
		}
		if (taskData.related) {
			task.related = taskData.related
		}
		if (keywords.recurrenceRule) {
			applyRecurrenceRuleToTask(task, keywords.recurrenceRule)
		}

		const vData = ICAL.stringify(task.jCal)

		if (!task.dav) {
			const response = await task.calendar.dav.createVObject(vData)
			task.dav = response
			task.syncStatus = new SyncStatus('success', t('tasks', 'Successfully created the task.'))
			context.commit('appendTask', task)
			context.commit('addTaskToCalendar', task)
			const parent = context.getters.getTaskByUid(task.related)
			context.commit('addTaskToParent', { task, parent })
			if (parent) {
				// Adding a subtask changes the parent's completion percentage and
				// reopens a completed parent when the new subtask is still open.
				await context.dispatch('recalculateSubtaskPercentComplete', { task: parent })
			}
			await context.dispatch('checkEnergyLimit', task)

			return task
		}
	},

	/**
	 * Duplicates an existing task. Subtasks are duplicated recursively.
	 *
	 * @param {object} context The store context
	 * @param {object} payload Destructuring object
	 * @param {Task} payload.task The task to duplicate
	 * @param {Calendar} [payload.calendar] The calendar to create the duplicate in (defaults to original task calendar)
	 * @param {Task|null} [payload.parent] The parent task to attach the duplicate to (optional)
	 * @return {Promise<Task>} The newly created duplicate task
	 */
	async duplicateTask(context, payload) {
		// Support being called with either the Task directly or a payload object
		// called as: duplicateTask(task) or duplicateTask({ task, calendar, parent })
		const task = payload && payload.task ? payload.task : payload
		const calendar = payload && payload.calendar ? payload.calendar : (task ? task.calendar : null)
		const parent = payload && Object.prototype.hasOwnProperty.call(payload, 'parent') ? payload.parent : null
		const skipParentSync = payload && Object.prototype.hasOwnProperty.call(payload, 'skipParentSync') ? payload.skipParentSync : false

		// Don't try to duplicate non-existing tasks
		if (!task) {
			return null
		}
		// Don't try to duplicate tasks into read-only calendars
		if (!calendar || calendar.readOnly) {
			return null
		}
		// Don't duplicate tasks with access class not PUBLIC into calendars shared with me
		if (calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return null
		}

		// Create a new Task from the existing task's jCal
		const vData = ICAL.stringify(task.jCal)
		const newTask = new Task(vData, calendar)

		// Assign a new UID and created timestamp
		newTask.uid = randomUUID()
		newTask.created = ICAL.Time.fromJSDate(new Date(), true)
		newTask.dav = null
		newTask.conflict = false

		// If a parent was provided, link to it. Otherwise, if the original task had
		// a related parent and that parent exists in the target calendar, keep relation.
		if (parent) {
			newTask.related = parent.uid
		} else if (task.related) {
			const existingParent = context.getters.getTaskByUid(task.related)
			if (existingParent && existingParent.calendar && existingParent.calendar.id === calendar.id) {
				newTask.related = task.related
			} else {
				newTask.related = null
			}
		}

		// Create the new vObject on the server
		try {
			const response = await calendar.dav.createVObject(ICAL.stringify(newTask.jCal))
			newTask.dav = response
			newTask.syncStatus = new SyncStatus('success', t('tasks', 'Successfully duplicated the task.'))
			context.commit('appendTask', newTask)
			context.commit('addTaskToCalendar', newTask)
			const parentLocal = context.getters.getTaskByUid(newTask.related)
			context.commit('addTaskToParent', { task: newTask, parent: parentLocal })
		} catch (error) {
			console.error(error)
			showError(t('tasks', 'Could not duplicate the task.'))
			return null
		}

		// Duplicate subtasks recursively, attaching them to the new parent
		await Promise.all(Object.values(task.subTasks).map(async (subTask) => {
			await context.dispatch('duplicateTask', { task: subTask, calendar, parent: newTask, skipParentSync: true })
		}))

		// The duplicated subtasks are attached now and all of them are known
		// locally, so the duplicate derives its completion percentage from them.
		newTask.loadedCompleted = true
		if (Object.keys(newTask.subTasks).length > 0) {
			await context.dispatch('recalculateSubtaskPercentComplete', { task: newTask, propagateParent: false })
		}
		// Only the outermost call recalculates the existing parent the duplicate
		// was attached to; nested calls attach to the duplicate handled above.
		if (!skipParentSync) {
			const existingParent = context.getters.getTaskByUid(newTask.related)
			if (existingParent && existingParent !== newTask) {
				await context.dispatch('recalculateSubtaskPercentComplete', { task: existingParent })
			}
		}

		return newTask
	},

	/**
	 * Deletes a task
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to delete
	 * @param {boolean} [data.dav] Trigger a dav deletion
	 * @param {boolean} [data.skipParentSync] Do not update the parent task after deleting
	 * @param {boolean} [data.notify] Whether to play the deletion sound (only for user deletions)
	 */
	async deleteTask(context, { task, dav = true, skipParentSync = false, notify = true }) {
		// Don't try to delete tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't delete tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}

		if (notify) {
			playTaskDeletionSound(context.rootState?.settings?.settings)
		}

		// Clear task from deletion array
		context.dispatch('clearTaskDeletion', task)

		/**
		 * Deletes a task from the store
		 *
		 * @return {Promise}
		 */
		async function deleteTaskFromStore() {
			context.commit('deleteTask', task)
			const parent = context.getters.getTaskByUid(task.related)
			context.commit('deleteTaskFromParent', { task, parent })
			context.commit('deleteTaskFromCalendar', task)
			// We emit the id of the deleted task, to close the sidebar in case it's open.
			emit('tasks:task:deleted', { taskId: task.uri })
			// Stop the delete timeout if no tasks are scheduled for deletion anymore
			if (Object.values(context.state.deletedTasks).length < 1) {
				clearInterval(context.state.deleteInterval)
				context.state.deleteInterval = null
			}
			if (!skipParentSync && parent) {
				// Removing a subtask changes the completion percentage of its parent.
				await context.dispatch('recalculateSubtaskPercentComplete', { task: parent })
			}
		}
		// Delete all subtasks first
		await Promise.all(Object.values(task.subTasks).map(async (subTask) => {
			await context.dispatch('deleteTask', { task: subTask, dav: true, skipParentSync: true, notify: false })
		}))
		// Only local delete if the task does not exist on the server
		if (task.dav && dav) {
			await task.dav.delete()
				.then(() => {
					return deleteTaskFromStore()
				})
				.catch((error) => {
					console.debug(error)
					task.syncStatus = new SyncStatus('error', t('tasks', 'Could not delete the task.'))
				})
		} else {
			await deleteTaskFromStore()
		}
	},

	/**
	 * Schedules a task for deletion
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to delete
	 * @return {Promise}
	 */
	async scheduleTaskDeletion(context, task) {
		// Don't try to delete tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't delete tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}

		// Play the deletion sound right away; the countdown deletes silently later.
		playTaskDeletionSound(context.rootState?.settings?.settings)

		context.commit('addTaskForDeletion', { task })
		context.commit('setTaskDeleteCountdown', { task, countdown: 7 })
		// Start the delete timeout if it is not running
		if (context.state.deleteInterval === null) {
			context.state.deleteInterval = setInterval(async () => {
				Object.values(context.state.deletedTasks).forEach(task => {
					context.commit('setTaskDeleteCountdown', { task, countdown: --task.deleteCountdown })
					if (task.deleteCountdown <= 0) {
						context.dispatch('deleteTask', { task, dav: true, notify: false })
					}
				})
			}, 1000)
		}
	},

	/**
	 * Cancels a scheduled task deletion
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to not delete
	 * @return {Promise}
	 */
	async clearTaskDeletion(context, task) {
		context.commit('clearTaskFromDeletion', { task })
		context.commit('setTaskDeleteCountdown', { task, countdown: null })
		// Stop the delete timeout if no tasks scheduled for deletion are left
		if (Object.values(context.state.deletedTasks).length === 0) {
			clearInterval(context.state.deleteInterval)
			context.state.deleteInterval = null
		}
	},

	/**
	 * Updates a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 * @return {Promise}
	 */
	async updateTask(context, task) {
		// Don't try to update tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		// If an update is currently running, we schedule another one an return
		if (task.updateRunning) {
			task.updateScheduled = true
			return
		}
		task.updateRunning = true
		task.updateScheduled = false

		const vCalendar = ICAL.stringify(task.jCal)

		if (!task.conflict) {
			task.dav.data = vCalendar
			task.syncStatus = new SyncStatus('sync', t('tasks', 'Synchronizing to the server.'))
			try {
				await task.dav.update()
				task.syncStatus = new SyncStatus('success', t('tasks', 'Task successfully saved to server.'))
			} catch (error) {
				// Wrong etag, we most likely have a conflict
				if (error && error.status === 412) {
					// Saving the new etag so that the user can manually
					// trigger a fetchCompleteData without any further errors
					task.conflict = error.xhr.getResponseHeader('etag')
					task.syncStatus = new SyncStatus('conflict', t('tasks', 'Could not update the task because it was changed on the server. Please click to refresh it, local changes will be discarded.'))
				} else {
					task.syncStatus = new SyncStatus('error', t('tasks', 'Could not update the task.'))
				}
			}
		} else {
			task.syncStatus = new SyncStatus('conflict', t('tasks', 'Could not update the task because it was changed on the server. Please click to refresh it, local changes will be discarded.'))
		}
		task.updateRunning = false
		// We have to run again if an update was scheduled in the meantime.
		if (task.updateScheduled) {
			await context.dispatch('updateTask', task)
		}
	},

	/**
	 * Retrieves the task with the given uri from the given calendar
	 * and commits the result
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Calendar} data.calendar The calendar
	 * @param {string} data.taskUri The uri of the requested task
	 * @return {Task}
	 */
	async getTaskByUri(context, { calendar, taskUri }) {
		const response = await calendar.dav.find(taskUri)
		if (response) {
			const task = new Task(response.data, calendar)
			task.dav = response
			if (task.related) {
				let parent = context.getters.getTaskByUid(task.related)
				// If the parent is not found locally, we try to get it from the server.
				if (!parent) {
					parent = await context.dispatch('getTaskByUid', { calendar, taskUid: task.related })
				}
				context.commit('addTaskToParent', { task, parent })
			}

			// In case we already have subtasks of this task in the store, add them as well.
			const subTasksInStore = context.getters.getTasksByParent(task)
			subTasksInStore.forEach(
				subTask => {
					context.commit('addTaskToParent', { task: subTask, parent: task })
				},
			)

			context.commit('appendTasksToCalendar', { calendar, tasks: [task] })
			context.commit('appendTasks', [task])
			return task
		} else {
			return null
		}
	},

	/**
	 * Retrieves the task with the given uid from the given calendar
	 * and commits the result
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Calendar} data.calendar The calendar
	 * @param {string} data.taskUid The uid of the requested task
	 * @return {Task}
	 */
	async getTaskByUid(context, { calendar, taskUid }) {
		const response = await findVTODObyUid(calendar, taskUid)
		// We expect to only get zero or one task when we query by UID.
		if (response.length) {
			const task = new Task(response[0].data, calendar)
			task.dav = response[0]
			if (task.related) {
				let parent = context.getters.getTaskByUid(task.related)
				// If the parent is not found locally, we try to get it from the server.
				if (!parent) {
					parent = await context.dispatch('getTaskByUid', { calendar, taskUid: task.related })
				}
				context.commit('addTaskToParent', { task, parent })
			}

			// In case we already have subtasks of this task in the store, add them as well.
			const subTasksInStore = context.getters.getTasksByParent(task)
			subTasksInStore.forEach(
				subTask => {
					context.commit('addTaskToParent', { task: subTask, parent: task })
				},
			)

			context.commit('appendTasksToCalendar', { calendar, tasks: [task] })
			context.commit('appendTasks', [task])
			return task
		} else {
			console.debug('no task')
			return null
		}
	},

	/**
	 * Toggles the completed state of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async toggleCompleted(context, task) {
		// Don't try to edit tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		if (task.completed) {
			await context.dispatch('setPercentComplete', { task, complete: 0, reopenSubtasks: true })
		} else {
			await context.dispatch('setPercentComplete', { task, complete: 100 })
		}
	},

	/**
	 * Sets the percent complete property of a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {number} data.complete The completion percentage
	 * @param {boolean} [data.propagateParent] Whether to update the parent task afterwards
	 * @param {boolean} [data.reopenSubtasks] Whether to reopen all subtasks (user unmarking the task)
	 * @param {Array<string>} [data.syncChain] Uids already updated while propagating upwards
	 * @param {boolean} [data.notify] Whether to play the completion sound (only for user completions)
	 */
	async setPercentComplete(context, { task, complete, propagateParent = true, reopenSubtasks = false, syncChain = [], notify = true }) {
		complete = Number(complete)
		if (hasCompletionState(task, complete)) {
			return
		}
		// Play before the first await so the browser still counts this as user
		// initiated audio playback.
		if (notify && complete === 100 && !task.completed) {
			playTaskCompletionSound(context.rootState?.settings?.settings)
		}
		// Recurring tasks are completed as a whole occurrence. The handler
		// creates a completed snapshot and advances the master task, so the
		// original subtasks stay open for the next occurrence.
		if (complete === 100 && task.isRecurring && task.recurrenceRule.recurrenceRuleValue) {
			const handled = await context.dispatch('handleRecurringTaskCompletion', { task })
			if (handled) {
				return
			}
		}
		if (complete < 100) {
			if (reopenSubtasks && complete === 0) {
				// Reopen all non-cancelled subtasks, mirroring how completing a task
				// completes its subtasks.
				await Promise.all(Object.values(task.subTasks || {}).map(async (subTask) => {
					if (subTask.status !== 'CANCELLED' && (subTask.complete !== 0 || subTask.completed)) {
						await context.dispatch('setPercentComplete', {
							task: subTask,
							complete: 0,
							reopenSubtasks: true,
							propagateParent: false,
						})
					}
				}))
			}
		} else {
			// complete all sub tasks
			await Promise.all(Object.values(task.subTasks || {}).map(async (subTask) => {
				if (!subTask.closed) {
					await context.dispatch('setPercentComplete', { task: subTask, complete: 100, propagateParent: false, notify: false })
				}
			}))
		}
		context.commit('setComplete', { task, complete })
		// Wait for the save before updating the parent, so a parent query for
		// completed subtasks sees the new state on the server.
		await context.dispatch('updateTask', task)
		if (propagateParent) {
			await context.dispatch('syncParentPercentComplete', { task, syncChain })
		}
	},

	/**
	 * Updates the completion percentage of the parent task of a task.
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task whose parent should be updated
	 * @param {Array<string>} [data.syncChain] Uids already updated while propagating upwards
	 */
	async syncParentPercentComplete(context, { task, syncChain = [] }) {
		const parent = context.getters.getParentTask(task)
		if (!parent || parent === task) {
			return
		}
		// Never rewrite a cancelled task, this would silently uncancel it.
		if (parent.status === 'CANCELLED') {
			return
		}
		if (syncChain.includes(parent.uid)) {
			return
		}
		await context.dispatch('recalculateSubtaskPercentComplete', {
			task: parent,
			syncChain: [...syncChain, task.uid],
		})
	},

	/**
	 * Recalculates the completion percentage of a task from its subtasks and
	 * persists the value if it changed.
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task whose completion percentage to recalculate
	 * @param {Array<string>} [data.syncChain] Uids already updated while propagating upwards
	 * @param {boolean} [data.propagateParent] Whether to update the parent task afterwards
	 */
	async recalculateSubtaskPercentComplete(context, { task, syncChain = [], propagateParent = true }) {
		if (!task || !task.subTasks) {
			return
		}
		if (task.status === 'CANCELLED' || task.calendar?.readOnly) {
			return
		}
		if (task.calendar?.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		// Recurring tasks are handled by the recurrence logic, do not trigger it
		// as a side effect of a subtask change.
		if (task.isRecurring && task.recurrenceRule?.recurrenceRuleValue) {
			return
		}
		// Make sure completed subtasks are known before deriving the percentage.
		// Loading the completed tasks of the whole calendar covers every task.
		if (!task.loadedCompleted && !task.calendar?.loadedCompleted) {
			await context.dispatch('getTasksFromCalendar', {
				calendar: task.calendar,
				completed: true,
				related: task.uid,
			})
			if (!task.loadedCompleted) {
				return
			}
		}
		const complete = computeSubtaskCompletion(task)
		if (complete === null) {
			return
		}
		// A task completed by the user stays completed while all counted subtasks
		// are done; the derived value is capped below 100 % to require that check.
		if (task.completed && complete === MAX_SUBTASK_COMPLETE) {
			return
		}
		if (hasCompletionState(task, complete)) {
			return
		}
		await context.dispatch('setPercentComplete', { task, complete, propagateParent, syncChain, notify: false })
	},

	/**
	 * Toggles the visibility of a tasks subtasks
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async toggleSubtasksVisibility(context, task) {
		context.commit('toggleSubtasksVisibility', task)
		context.dispatch('updateTask', task)
	},

	/**
	 * Toggles the visibility of a tasks completed subtasks
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async toggleCompletedSubtasksVisibility(context, task) {
		context.commit('toggleCompletedSubtasksVisibility', task)
		context.dispatch('updateTask', task)
	},

	/**
	 * Toggles the starred state of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async toggleStarred(context, task) {
		// Don't try to edit tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		context.commit('toggleStarred', task)
		context.dispatch('updateTask', task)
	},

	/**
	 * Toggles the pinned state of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async togglePinned(context, task) {
		// Don't try to edit tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		context.commit('togglePinned', task)
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the summary of a task.
	 *
	 * Tags and keywords in the summary are parsed like in createTask:
	 * `#tags` are added to the existing tags, keywords overwrite the due
	 * date, all-day flag and recurrence rule of the task.
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {string} data.summary The new summary
	 */
	async setSummary(context, { task, summary }) {
		const parsed = parseString(summary)
		const keywords = parseTaskKeywords(parsed.summary, {
			now: moment(),
			locale: getLanguage(),
		})

		context.commit('setSummary', { task, summary: keywords.summary })

		if (parsed.tags.length > 0) {
			const newTags = [...new Set(parsed.tags)].filter(tag => !task.tags.includes(tag))
			if (newTags.length > 0) {
				context.commit('setTags', { task, tags: task.tags.concat(newTags) })
			}
		}

		if (keywords.due) {
			context.commit('setDue', {
				task,
				due: moment(keywords.due),
				allDay: keywords.allDay,
			})
		}

		const hasEnergyKeyword = keywords.energyTime !== null || keywords.energyComplexity !== null
		if (hasEnergyKeyword) {
			context.commit('setEnergy', {
				task,
				time: keywords.energyTime !== null ? keywords.energyTime : task.energyTime,
				complexity: keywords.energyComplexity !== null ? keywords.energyComplexity : task.energyComplexity,
			})
		}

		if (keywords.recurrenceRule) {
			applyRecurrenceRuleToTask(task, keywords.recurrenceRule)
		}

		await context.dispatch('updateTask', task)
		if (hasEnergyKeyword) {
			await context.dispatch('checkEnergyLimit', task)
		}
	},

	/**
	 * Sets the note of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setNote(context, { task, note }) {
		if (note === task.note) {
			return
		}
		context.commit('setNote', { task, note })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the tags of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setTags(context, { task, tags }) {
		context.commit('setTags', { task, tags })
		context.dispatch('updateTask', task)
	},

	/**
	 * Adds a tag to a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async addTag(context, { task, tag }) {
		context.commit('addTag', { task, tag })
		context.dispatch('updateTask', task)
	},

	/**
	 * Adds an alarm to a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async addAlarm(context, { task, alarm }) {
		context.commit('addAlarm', { task, alarm })
		context.dispatch('updateTask', task)
	},

	/**
	 * Adds an alarm to a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async updateAlarm(context, { task, alarm, index }) {
		context.commit('updateAlarm', { task, alarm, index })
		context.dispatch('updateTask', task)
	},

	/**
	 * Removes an alarm from a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to remove
	 */
	async removeAlarm(context, { task, indexes }) {
		context.commit('removeAlarm', { task, indexes })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the priority of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setPriority(context, { task, priority }) {
		if (priority === task.priority) {
			return
		}
		// check priority to comply with RFC5545 (to be between 0 and 9)
		priority = (+priority < 0) ? 0 : (+priority > 9) ? 9 : Math.round(+priority)
		context.commit('setPriority', { task, priority })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the location of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setLocation(context, { task, location }) {
		if (location === task.location) {
			return
		}
		context.commit('setLocation', { task, location })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the URL of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setUrl(context, { task, url }) {
		if (url === task.customUrl) {
			return
		}
		context.commit('setUrl', { task, url })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the energy ratings of a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {number} [data.time] The duration rating (0 clears the rating)
	 * @param {number} [data.complexity] The complexity rating (0 clears the rating)
	 */
	async setEnergy(context, { task, time, complexity }) {
		// Don't edit tasks in read-only calendars
		if (task.calendar.readOnly) {
			return
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		const newTime = time === undefined ? task.energyTime : (time === null ? 0 : time)
		const newComplexity = complexity === undefined ? task.energyComplexity : (complexity === null ? 0 : complexity)
		if (newTime === task.energyTime && newComplexity === task.energyComplexity) {
			return
		}
		context.commit('setEnergy', { task, time: newTime, complexity: newComplexity })
		await context.dispatch('updateTask', task)
		await context.dispatch('checkEnergyLimit', task)
	},

	/**
	 * Emits an event when the energy of a task makes today's total exceed the daily limit.
	 *
	 * Only checks tasks which count towards today (scheduled today/overdue or completed today)
	 * and only when energy management is enabled.
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to check
	 */
	async checkEnergyLimit(context, task) {
		const settings = context.rootState?.settings?.settings || {}
		if (!settings.energyEnabled) {
			return
		}
		const plannedTasks = context.getters?.energyPlannedTodayTasks || []
		const consumedTasks = context.getters?.energyTodayTasks || []
		if (!plannedTasks.includes(task) && !consumedTasks.includes(task)) {
			return
		}
		const total = (context.getters?.energyToday || 0) + (context.getters?.energyPlannedToday || 0)
		const limit = Number(settings.dailyEnergy) || 15
		if (total > limit) {
			emit('tasks:energy:limit-exceeded', { total, limit })
		}
	},

	/**
	 * Sets the classification of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setClassification(context, { task, classification }) {
		// check classification to comply with RFC5545 values
		classification = (['PUBLIC', 'PRIVATE', 'CONFIDENTIAL'].indexOf(classification) > -1) ? classification : null
		context.commit('setClassification', { task, classification })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the status of a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {string|null} data.status The new status
	 * @param {boolean} [data.syncParent] Whether to update the parent task afterwards
	 */
	async setStatus(context, { task, status, syncParent = true }) {
		// check status to comply with RFC5545 values
		status = (['NEEDS-ACTION', 'COMPLETED', 'IN-PROCESS', 'CANCELLED'].indexOf(status) > -1) ? status : null
		if (status !== 'CANCELLED' && !task.completed) {
			// uncancel the parent task
			const parent = context.getters.getParentTask(task)
			if (parent && parent.closed) {
				await context.dispatch('setStatus', { task: parent, status: 'IN-PROCESS' })
			}
		} else {
			// set all open subtasks to cancelled. Do not update the parent while
			// cancelling its subtasks, it gets cancelled itself right after.
			await Promise.all(Object.values(task.subTasks || {}).map(async (subTask) => {
				if (!subTask.closed) {
					await context.dispatch('setStatus', { task: subTask, status: 'CANCELLED', syncParent: false })
				}
			}))
		}
		if (status === 'COMPLETED') {
			if (!task.completed) {
				playTaskCompletionSound(context.rootState?.settings?.settings)
			}
			// Completing a recurring task through the status selector has to go
			// through the same occurrence handling as the checkbox, before the
			// subtasks are completed, so they stay open for the next occurrence.
			if (!task.completed && task.isRecurring && task.recurrenceRule.recurrenceRuleValue) {
				const handled = await context.dispatch('handleRecurringTaskCompletion', { task })
				if (handled) {
					return
				}
			}
			// Completing a task also completes its open subtasks, matching the
			// completion percentage cascade.
			await Promise.all(Object.values(task.subTasks || {}).map(async (subTask) => {
				if (!subTask.closed) {
					await context.dispatch('setPercentComplete', { task: subTask, complete: 100, propagateParent: false, notify: false })
				}
			}))
		}
		context.commit('setStatus', { task, status })
		await context.dispatch('updateTask', task)
		if (syncParent) {
			await context.dispatch('syncParentPercentComplete', { task })
		}
	},

	/**
	 * Sets the sort order of a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {number} data.order The sort order
	 */
	async setSortOrder(context, { task, order }) {
		if (task.sortOrder === order) {
			return
		}
		context.commit('setSortOrder', { task, order })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the due date of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setDue(context, { task, due, allDay }) {
		context.commit('setDue', { task, due, allDay })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the start date of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setStart(context, { task, start, allDay }) {
		context.commit('setStart', { task, start, allDay })
		context.dispatch('updateTask', task)
	},

	/**
	 * Sets the completed date of a task
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async setCompletedDate(context, { task, completedDate }) {
		const previousCompletedDate = task.completedDate
		const wasCompleted = task.completed
		context.commit('setCompletedDate', { task, completedDate })
		// The mutation ignores completion dates in the future, so only complete
		// the subtasks when the date was actually applied.
		const dateApplied = !completedDate || task.completedDate !== previousCompletedDate
		if (dateApplied && completedDate && task.completed) {
			if (!wasCompleted) {
				playTaskCompletionSound(context.rootState?.settings?.settings)
			}
			// Setting the completed date completes the task, so complete its open
			// subtasks as well.
			const openSubtasks = Object.values(task.subTasks || {}).filter(subTask => !subTask.closed)
			if (openSubtasks.length > 0) {
				await Promise.all(openSubtasks.map(async (subTask) => {
					await context.dispatch('setPercentComplete', { task: subTask, complete: 100, propagateParent: false, notify: false })
				}))
			}
		}
		await context.dispatch('updateTask', task)
		await context.dispatch('syncParentPercentComplete', { task })
	},

	/**
	 * Sets the start or due date to the given day
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {number} data.day The day to set
	 */
	async setDate(context, { task, day }) {
		const start = task.startMoment.startOf('day')
		const due = task.dueMoment.startOf('day')
		day = moment().startOf('day').add(day, 'days')

		let diff
		// Adjust start date
		if (start.isValid()) {
			diff = start.diff(moment().startOf('day'), 'days')
			diff = diff < 0 ? 0 : diff
			if (diff !== day) {
				const newStart = task.startMoment.year(day.year()).month(day.month()).date(day.date())
				context.commit('setStart', { task, start: newStart })
				context.dispatch('updateTask', task)
			}
		// Adjust due date if start is not set but due is
		} else if (due.isValid()) {
			diff = due.diff(moment().startOf('day'), 'days')
			diff = diff < 0 ? 0 : diff
			if (diff !== day) {
				const newDue = task.dueMoment.year(day.year()).month(day.month()).date(day.date())
				context.commit('setDue', { task, due: newDue })
				context.dispatch('updateTask', task)
			}
		// Set the start date to appropriate value (make start the default)
		} else {
			context.commit('setStart', { task, start: day })
			context.dispatch('updateTask', task)
		}
	},

	/**
	 * Toggles if due and start date of a task are all-day
	 *
	 * @param {object} context The store context
	 * @param {Task} task The task to update
	 */
	async toggleAllDay(context, task) {
		// Don't try to toggle tasks from read-only calendars
		if (task.calendar.readOnly) {
			return task
		}
		// Don't edit tasks in shared calendars with access class not PUBLIC
		if (task.calendar.isSharedWithMe && task.class !== 'PUBLIC') {
			return
		}
		context.commit('toggleAllDay', task)
		if (+context.rootState.settings.settings.allDay !== +task.allDay) {
			context.dispatch('setSetting', { type: 'allDay', value: +task.allDay })
		}
		context.dispatch('updateTask', task)
	},

	/**
	 * Fetch the full vObject from the dav server
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to fetch
	 * @return {Promise}
	 */
	async fetchFullTask(context, { task }) {
		if (task.conflict !== '') {
			await context.commit('updateTaskEtag', { task })
		}
		return task.dav.fetchCompleteData()
			.then((response) => {
				const newTask = new Task(task.dav.data, task.calendar)
				task.syncStatus = new SyncStatus('success', t('tasks', 'Successfully updated the task.'))
				task.conflict = false
				context.commit('updateTask', newTask)
			})
			.catch((error) => { throw error })
	},

	/**
	 * Moves a task to a new parent task
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to move
	 * @param {Task} data.parent The new parent task
	 */
	async setTaskParent(context, { task, parent }) {
		const parentId = parent ? parent.uid : null
		// Never link a task to itself or to one of its descendants, this would
		// create a cycle in the subtask tree.
		if (parent && isTaskSelfOrDescendant(task, parent, context.getters.getTaskByUid)) {
			console.warn('Refusing to make a task a subtask of itself', task.summary, parent.summary)
			return
		}
		// Only update the parent in case it differs from the current one.
		if (task.related !== parentId) {
			// Remove the task from the old parents subtask list
			const oldParent = context.getters.getTaskByUid(task.related)
			context.commit('deleteTaskFromParent', { task, parent: oldParent })
			// Link to new parent
			task.related = parentId
			// Add task to new parents subtask list
			if (parent) {
				parent.subTasks[task.uid] = task
				// If the parent is completed, we complete the task
				if (parent.completed) {
					await context.dispatch('setPercentComplete', { task, complete: 100, propagateParent: false, notify: false })
				}
			}
			// We have to send an update.
			await context.dispatch('updateTask', task)
			// The subtask lists changed, so both parents get a new completion percentage.
			if (oldParent && oldParent !== parent) {
				await context.dispatch('recalculateSubtaskPercentComplete', { task: oldParent })
			}
			if (parent) {
				await context.dispatch('recalculateSubtaskPercentComplete', { task: parent })
			}
		}
	},

	/**
	 * Sets the recurrence rule for a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 * @param {object} data.recurrenceRule The recurrence rule data
	 */
	async setRecurrenceRule(context, { task, recurrenceRule }) {
		applyRecurrenceRuleToTask(task, recurrenceRule)

		await context.dispatch('updateTask', task)
	},

	/**
	 * Removes the recurrence rule from a task
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to update
	 */
	async removeRecurrenceRule(context, { task }) {
		// Remove the RRULE property from vtodo
		task.vtodo.removeAllProperties('rrule')

		// Reset the recurrence rule in the task model
		task._recurrenceRule = getDefaultRecurrenceRuleObject()
		task._hasMultipleRRules = false

		await context.dispatch('updateTask', task)
	},

	/**
	 * Creates a completed snapshot of a recurring task occurrence.
	 *
	 * The snapshot is stored as an independent task with a fresh UID, so it
	 * can coexist with the recurring master task in the calendar and in the
	 * store. Subtasks are snapshot recursively and attached to the snapshot
	 * parent, which keeps the original subtasks open for the next occurrence.
	 *
	 * The whole occurrence tree is built in memory first and then persisted in
	 * one go. If any write fails, the snapshots that were already stored are
	 * removed again, so a retry cannot leave duplicate completed occurrences.
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to snapshot
	 * @param {Task|null} [data.parent] The snapshot parent, if any
	 * @return {Promise<Task>} The created occurrence snapshot
	 * @throws {Error} If the occurrence or any of its subtasks cannot be stored
	 */
	async createCompletedOccurrence(context, { task, parent = null }) {
		if (!task || !task.calendar) {
			throw new Error('Cannot snapshot a task without a calendar')
		}

		// A previous attempt may have left a completed occurrence on the
		// server when its rollback failed. Refuse to create another one, so
		// the user has to reconcile the existing snapshot first.
		const existingSnapshot = Object.values(task.calendar.tasks || {}).find((search) => {
			if (search === task || !search.completed) {
				return false
			}
			const isSiblingOfMaster = search.vtodo.getAllProperties('related-to').some((property) => {
				return property.getFirstParameter('reltype') === 'SIBLING'
					&& property.getFirstValue() === task.uid
			})
			if (!isSiblingOfMaster) {
				return false
			}
			const occurrenceDay = task.dueMoment.isValid() ? task.dueMoment : task.startMoment
			const snapshotDay = search.dueMoment.isValid() ? search.dueMoment : search.startMoment
			return occurrenceDay.isValid()
				&& snapshotDay.isValid()
				&& occurrenceDay.isSame(snapshotDay, 'day')
		})
		if (existingSnapshot) {
			throw new Error('A completed occurrence of this task already exists')
		}

		const snapshots = []

		/**
		 * Builds the snapshot tree of a task and its subtasks in memory.
		 *
		 * @param {Task} source The task to snapshot
		 * @param {Task|null} parentSnapshot The snapshot parent, if any
		 * @return {Task} The snapshot of the given task
		 */
		const buildSnapshot = (source, parentSnapshot = null) => {
			// Don't try to create tasks in read-only calendars
			if (!source.calendar || source.calendar.readOnly) {
				throw new Error('Cannot snapshot a task in a read-only calendar')
			}
			// Don't create tasks in shared calendars with access class not PUBLIC
			if (source.calendar.isSharedWithMe && source.class !== 'PUBLIC') {
				throw new Error('Cannot snapshot a task in a shared calendar with a non-public access class')
			}

			const snapshot = buildCompletedOccurrenceTask(source, {
				parentUid: parentSnapshot ? parentSnapshot.uid : null,
				siblingUid: source === task && source.isRecurring ? source.uid : null,
			})
			snapshots.push(snapshot)

			Object.values(source.subTasks || {}).forEach((subTask) => {
				buildSnapshot(subTask, snapshot)
			})

			return snapshot
		}

		const occurrence = buildSnapshot(task, parent)

		const persistedSnapshots = []
		try {
			for (const snapshot of snapshots) {
				const response = await snapshot.calendar.dav.createVObject(ICAL.stringify(snapshot.jCal))
				snapshot.dav = response
				snapshot.syncStatus = new SyncStatus('success', t('tasks', 'Successfully created the task.'))
				context.commit('appendTask', snapshot)
				context.commit('addTaskToCalendar', snapshot)

				const parentLocal = context.getters.getTaskByUid(snapshot.related)
				context.commit('addTaskToParent', { task: snapshot, parent: parentLocal })

				persistedSnapshots.push(snapshot)
			}
		} catch (error) {
			// Remove the snapshots that were already stored, so a retry starts
			// from a clean state instead of duplicating completed occurrences.
			// The snapshots are removed from the deepest subtask upwards. If a
			// deletion fails, the rollback stops and keeps the remaining
			// snapshots in the store, because they are still on the server.
			for (const snapshot of persistedSnapshots.reverse()) {
				try {
					await snapshot.dav.delete()
				} catch (cleanupError) {
					console.error('Could not remove a partially created occurrence snapshot:', cleanupError)
					snapshot.syncStatus = new SyncStatus('error', t('tasks', 'Could not delete the task.'))
					break
				}
				const parentLocal = context.getters.getTaskByUid(snapshot.related)
				context.commit('deleteTaskFromParent', { task: snapshot, parent: parentLocal })
				context.commit('deleteTask', snapshot)
				context.commit('deleteTaskFromCalendar', snapshot)
			}
			throw error
		}

		return occurrence
	},

	/**
	 * Handles the completion of a recurring task occurrence.
	 *
	 * A completed snapshot of the current occurrence is persisted first. Only
	 * after that succeeds is the master task advanced to the next occurrence
	 * and reopened, so a failed save never loses the completion record.
	 *
	 * @param {object} context The store context
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task that was completed
	 * @return {Promise<boolean>} Whether the occurrence was handled here
	 */
	async handleRecurringTaskCompletion(context, { task }) {
		// Only process if task is recurring
		if (!task.isRecurring || !task.recurrenceRule.recurrenceRuleValue) {
			return false
		}

		// Get the instance date (the current due/start date)
		const instanceDate = task.due || task.start

		// Without a date there is no occurrence to advance to, the normal
		// completion flow completes the master task instead.
		if (!instanceDate) {
			return false
		}

		let nextOccurrenceData
		try {
			nextOccurrenceData = getNextOccurrence(task, instanceDate)
		} catch (error) {
			console.error('Error calculating the next occurrence of a recurring task:', error)
			showError(t('tasks', 'Error processing recurring task'))
			return true
		}

		// The last occurrence is completed by the normal completion flow,
		// which also completes the remaining subtasks.
		if (!nextOccurrenceData.nextMoment) {
			return false
		}

		// Persist the completed occurrence before touching the master task.
		try {
			const occurrence = await context.dispatch('createCompletedOccurrence', { task })
			if (!occurrence) {
				throw new Error('Could not create the completed occurrence')
			}
		} catch (error) {
			console.error('Error creating the completed occurrence of a recurring task:', error)
			showError(t('tasks', 'Error processing recurring task'))
			return true
		}

		const nextMoment = nextOccurrenceData.nextMoment

		// Calculate offset between start and due if both are set
		let startOffset = null
		if (task.start && task.due) {
			const currentStart = task.startMoment
			const currentDue = task.dueMoment
			if (currentStart.isValid() && currentDue.isValid()) {
				startOffset = currentDue.diff(currentStart)
			}
		}

		// Update the appropriate date field
		if (task.due) {
			context.commit('setDue', {
				task,
				due: nextMoment,
				allDay: task.allDay,
			})
		} else if (task.start) {
			// If only start date exists, update that
			context.commit('setStart', {
				task,
				start: nextMoment,
				allDay: task.allDay,
			})
		}

		// Update start date if both dates were set, maintaining the offset
		if (task.due && startOffset !== null) {
			const nextStart = nextMoment.clone().subtract(startOffset, 'ms')
			context.commit('setStart', {
				task,
				start: nextStart,
				allDay: task.allDay,
			})
		}

		// Reset completion status on master task
		task.setComplete(0)
		task.setCompleted(false)
		task.setStatus(null)

		// Decrement COUNT if the rule has a count limit
		// This ensures the count reflects remaining occurrences
		if (nextOccurrenceData.hasCountLimit) {
			const rruleProp = task.vtodo.getFirstProperty('rrule')
			if (rruleProp) {
				const rruleValue = rruleProp.getFirstValue()
				rruleValue.count = rruleValue.count - 1
			}
		}

		// Save the updated master task
		await context.dispatch('updateTask', task)

		return true
	},

	/**
	 * Moves a task to a new calendar or parent task
	 *
	 * @param {object} context The store mutations
	 * @param {object} data Destructuring object
	 * @param {Task} data.task The task to move
	 * @param {Calendar} data.calendar The calendar to move the task to
	 * @param {Task} data.parent The new parent task
	 * @return {Task} The moved task
	 */
	async moveTask(context, { task, calendar, parent = null }) {
		// Don't try to move tasks from read-only calendars
		if (task.calendar.readOnly) {
			return task
		}
		// Don't move tasks with access class not PUBLIC from or to calendars shared with me
		if ((task.calendar.isSharedWithMe || calendar.isSharedWithMe) && task.class !== 'PUBLIC') {
			return
		}
		// Don't move if source and target calendar are the same.
		if (task.dav && task.calendar !== calendar) {
			// Move all subtasks first
			await Promise.all(Object.values(task.subTasks).map(async (subTask) => {
				await context.dispatch('moveTask', { task: subTask, calendar, parent: task })
			}))

			await task.dav.move(calendar.dav)
				.then((response) => {
					context.commit('deleteTaskFromCalendar', task)
					context.commit('deleteTask', task)
					// Update the calendar of the task
					context.commit('setTaskCalendar', { task, calendar })
					// Remove the task from the calendar, add it to the new one
					context.commit('addTaskToCalendar', task)
					context.commit('appendTask', task)
					task.syncStatus = new SyncStatus('success', t('tasks', 'Task successfully moved to new calendar.'))
				})
				.catch((error) => {
					console.error(error)
					showError(t('tasks', 'An error occurred'))
				})
		}

		// Set the new parent
		await context.dispatch('setTaskParent', { task, parent })

		return task
	},
}

export default { state, getters, mutations, actions }
