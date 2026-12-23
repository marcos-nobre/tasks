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

/**
 * Returns the effective energy of a task tree.
 *
 * If the task itself has an energy rating (> 0), that rating represents the
 * whole subtree. Otherwise the effective energies of its subtasks are summed.
 * The seen set guards against cycles in broken subtask relations.
 *
 * @param {object} task The task
 * @param {Set<string>} [seen] Already visited task identities
 * @return {number} The effective energy of the task tree
 */
export function getEffectiveEnergy(task, seen = new Set()) {
	return getTreeEnergy(task, seen, false)
}

/**
 * Returns the energy still planned for a task tree.
 *
 * Like getEffectiveEnergy, but closed subtasks are skipped: their energy was
 * already counted when they were completed, so it must not be planned again
 * through the parent task.
 *
 * @param {object} task The task
 * @param {Set<string>} [seen] Already visited task identities
 * @return {number} The effective open energy of the task tree
 */
export function getOpenEffectiveEnergy(task, seen = new Set()) {
	return getTreeEnergy(task, seen, true)
}

/**
 * Computes the effective energy of a task tree.
 *
 * @param {object} task The task
 * @param {Set<string>} seen Already visited task identities
 * @param {boolean} skipClosed Whether closed subtasks are skipped
 * @return {number} The effective energy of the task tree
 */
function getTreeEnergy(task, seen, skipClosed) {
	if (!task) {
		return 0
	}
	const identity = task.uid ?? task.key ?? null
	if (identity !== null && seen.has(identity)) {
		return 0
	}
	const ownEnergy = Number(task.energy) || 0
	if (ownEnergy > 0) {
		return ownEnergy
	}
	if (identity !== null) {
		seen.add(identity)
	}
	const subTasks = task.subTasks && typeof task.subTasks === 'object' ? task.subTasks : {}
	let total = 0
	for (const subTask of Object.values(subTasks)) {
		if (skipClosed && subTask?.closed) {
			continue
		}
		total += getTreeEnergy(subTask, seen, skipClosed)
	}
	if (identity !== null) {
		seen.delete(identity)
	}
	return total
}
