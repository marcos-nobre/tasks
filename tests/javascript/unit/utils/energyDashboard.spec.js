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
 */

import {
	buildEffortPatterns,
	buildListDistribution,
	buildTagDistribution,
	findUnratedOpenRoots,
	getBusiestDay,
	getWeekContributions,
} from '../../../../src/utils/energyDashboard.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

const createTask = (overrides = {}) => ({
	uid: overrides.uid || 'task',
	key: overrides.uid || 'task',
	related: null,
	completed: false,
	completedDateMoment: moment.invalid(),
	closed: false,
	energy: 0,
	energyTime: 0,
	energyComplexity: 0,
	tags: [],
	subTasks: {},
	...overrides,
})

const calendar = (id, displayName, color) => ({ id, displayName, color })

describe('utils/energyDashboard - getWeekContributions', () => {
	it('collects the contributions of each day of the week', () => {
		const sunday = createTask({
			uid: 'sunday',
			completed: true,
			completedDateMoment: moment('2018-12-30T10:00:00'),
			energy: 4,
			calendar: calendar('work', 'Work', '#111111'),
		})
		const monday = createTask({
			uid: 'monday',
			completed: true,
			completedDateMoment: moment('2018-12-31T10:00:00'),
			energy: 2.5,
			calendar: calendar('home', 'Home', '#222222'),
		})
		const days = getWeekContributions([sunday, monday], moment('2018-12-30T00:00:00'))
		expect(days).toHaveLength(7)
		expect(days[0].dateKey).toBe('2018-12-30')
		expect(days[0].total).toBe(4)
		expect(days[1].total).toBe(2.5)
		expect(days[2].total).toBe(0)
		expect(days[6].dateKey).toBe('2019-01-05')
	})
})

describe('utils/energyDashboard - buildListDistribution', () => {
	it('groups the energy by calendar and keeps the colors', () => {
		const work = calendar('work', 'Work', '#111111')
		const home = calendar('home', 'Home', '#222222')
		const distribution = buildListDistribution([
			{ task: { calendar: work }, energy: 3 },
			{ task: { calendar: home }, energy: 1 },
			{ task: { calendar: work }, energy: 4 },
		])
		expect(distribution.map(item => [item.id, item.name, item.color, item.energy])).toEqual([
			['work', 'Work', '#111111', 7],
			['home', 'Home', '#222222', 1],
		])
		expect(distribution[0].percentage).toBeCloseTo(87.5)
		expect(distribution[1].percentage).toBeCloseTo(12.5)
	})

	it('returns an empty distribution without contributions', () => {
		expect(buildListDistribution([])).toEqual([])
	})
})

describe('utils/energyDashboard - buildTagDistribution', () => {
	it('splits a task energy between its tags and keeps the total', () => {
		const distribution = buildTagDistribution([
			{ task: { tags: ['work', 'home'] }, energy: 4 },
			{ task: { tags: ['work'] }, energy: 2 },
		])
		expect(distribution.items.map(item => [item.tag, item.energy])).toEqual([
			['work', 4],
			['home', 2],
		])
		expect(distribution.total).toBe(6)
		const sum = distribution.items.reduce((total, item) => total + item.energy, 0)
		expect(sum).toBeCloseTo(distribution.total)
	})

	it('puts tasks without tags in the uncategorized bucket', () => {
		const distribution = buildTagDistribution([
			{ task: { tags: [] }, energy: 2 },
			{ task: {}, energy: 1 },
		])
		expect(distribution.items).toHaveLength(1)
		expect(distribution.items[0].tag).toBe(null)
		expect(distribution.items[0].energy).toBe(3)
	})

	it('groups tags beyond the limit into the other bucket', () => {
		const contributions = ['a', 'b', 'c'].map((tag, index) => ({
			task: { tags: [tag] },
			energy: 3 - index,
		}))
		const distribution = buildTagDistribution(contributions, 2)
		expect(distribution.items.map(item => [item.tag, item.energy])).toEqual([
			['a', 3],
			['b', 2],
		])
		expect(distribution.other.energy).toBe(1)
		expect(distribution.other.percentage).toBeCloseTo(1 / 6 * 100)
	})

	it('deduplicates repeated tags on the same task', () => {
		const distribution = buildTagDistribution([{ task: { tags: ['work', 'work'] }, energy: 4 }])
		expect(distribution.items.map(item => [item.tag, item.energy])).toEqual([['work', 4]])
	})
})

describe('utils/energyDashboard - buildEffortPatterns', () => {
	it('weights the duration and complexity averages by the energy', () => {
		const patterns = buildEffortPatterns([
			{ task: { uid: 'a', energyTime: 5, energyComplexity: 1 }, energy: 3 },
			{ task: { uid: 'b', energyTime: 1, energyComplexity: 5 }, energy: 1 },
		])
		expect(patterns.averageDuration).toBeCloseTo(4)
		expect(patterns.averageComplexity).toBeCloseTo(2)
		expect(patterns.totalEnergy).toBe(4)
	})

	it('returns the top tasks sorted by energy', () => {
		const contributions = [
			{ task: { uid: 'a' }, energy: 1 },
			{ task: { uid: 'b' }, energy: 5 },
			{ task: { uid: 'c' }, energy: 3 },
		]
		const patterns = buildEffortPatterns(contributions)
		expect(patterns.topTasks.map(item => item.task.uid)).toEqual(['b', 'c', 'a'])
	})

	it('handles contributions without ratings', () => {
		const patterns = buildEffortPatterns([{ task: { uid: 'a' }, energy: 2 }])
		expect(patterns.averageDuration).toBe(null)
		expect(patterns.averageComplexity).toBe(null)
	})
})

describe('utils/energyDashboard - getBusiestDay', () => {
	it('returns the day with the highest consumed energy', () => {
		const summary = {
			days: [
				{ dateKey: '2018-12-30', consumed: 0 },
				{ dateKey: '2018-12-31', consumed: 12 },
				{ dateKey: '2019-01-01', consumed: 15 },
			],
		}
		expect(getBusiestDay(summary).dateKey).toBe('2019-01-01')
		expect(getBusiestDay({ days: [{ consumed: 0 }] })).toBe(null)
		expect(getBusiestDay(null)).toBe(null)
	})
})

describe('utils/energyDashboard - findUnratedOpenRoots', () => {
	it('lists only the topmost unrated open task of each tree', () => {
		const child = createTask({ uid: 'child', related: 'parent' })
		const parent = createTask({ uid: 'parent', subTasks: { child } })
		const rated = createTask({ uid: 'rated', energy: 3 })
		const result = findUnratedOpenRoots([parent, child, rated])
		expect(result.map(task => task.uid)).toEqual(['parent'])
	})

	it('skips trees covered by a rating and closed tasks', () => {
		const ratedChild = createTask({ uid: 'ratedChild', related: 'parent', energy: 4 })
		const parent = createTask({ uid: 'parent', subTasks: { ratedChild } })
		const closed = createTask({ uid: 'closed', closed: true })
		expect(findUnratedOpenRoots([parent, ratedChild, closed])).toEqual([])
	})

	it('does not list an unrated subtask covered by a rated parent', () => {
		const ratedParent = createTask({ uid: 'ratedParent', energy: 5 })
		const child = createTask({ uid: 'child', related: 'ratedParent' })
		ratedParent.subTasks = { child }
		const result = findUnratedOpenRoots([ratedParent, child])
		expect(result).toEqual([])
	})

	it('lists an unrated subtask that is not covered by an unrated parent', () => {
		const ratedChild = createTask({ uid: 'ratedChild', related: 'parent', energy: 3 })
		const unratedChild = createTask({ uid: 'unratedChild', related: 'parent' })
		const parent = createTask({
			uid: 'parent',
			subTasks: { ratedChild, unratedChild },
		})
		const result = findUnratedOpenRoots([parent, ratedChild, unratedChild])
		expect(result.map(task => task.uid)).toEqual(['unratedChild'])
	})
})
