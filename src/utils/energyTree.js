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
		total += getEffectiveEnergy(subTask, seen)
	}
	if (identity !== null) {
		seen.delete(identity)
	}
	return total
}
