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
 * along with this program. If not, see <http://www.gnu.org/licenses/>.
 *
 */

import {
	applyRecurrenceRuleToTask,
	mapRecurrenceRuleValueToRecurrenceRuleObject,
} from '../../../../src/models/recurrenceRule.js'
import Task from '../../../../src/models/task.js'

import { loadICS } from '../../../assets/loadAsset.js'

import { RecurValue } from '@nextcloud/calendar-js'
import { describe, expect, it } from 'vitest'

const createTask = () => new Task(loadICS('vcalendars/vcalendar-default'), {})

const readRule = (task) => {
	const recur = task.vtodo.getFirstProperty('rrule').getFirstValue()
	return mapRecurrenceRuleValueToRecurrenceRuleObject(RecurValue.fromICALJs(recur), new Date(2019, 0, 1))
}

describe('models/recurrenceRule - applyRecurrenceRuleToTask', () => {
	it('applies a weekly rule with BYDAY', () => {
		const task = createTask()
		applyRecurrenceRuleToTask(task, {
			frequency: 'WEEKLY',
			interval: 1,
			byDay: ['FR'],
			byMonth: [],
			byMonthDay: [],
			bySetPosition: null,
		})

		expect(task.isRecurring).toBe(true)
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.byDay).toEqual(['FR'])
		expect(task.hasMultipleRRules).toBe(false)

		const mapped = readRule(task)
		expect(mapped.frequency).toBe('WEEKLY')
		expect(mapped.byDay).toEqual(['FR'])
		expect(mapped.isUnsupported).toBe(false)
	})

	it('applies daily and monthly rules', () => {
		const daily = createTask()
		applyRecurrenceRuleToTask(daily, { frequency: 'DAILY', interval: 1 })
		expect(readRule(daily).frequency).toBe('DAILY')
		expect(readRule(daily).isUnsupported).toBe(false)

		const monthly = createTask()
		applyRecurrenceRuleToTask(monthly, { frequency: 'MONTHLY', interval: 1, byMonthDay: [15] })
		expect(readRule(monthly).frequency).toBe('MONTHLY')
		expect(readRule(monthly).byMonthDay).toEqual([15])
		expect(readRule(monthly).isUnsupported).toBe(false)
	})

	it('replaces an existing rule instead of adding a second one', () => {
		const task = createTask()
		applyRecurrenceRuleToTask(task, { frequency: 'DAILY', interval: 1 })
		applyRecurrenceRuleToTask(task, { frequency: 'WEEKLY', interval: 1, byDay: ['MO', 'FR'] })
		expect(task.vtodo.getAllProperties('rrule')).toHaveLength(1)
		expect(task.recurrenceRule.frequency).toBe('WEEKLY')
		expect(task.recurrenceRule.byDay).toEqual(['MO', 'FR'])
	})

	it('sets a start date when the task has no date yet', () => {
		const task = createTask()
		expect(task.start).toBeNull()
		expect(task.due).toBeNull()

		applyRecurrenceRuleToTask(task, { frequency: 'DAILY', interval: 1 })

		expect(task.start).not.toBeNull()
		expect(task.allDay).toBe(true)
		expect(task.startMoment.format('YYYY-MM-DD')).toBe('2019-01-01')
	})

	it('applies yearly and first business day rules supported by the editor', () => {
		const yearly = createTask()
		applyRecurrenceRuleToTask(yearly, { frequency: 'YEARLY', interval: 1, byMonth: [1], byMonthDay: [1] })
		const mappedYearly = readRule(yearly)
		expect(mappedYearly.frequency).toBe('YEARLY')
		expect(mappedYearly.byMonth).toEqual([1])
		expect(mappedYearly.byMonthDay).toEqual([1])
		expect(mappedYearly.isUnsupported).toBe(false)

		const firstBusiness = createTask()
		applyRecurrenceRuleToTask(firstBusiness, {
			frequency: 'MONTHLY',
			interval: 1,
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			bySetPosition: 1,
		})
		const mappedBusiness = readRule(firstBusiness)
		expect(mappedBusiness.frequency).toBe('MONTHLY')
		expect(mappedBusiness.bySetPosition).toBe(1)
		expect(mappedBusiness.isUnsupported).toBe(false)
	})
})
