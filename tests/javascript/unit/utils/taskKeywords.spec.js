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

import { parseTaskKeywords, resolveLocale } from '../../../../src/utils/taskKeywords.js'

import moment from '@nextcloud/moment'
import { describe, expect, it } from 'vitest'

// The test setup pins the clock to Tuesday, 2019-01-01T12:34:56
const noKeyword = (summary) => ({
	summary,
	due: null,
	allDay: null,
	recurrenceRule: null,
	energyTime: null,
	energyComplexity: null,
	hasKeyword: false,
})

describe('utils/taskKeywords - resolveLocale', () => {
	it('maps Portuguese variants to pt', () => {
		expect(resolveLocale('pt_BR')).toBe('pt')
		expect(resolveLocale('pt-PT')).toBe('pt')
		expect(resolveLocale('pt')).toBe('pt')
	})

	it('falls back to en for other languages', () => {
		expect(resolveLocale('en')).toBe('en')
		expect(resolveLocale('en_GB')).toBe('en')
		expect(resolveLocale('de')).toBe('en')
		expect(resolveLocale(undefined)).toBe('en')
	})
})

describe('utils/taskKeywords - Portuguese', () => {
	const locale = 'pt_BR'

	it('sets the due date to today for @hoje', () => {
		expect(parseTaskKeywords('Lavar os pratos @hoje', { locale })).toEqual({
			summary: 'Lavar os pratos',
			due: '2019-01-01T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('sets the due date to tomorrow', () => {
		expect(parseTaskKeywords('Pagar conta amanhã', { locale })).toEqual({
			summary: 'Pagar conta',
			due: '2019-01-02T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses explicit hours with h suffix and connector', () => {
		expect(parseTaskKeywords('Reunião @hoje 15h', { locale })).toEqual({
			summary: 'Reunião',
			due: '2019-01-01T15:00:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('Reunião hoje as 15h', { locale })).toEqual({
			summary: 'Reunião',
			due: '2019-01-01T15:00:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('Reunião hoje 15h30', { locale })).toEqual({
			summary: 'Reunião',
			due: '2019-01-01T15:30:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('Reunião hoje 15:30', { locale })).toEqual({
			summary: 'Reunião',
			due: '2019-01-01T15:30:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses named times alone as today', () => {
		expect(parseTaskKeywords('X de manhã', { locale }).due).toBe('2019-01-01T09:00:00')
		expect(parseTaskKeywords('X à tarde', { locale }).due).toBe('2019-01-01T13:00:00')
		expect(parseTaskKeywords('X de noite', { locale }).due).toBe('2019-01-01T19:00:00')
		expect(parseTaskKeywords('X à tarde', { locale }).summary).toBe('X')
		expect(parseTaskKeywords('X à tarde', { locale }).allDay).toBe(false)
	})

	it('parses night synonyms as 19:00', () => {
		for (const text of ['X de noite', 'X a noite', 'X à noite', 'X noite']) {
			const result = parseTaskKeywords(text, { locale })
			expect(result.summary).toBe('X')
			expect(result.due).toBe('2019-01-01T19:00:00')
			expect(result.allDay).toBe(false)
		}
		expect(parseTaskKeywords('Dizer boa noite', { locale })).toEqual(noKeyword('Dizer boa noite'))
	})

	it('combines named times with dates', () => {
		expect(parseTaskKeywords('X amanhã à tarde', { locale })).toEqual({
			summary: 'X',
			due: '2019-01-02T13:00:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses weekly recurrence on a single weekday', () => {
		expect(parseTaskKeywords('Academia toda sex', { locale })).toEqual({
			summary: 'Academia',
			due: '2019-01-04T00:00:00',
			allDay: true,
			recurrenceRule: {
				frequency: 'WEEKLY',
				interval: 1,
				count: null,
				until: null,
				byDay: ['FR'],
				byMonth: [],
				byMonthDay: [],
				bySetPosition: null,
			},
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses weekly recurrence on a day list', () => {
		const result = parseTaskKeywords('Academia toda sex, sab, dom', { locale })
		expect(result.summary).toBe('Academia')
		expect(result.due).toBe('2019-01-04T00:00:00')
		expect(result.recurrenceRule.byDay).toEqual(['FR', 'SA', 'SU'])
		expect(parseTaskKeywords('Y toda segunda e quarta', { locale }).recurrenceRule.byDay).toEqual(['MO', 'WE'])
		expect(parseTaskKeywords('Y toda segunda', { locale }).due).toBe('2019-01-07T00:00:00')
	})

	it('parses daily, weekly and monthly recurrence', () => {
		const daily = parseTaskKeywords('X todo dia', { locale })
		expect(daily.summary).toBe('X')
		expect(daily.due).toBe('2019-01-01T00:00:00')
		expect(daily.recurrenceRule.frequency).toBe('DAILY')

		const weekly = parseTaskKeywords('X toda semana', { locale })
		expect(weekly.recurrenceRule.frequency).toBe('WEEKLY')
		expect(weekly.recurrenceRule.byDay).toEqual(['TU'])

		const monthly = parseTaskKeywords('X todo mês', { locale })
		expect(monthly.recurrenceRule.frequency).toBe('MONTHLY')
		expect(monthly.recurrenceRule.byMonthDay).toEqual([1])
	})

	it('parses standalone repetition terms', () => {
		const weekly = parseTaskKeywords('X semanalmente', { locale })
		expect(weekly.summary).toBe('X')
		expect(weekly.due).toBe('2019-01-01T00:00:00')
		expect(weekly.recurrenceRule).toMatchObject({ frequency: 'WEEKLY', interval: 1, byDay: ['TU'] })

		const monthly = parseTaskKeywords('X mensalmente', { locale })
		expect(monthly.recurrenceRule).toMatchObject({ frequency: 'MONTHLY', interval: 1, byMonthDay: [1] })

		const yearly = parseTaskKeywords('X anualmente', { locale })
		expect(yearly.summary).toBe('X')
		expect(yearly.due).toBe('2019-01-01T00:00:00')
		expect(yearly.recurrenceRule).toMatchObject({
			frequency: 'YEARLY',
			interval: 1,
			byMonth: [1],
			byMonthDay: [1],
		})
	})

	it('parses a fixed day of the month', () => {
		const result = parseTaskKeywords('Pagar conta todo dia 1', { locale })
		expect(result.summary).toBe('Pagar conta')
		expect(result.due).toBe('2019-01-01T00:00:00')
		expect(result.recurrenceRule).toMatchObject({ frequency: 'MONTHLY', byMonthDay: [1] })

		const later = parseTaskKeywords('Pagar conta todo dia 1', { locale, now: moment('2019-01-15T12:00:00') })
		expect(later.due).toBe('2019-02-01T00:00:00')
	})

	it('parses the first and last business day of the month', () => {
		const first = parseTaskKeywords('X todo primeiro dia útil', { locale })
		expect(first.summary).toBe('X')
		expect(first.due).toBe('2019-01-01T00:00:00')
		expect(first.recurrenceRule).toEqual({
			frequency: 'MONTHLY',
			interval: 1,
			count: null,
			until: null,
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			byMonth: [],
			byMonthDay: [],
			bySetPosition: 1,
		})

		const february = parseTaskKeywords('X todo primeiro dia útil', { locale, now: moment('2019-01-05T12:00:00') })
		expect(february.due).toBe('2019-02-01T00:00:00')

		const last = parseTaskKeywords('X todo último dia útil', { locale })
		expect(last.summary).toBe('X')
		expect(last.due).toBe('2019-01-31T00:00:00')
		expect(last.recurrenceRule.bySetPosition).toBe(-1)
	})

	it('parses comma separated weekdays', () => {
		const result = parseTaskKeywords('X toda seg, qua, sex', { locale })
		expect(result.summary).toBe('X')
		expect(result.due).toBe('2019-01-02T00:00:00')
		expect(result.recurrenceRule).toMatchObject({ frequency: 'WEEKLY', byDay: ['MO', 'WE', 'FR'] })
	})

	it('parses every weekday aliases without leaving text behind', () => {
		for (const text of [
			'X todo dia útil',
			'X todo dia util',
			'X todo dia de semana',
			'X todos os dias úteis',
			'X todos os dias de semana',
		]) {
			const result = parseTaskKeywords(text, { locale })
			expect(result.summary).toBe('X')
			expect(result.due).toBe('2019-01-01T00:00:00')
			expect(result.recurrenceRule).toMatchObject({
				frequency: 'WEEKLY',
				interval: 1,
				byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			})
		}

		const weekend = parseTaskKeywords('X todo dia útil', { locale, now: moment('2019-01-05T12:00:00') })
		expect(weekend.due).toBe('2019-01-07T00:00:00')
	})

	it('parses dia de semana variants for the first and last weekday of the month', () => {
		const first = parseTaskKeywords('X todo primeiro dia de semana', { locale })
		expect(first.summary).toBe('X')
		expect(first.due).toBe('2019-01-01T00:00:00')
		expect(first.recurrenceRule).toMatchObject({
			frequency: 'MONTHLY',
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
			bySetPosition: 1,
		})

		const last = parseTaskKeywords('X último dia de semana do mês', { locale })
		expect(last.summary).toBe('X')
		expect(last.due).toBe('2019-01-31T00:00:00')
		expect(last.recurrenceRule.bySetPosition).toBe(-1)
	})

	it('parses custom intervals', () => {
		const days = parseTaskKeywords('X a cada 3 dias', { locale })
		expect(days.summary).toBe('X')
		expect(days.due).toBe('2019-01-01T00:00:00')
		expect(days.recurrenceRule).toMatchObject({ frequency: 'DAILY', interval: 3 })

		const weeks = parseTaskKeywords('X a cada 2 semanas', { locale })
		expect(weeks.recurrenceRule).toMatchObject({ frequency: 'WEEKLY', interval: 2, byDay: ['TU'] })

		const months = parseTaskKeywords('X a cada 3 meses', { locale })
		expect(months.recurrenceRule).toMatchObject({ frequency: 'MONTHLY', interval: 3, byMonthDay: [1] })

		const years = parseTaskKeywords('X a cada 2 anos', { locale })
		expect(years.recurrenceRule).toMatchObject({
			frequency: 'YEARLY',
			interval: 2,
			byMonth: [1],
			byMonthDay: [1],
		})
	})

	it('sets daily recurrence for named times', () => {
		// 09:00 has already passed at 12:34, so it starts tomorrow
		const morning = parseTaskKeywords('X toda manhã', { locale })
		expect(morning.summary).toBe('X')
		expect(morning.due).toBe('2019-01-02T09:00:00')
		expect(morning.allDay).toBe(false)
		expect(morning.recurrenceRule.frequency).toBe('DAILY')

		// 13:00 and 19:00 are still ahead today
		const afternoon = parseTaskKeywords('X toda tarde', { locale })
		expect(afternoon.due).toBe('2019-01-01T13:00:00')
		expect(afternoon.recurrenceRule.frequency).toBe('DAILY')

		const evening = parseTaskKeywords('X toda noite', { locale })
		expect(evening.due).toBe('2019-01-01T19:00:00')
		expect(evening.recurrenceRule.frequency).toBe('DAILY')
	})

	it('combines weekdays with explicit times', () => {
		const result = parseTaskKeywords('X toda sexta 9h', { locale })
		expect(result.summary).toBe('X')
		expect(result.due).toBe('2019-01-04T09:00:00')
		expect(result.allDay).toBe(false)
		expect(result.recurrenceRule.byDay).toEqual(['FR'])

		// When today is the matching weekday and the time already passed, move to next week
		const fridayNoon = moment('2019-01-04T12:34:56')
		const nextWeek = parseTaskKeywords('X toda sexta 9h', { locale, now: fridayNoon })
		expect(nextWeek.due).toBe('2019-01-11T09:00:00')
	})

	it('keeps the original summary when nothing remains', () => {
		expect(parseTaskKeywords('@hoje', { locale })).toEqual(noKeyword('@hoje'))
	})

	it('ignores keywords inside words or email addresses', () => {
		expect(parseTaskKeywords('usuario@hoje.com', { locale })).toEqual(noKeyword('usuario@hoje.com'))
		expect(parseTaskKeywords('revisar amanhãzinha', { locale })).toEqual(noKeyword('revisar amanhãzinha'))
	})

	it('does not touch tags', () => {
		const result = parseTaskKeywords('Lavar #casa @hoje', { locale })
		expect(result.summary).toBe('Lavar #casa')
		expect(result.due).toBe('2019-01-01T00:00:00')
	})
})

describe('utils/taskKeywords - English', () => {
	const locale = 'en'

	it('parses today and tomorrow', () => {
		expect(parseTaskKeywords('Wash dishes @today', { locale })).toEqual({
			summary: 'Wash dishes',
			due: '2019-01-01T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('Pay bill tomorrow', { locale })).toEqual({
			summary: 'Pay bill',
			due: '2019-01-02T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses weekday recurrence', () => {
		const friday = parseTaskKeywords('Gym every friday', { locale })
		expect(friday.summary).toBe('Gym')
		expect(friday.due).toBe('2019-01-04T00:00:00')
		expect(friday.recurrenceRule.frequency).toBe('WEEKLY')
		expect(friday.recurrenceRule.byDay).toEqual(['FR'])

		const list = parseTaskKeywords('Gym every mon, fri', { locale })
		expect(list.due).toBe('2019-01-04T00:00:00')
		expect(list.recurrenceRule.byDay).toEqual(['MO', 'FR'])
	})

	it('parses named times and daily recurrence', () => {
		const morning = parseTaskKeywords('X every morning', { locale })
		expect(morning.summary).toBe('X')
		expect(morning.due).toBe('2019-01-02T09:00:00')
		expect(morning.allDay).toBe(false)
		expect(morning.recurrenceRule.frequency).toBe('DAILY')

		expect(parseTaskKeywords('X in the afternoon', { locale }).due).toBe('2019-01-01T13:00:00')
		expect(parseTaskKeywords('X in the evening', { locale }).due).toBe('2019-01-01T19:00:00')
	})

	it('parses explicit times including am/pm', () => {
		expect(parseTaskKeywords('X today at 15:30', { locale })).toEqual({
			summary: 'X',
			due: '2019-01-01T15:30:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('X today at 3pm', { locale }).due).toBe('2019-01-01T15:00:00')
		expect(parseTaskKeywords('X today at 9am', { locale }).due).toBe('2019-01-01T09:00:00')
	})

	it('does not recognise Portuguese keywords', () => {
		expect(parseTaskKeywords('Lavar os pratos @hoje', { locale })).toEqual(noKeyword('Lavar os pratos @hoje'))
	})

	it('parses repetition terms and intervals', () => {
		const yearly = parseTaskKeywords('X yearly', { locale })
		expect(yearly.recurrenceRule).toMatchObject({
			frequency: 'YEARLY',
			byMonth: [1],
			byMonthDay: [1],
		})

		expect(parseTaskKeywords('X every 2 weeks', { locale }).recurrenceRule).toMatchObject({
			frequency: 'WEEKLY',
			interval: 2,
			byDay: ['TU'],
		})
		expect(parseTaskKeywords('X every 3 days', { locale }).recurrenceRule).toMatchObject({
			frequency: 'DAILY',
			interval: 3,
		})
		expect(parseTaskKeywords('X every month on day 15', { locale }).due).toBe('2019-01-15T00:00:00')
		expect(parseTaskKeywords('X first business day', { locale }).due).toBe('2019-01-01T00:00:00')
	})

	it('parses every weekday', () => {
		const result = parseTaskKeywords('X every weekday', { locale })
		expect(result.summary).toBe('X')
		expect(result.due).toBe('2019-01-01T00:00:00')
		expect(result.recurrenceRule).toMatchObject({
			frequency: 'WEEKLY',
			interval: 1,
			byDay: ['MO', 'TU', 'WE', 'TH', 'FR'],
		})
	})
})

describe('utils/taskKeywords - numeric dates', () => {
	it('parses a day/month date in Portuguese using the current year', () => {
		expect(parseTaskKeywords('Lavar a louça 04/12', { locale: 'pt_BR' })).toEqual({
			summary: 'Lavar a louça',
			due: '2019-12-04T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
	})

	it('parses a day/month/year date in Portuguese', () => {
		expect(parseTaskKeywords('Lavar a louça 04/01/2027', { locale: 'pt_BR' }).due).toBe('2027-01-04T00:00:00')
		expect(parseTaskKeywords('Lavar a louça 4/1/2027', { locale: 'pt_BR' }).due).toBe('2027-01-04T00:00:00')
		expect(parseTaskKeywords('Lavar a louça 04-01-2027', { locale: 'pt_BR' }).due).toBe('2027-01-04T00:00:00')
		expect(parseTaskKeywords('Lavar a louça 04-01-2027', { locale: 'pt_BR' }).summary).toBe('Lavar a louça')
	})

	it('parses ISO dates in both languages', () => {
		for (const locale of ['pt_BR', 'en']) {
			expect(parseTaskKeywords('X 2027-01-04', { locale }).due).toBe('2027-01-04T00:00:00')
			expect(parseTaskKeywords('X 2027-01-04', { locale }).summary).toBe('X')
		}
	})

	it('parses month/day dates in English', () => {
		expect(parseTaskKeywords('Wash dishes 12/04', { locale: 'en' }).due).toBe('2019-12-04T00:00:00')
		expect(parseTaskKeywords('Wash dishes 12/04', { locale: 'en' }).summary).toBe('Wash dishes')
		expect(parseTaskKeywords('Wash dishes 12/04/2027', { locale: 'en' }).due).toBe('2027-12-04T00:00:00')
	})

	it('combines numeric dates with times', () => {
		expect(parseTaskKeywords('Reunião 04/01/2027 as 15h', { locale: 'pt_BR' })).toEqual({
			summary: 'Reunião',
			due: '2027-01-04T15:00:00',
			allDay: false,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: true,
		})
		expect(parseTaskKeywords('X 04/12 9h', { locale: 'pt_BR' }).due).toBe('2019-12-04T09:00:00')
		expect(parseTaskKeywords('X 12/04/2027 at 3pm', { locale: 'en' }).due).toBe('2027-12-04T15:00:00')
	})

	it('rolls a date without year to the next year when it has passed', () => {
		const now = moment('2026-12-15T12:34:56')
		expect(parseTaskKeywords('X 04/12', { locale: 'pt_BR', now }).due).toBe('2027-12-04T00:00:00')

		const sameDay = moment('2026-12-04T12:34:56')
		expect(parseTaskKeywords('X 04/12', { locale: 'pt_BR', now: sameDay }).due).toBe('2026-12-04T00:00:00')
		expect(parseTaskKeywords('X 04/12 9h', { locale: 'pt_BR', now: sameDay }).due).toBe('2027-12-04T09:00:00')
	})

	it('keeps an explicit year even if the date is in the past', () => {
		expect(parseTaskKeywords('X 04/12/2020', { locale: 'pt_BR' }).due).toBe('2020-12-04T00:00:00')
	})

	it('handles leap days', () => {
		expect(parseTaskKeywords('X 29/02/2024', { locale: 'pt_BR' }).due).toBe('2024-02-29T00:00:00')
		expect(parseTaskKeywords('X 29/02', { locale: 'pt_BR' }).due).toBe('2020-02-29T00:00:00')
		expect(parseTaskKeywords('X 29/02/2019', { locale: 'pt_BR' })).toEqual(noKeyword('X 29/02/2019'))
	})

	it('ignores invalid dates', () => {
		for (const text of ['X 31/02/2027', 'X 04/13', 'X 00/12', 'X 12/00', 'X 04/12/27']) {
			expect(parseTaskKeywords(text, { locale: 'pt_BR' })).toEqual(noKeyword(text))
		}
		expect(parseTaskKeywords('X 13/04', { locale: 'en' })).toEqual(noKeyword('X 13/04'))
	})

	it('does not match dates inside words', () => {
		expect(parseTaskKeywords('abc04/12', { locale: 'pt_BR' })).toEqual(noKeyword('abc04/12'))
	})

	it('keeps tags and handles the earliest date expression', () => {
		const withTag = parseTaskKeywords('Lavar #casa 04/12', { locale: 'pt_BR' })
		expect(withTag.summary).toBe('Lavar #casa')
		expect(withTag.due).toBe('2019-12-04T00:00:00')

		const first = parseTaskKeywords('X 04/12 amanhã', { locale: 'pt_BR' })
		expect(first.summary).toBe('X amanhã')
		expect(first.due).toBe('2019-12-04T00:00:00')

		const second = parseTaskKeywords('X amanhã 04/12', { locale: 'pt_BR' })
		expect(second.summary).toBe('X 04/12')
		expect(second.due).toBe('2019-01-02T00:00:00')
	})
})

describe('utils/taskKeywords - energy', () => {
	it('parses !duration/complexity without setting a due date', () => {
		for (const locale of ['pt_BR', 'en']) {
			expect(parseTaskKeywords('Lavar !2/2', { locale })).toEqual({
				summary: 'Lavar',
				due: null,
				allDay: null,
				recurrenceRule: null,
				energyTime: 2,
				energyComplexity: 2,
				hasKeyword: true,
			})
		}
	})

	it('combines energy with date keywords in any order', () => {
		const first = parseTaskKeywords('Reunião @hoje !3/1', { locale: 'pt_BR' })
		expect(first).toEqual({
			summary: 'Reunião',
			due: '2019-01-01T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: 3,
			energyComplexity: 1,
			hasKeyword: true,
		})

		const second = parseTaskKeywords('Reunião !2/3 @amanhã', { locale: 'pt_BR' })
		expect(second).toEqual({
			summary: 'Reunião',
			due: '2019-01-02T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: 2,
			energyComplexity: 3,
			hasKeyword: true,
		})

		const third = parseTaskKeywords('Meeting tomorrow !4/5', { locale: 'en' })
		expect(third).toEqual({
			summary: 'Meeting',
			due: '2019-01-02T00:00:00',
			allDay: true,
			recurrenceRule: null,
			energyTime: 4,
			energyComplexity: 5,
			hasKeyword: true,
		})
	})

	it('ignores invalid energy keywords and keeps them in the summary', () => {
		for (const text of ['X !6/2', 'X !0/2', 'X !2', 'X !2/6', 'X !2/3/4', 'X foo!2/2', 'Fazer isso!']) {
			expect(parseTaskKeywords(text, { locale: 'pt_BR' })).toEqual(noKeyword(text))
		}
		expect(parseTaskKeywords('!2/2', { locale: 'pt_BR' })).toEqual(noKeyword('!2/2'))
	})

	it('does not steal numeric dates', () => {
		expect(parseTaskKeywords('X 2/2', { locale: 'pt_BR' }).due).toBe('2019-02-02T00:00:00')
		expect(parseTaskKeywords('X @2/2', { locale: 'pt_BR' }).due).toBe('2019-02-02T00:00:00')
	})
})
