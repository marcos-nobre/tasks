/**
 * @license AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 */

import { getEffectiveEnergy, getEffectiveEnergyForDay, getOpenEffectiveEnergy } from '../../../../src/utils/energyTree.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

const task = (uid, energy = 0, subTasks = {}) => ({ uid, key: uid, energy, subTasks })

describe('utils/energyTree - getEffectiveEnergy', () => {
	it('prefers the root rating when the root is rated', () => {
		const child1 = task('child1', 3)
		const child2 = task('child2', 3)
		const root = task('root', 5, { child1, child2 })
		expect(getEffectiveEnergy(root)).toBe(5)
	})

	it('sums subtasks when the root is unrated', () => {
		const child1 = task('child1', 2)
		const child2 = task('child2', 3)
		const root = task('root', 0, { child1, child2 })
		expect(getEffectiveEnergy(root)).toBe(5)
	})

	it('sums nested subtask trees recursively', () => {
		const grandChild = task('grandchild', 4)
		const child = task('child', 0, { grandChild })
		const root = task('root', 0, { child })
		expect(getEffectiveEnergy(root)).toBe(4)
	})

	it('ignores cycles between subtasks after using a rated task', () => {
		const root = task('root')
		const child = task('child', 3)
		root.subTasks = { child }
		child.subTasks = { root }
		expect(getEffectiveEnergy(root)).toBe(3)
	})

	it('returns 0 for unrated cycles and empty tasks', () => {
		const a = task('a')
		const b = task('b')
		a.subTasks = { b }
		b.subTasks = { a }
		expect(getEffectiveEnergy(a)).toBe(0)
		expect(getEffectiveEnergy(null)).toBe(0)
		expect(getEffectiveEnergy(task('empty'))).toBe(0)
	})
})

describe('utils/energyTree - getOpenEffectiveEnergy', () => {
	it('skips closed subtasks when the root is unrated', () => {
		const done = { ...task('done', 3), closed: true }
		const open = task('open', 2)
		const root = task('root', 0, { done, open })
		expect(getOpenEffectiveEnergy(root)).toBe(2)
	})

	it('keeps the root rating when the root is rated', () => {
		const done = { ...task('done', 3), closed: true }
		const root = task('root', 5, { done })
		expect(getOpenEffectiveEnergy(root)).toBe(5)
	})

	it('skips closed subtrees recursively', () => {
		const doneChild = { ...task('doneChild', 4), closed: true }
		const doneParent = { ...task('doneParent', 0, { doneChild }), closed: true }
		const openChild = task('openChild', 2)
		const root = task('root', 0, { doneParent, openChild })
		expect(getOpenEffectiveEnergy(root)).toBe(2)
	})

	it('guards against cycles and empty tasks', () => {
		const root = task('root')
		const child = task('child', 3)
		root.subTasks = { child }
		child.subTasks = { root }
		expect(getOpenEffectiveEnergy(root)).toBe(3)
		expect(getOpenEffectiveEnergy(null)).toBe(0)
		expect(getOpenEffectiveEnergy(task('empty'))).toBe(0)
	})
})

describe('utils/energyTree - getEffectiveEnergyForDay', () => {
	const completedOn = (task, date) => ({
		...task,
		completed: true,
		completedDateMoment: moment(date),
	})

	it('keeps the root rating when the root is rated', () => {
		const child = completedOn(task('child', 3), '2019-01-01T10:00:00')
		const root = completedOn(task('root', 5, { child }), '2019-01-01T12:00:00')
		expect(getEffectiveEnergyForDay(root, moment('2019-01-01T12:00:00'))).toBe(5)
	})

	it('only sums subtasks completed on the requested day', () => {
		const mondayChild = completedOn(task('mondayChild', 3), '2018-12-31T10:00:00')
		const tuesdayChild = completedOn(task('tuesdayChild', 2), '2019-01-01T10:00:00')
		const root = completedOn(task('root', 0, { mondayChild, tuesdayChild }), '2019-01-01T12:00:00')
		expect(getEffectiveEnergyForDay(root, moment('2019-01-01T12:00:00'))).toBe(2)
		expect(getEffectiveEnergyForDay(root, moment('2018-12-31T12:00:00'))).toBe(3)
	})

	it('handles nested subtrees and cycles', () => {
		const grandChild = completedOn(task('grandChild', 4), '2019-01-01T09:00:00')
		const child = completedOn(task('child', 0, { grandChild }), '2019-01-01T10:00:00')
		const root = completedOn(task('root', 0, { child }), '2019-01-01T12:00:00')
		expect(getEffectiveEnergyForDay(root, moment('2019-01-01T12:00:00'))).toBe(4)

		const cycleRoot = completedOn(task('cycleRoot', 0), '2019-01-01T12:00:00')
		const cycleChild = completedOn(task('cycleChild', 3), '2019-01-01T12:00:00')
		cycleRoot.subTasks = { cycleChild }
		cycleChild.subTasks = { cycleRoot }
		expect(getEffectiveEnergyForDay(cycleRoot, moment('2019-01-01T12:00:00'))).toBe(3)
		expect(getEffectiveEnergyForDay(null, moment('2019-01-01T12:00:00'))).toBe(0)
	})
})
