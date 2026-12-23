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

import {
	buildTaskUidIndex,
	getCompletedEnergyContributions,
	hasAncestorInBucket,
} from './energyConsumption.js'
import { getOpenEffectiveEnergy } from './energyTree.js'

import moment from '@nextcloud/moment'

export const MAX_TAG_ITEMS = 8

/**
 * Returns the completed energy contributions of each day of a week.
 *
 * @param {Array<object>} tasks The tasks in memory
 * @param {moment.Moment} weekStart The Sunday that starts the week
 * @return {Array<{date: object, dateKey: string, contributions: Array<object>, total: number}>} The week contributions
 */
export function getWeekContributions(tasks, weekStart) {
	const start = moment(weekStart).startOf('day')
	const days = []
	for (let offset = 0; offset <= 6; offset++) {
		const date = start.clone().add(offset, 'days')
		const contributions = getCompletedEnergyContributions(tasks, date)
		const total = contributions.reduce((sum, item) => sum + item.energy, 0)
		days.push({
			date,
			dateKey: date.format('YYYY-MM-DD'),
			contributions,
			total,
		})
	}
	return days
}

/**
 * Groups energy contributions by task list.
 *
 * @param {Array<{task: object, energy: number}>} contributions The contributions
 * @return {Array<{id: string, name: string, color: string|null, energy: number, percentage: number}>} The distribution
 */
export function buildListDistribution(contributions = []) {
	const list = Array.isArray(contributions) ? contributions : []
	const total = list.reduce((sum, item) => sum + (Number(item.energy) || 0), 0)
	const groups = new Map()
	for (const item of list) {
		const calendar = item.task?.calendar || {}
		const id = calendar.id || 'unknown'
		if (!groups.has(id)) {
			groups.set(id, {
				id,
				name: calendar.displayName || '',
				color: calendar.color || null,
				energy: 0,
			})
		}
		groups.get(id).energy += Number(item.energy) || 0
	}
	return [...groups.values()]
		.map(group => ({
			...group,
			percentage: total > 0 ? group.energy / total * 100 : 0,
		}))
		.sort((a, b) => b.energy - a.energy)
}

/**
 * Groups energy contributions by tag.
 *
 * A task with several tags splits its energy equally between them, so the
 * distribution always adds up to the total energy. Tasks without tags go to
 * the uncategorized bucket (tag: null). Tags beyond the limit are summed into
 * the other bucket.
 *
 * @param {Array<{task: object, energy: number}>} contributions The contributions
 * @param {number} [maxTags] Maximum number of items before grouping the rest
 * @return {{items: Array<{tag: string|null, energy: number, percentage: number}>, other: {energy: number, percentage: number}|null, total: number}} The distribution
 */
export function buildTagDistribution(contributions = [], maxTags = MAX_TAG_ITEMS) {
	const list = Array.isArray(contributions) ? contributions : []
	const total = list.reduce((sum, item) => sum + (Number(item.energy) || 0), 0)
	const groups = new Map()
	for (const item of list) {
		const energy = Number(item.energy) || 0
		if (energy <= 0) {
			continue
		}
		const rawTags = Array.isArray(item.task?.tags) ? item.task.tags : []
		const tags = [...new Set(rawTags.filter(tag => typeof tag === 'string' && tag.trim() !== ''))]
		const buckets = tags.length > 0 ? tags : [null]
		const share = energy / buckets.length
		for (const tag of buckets) {
			if (!groups.has(tag)) {
				groups.set(tag, { tag, energy: 0 })
			}
			groups.get(tag).energy += share
		}
	}
	const sorted = [...groups.values()].sort((a, b) => b.energy - a.energy)
	const limit = Math.max(1, Math.floor(Number(maxTags) || MAX_TAG_ITEMS))
	const kept = sorted.slice(0, limit)
	const rest = sorted.slice(limit)
	const items = kept.map(group => ({
		...group,
		percentage: total > 0 ? group.energy / total * 100 : 0,
	}))
	const otherEnergy = rest.reduce((sum, group) => sum + group.energy, 0)
	return {
		items,
		other: rest.length > 0
			? { energy: otherEnergy, percentage: total > 0 ? otherEnergy / total * 100 : 0 }
			: null,
		total,
	}
}

/**
 * Computes effort patterns from the energy contributions of a week.
 *
 * Duration and complexity averages are weighted by the contributed energy.
 * The top tasks are the contributions with the highest energy.
 *
 * @param {Array<{task: object, energy: number}>} contributions The contributions
 * @return {{averageDuration: number|null, averageComplexity: number|null, totalEnergy: number, topTasks: Array<{task: object, energy: number}>}} The patterns
 */
export function buildEffortPatterns(contributions = []) {
	const list = Array.isArray(contributions) ? contributions : []
	let totalEnergy = 0
	let durationSum = 0
	let durationWeight = 0
	let complexitySum = 0
	let complexityWeight = 0
	for (const item of list) {
		const energy = Number(item.energy) || 0
		if (energy <= 0) {
			continue
		}
		totalEnergy += energy
		const task = item.task || {}
		const duration = Number(task.energyTime) || 0
		if (duration > 0) {
			durationSum += duration * energy
			durationWeight += energy
		}
		const complexity = Number(task.energyComplexity) || 0
		if (complexity > 0) {
			complexitySum += complexity * energy
			complexityWeight += energy
		}
	}
	return {
		averageDuration: durationWeight > 0 ? durationSum / durationWeight : null,
		averageComplexity: complexityWeight > 0 ? complexitySum / complexityWeight : null,
		totalEnergy,
		topTasks: [...list]
			.filter(item => (Number(item.energy) || 0) > 0)
			.sort((a, b) => b.energy - a.energy)
			.slice(0, 5),
	}
}

/**
 * Returns the day with the highest consumed energy of a week summary.
 *
 * @param {object} summary The weekly summary
 * @return {object|null} The busiest day or null when nothing was consumed
 */
export function getBusiestDay(summary) {
	const days = Array.isArray(summary?.days) ? summary.days : []
	let busiest = null
	for (const day of days) {
		if (day.consumed > 0 && (!busiest || day.consumed > busiest.consumed)) {
			busiest = day
		}
	}
	return busiest
}

/**
 * Returns the open tasks whose task tree has no energy rating.
 *
 * Only the topmost unrated open task of each tree is returned, so a parent and
 * its unrated subtasks are not listed more than once. A subtask covered by an
 * open ancestor with its own rating is not listed, because that rating already
 * represents the whole subtree.
 *
 * @param {Array<object>} tasks The tasks in memory
 * @param {number} [limit] Maximum number of tasks
 * @return {Array<object>} The open tasks without an energy rating
 */
export function findUnratedOpenRoots(tasks = [], limit = 5) {
	const list = Array.isArray(tasks) ? tasks : []
	const taskIndex = buildTaskUidIndex(list)
	const energyCache = new Map()
	const effectiveEnergy = task => {
		if (!energyCache.has(task)) {
			energyCache.set(task, getOpenEffectiveEnergy(task))
		}
		return energyCache.get(task)
	}
	const qualifies = task => !task.closed && effectiveEnergy(task) === 0
	const hasOwnRating = task => (Number(task.energy) || 0) > 0
	const unrated = list.filter(task => {
		if (!qualifies(task)) {
			return false
		}
		if (hasAncestorInBucket(task, qualifies, taskIndex)) {
			return false
		}
		return !hasAncestorInBucket(task, ancestor => !ancestor.closed && hasOwnRating(ancestor), taskIndex)
	})
	return unrated.slice(0, Math.max(0, Number(limit) || 5))
}
