/**
 * Nextcloud - Tasks
 *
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

import moment from '@nextcloud/moment'

// Map iCalendar BYDAY codes to JavaScript Date#getDay() values
const DAY_TO_JS_DAY = {
	SU: 0,
	MO: 1,
	TU: 2,
	WE: 3,
	TH: 4,
	FR: 5,
	SA: 6,
}
const JS_DAY_TO_DAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const BUSINESS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR']

const BOUNDARY_BEFORE = '(^|\\s)@?'
const BOUNDARY_AFTER = '(?=$|\\s|[.,;:!?])'
const ENERGY_BOUNDARY_BEFORE = '(^|\\s)'

/*
 * Dictionaries of supported keywords per language.
 * All phrases are stored normalized (lowercase and without diacritics).
 */
const DICTIONARIES = {
	en: {
		today: ['today'],
		tomorrow: ['tomorrow'],
		daily: ['every day', 'daily'],
		weekly: ['every week', 'weekly'],
		monthly: ['every month', 'monthly'],
		weekdayTriggers: ['every'],
		weekdaySeparators: [',', 'and'],
		weekdays: {
			MO: ['monday', 'mon'],
			TU: ['tuesday', 'tue'],
			WE: ['wednesday', 'wed'],
			TH: ['thursday', 'thu'],
			FR: ['friday', 'fri'],
			SA: ['saturday', 'sat'],
			SU: ['sunday', 'sun'],
		},
		namedTimes: [
			{ words: ['in the morning'], daily: ['every morning'], hour: 9, minute: 0 },
			{ words: ['in the afternoon'], daily: ['every afternoon'], hour: 13, minute: 0 },
			{ words: ['in the evening'], daily: ['every evening'], hour: 19, minute: 0 },
		],
		timeConnectors: ['at'],
		meridiem: true,
		yearly: ['every year', 'yearly', 'annually'],
		monthlyDayTriggers: ['every month on day'],
		intervalPrefixes: ['every'],
		intervalUnits: {
			DAILY: ['days', 'day'],
			WEEKLY: ['weeks', 'week'],
			MONTHLY: ['months', 'month'],
			YEARLY: ['years', 'year'],
		},
		businessDays: {
			first: ['first business day', 'first working day', 'first weekday'],
			last: ['last business day', 'last working day', 'last weekday'],
		},
		allWeekdays: ['every weekday', 'every working day'],
		dateOrder: 'MDY',
	},
	pt: {
		today: ['hoje'],
		tomorrow: ['amanha'],
		daily: ['todo dia', 'todos os dias', 'diariamente'],
		weekly: ['toda semana', 'semanalmente'],
		monthly: ['todo mes', 'mensalmente'],
		weekdayTriggers: ['toda', 'todo'],
		weekdaySeparators: [',', 'e'],
		weekdays: {
			SU: ['domingo', 'dom'],
			MO: ['segunda-feira', 'segunda', 'seg'],
			TU: ['terca-feira', 'terca', 'ter'],
			WE: ['quarta-feira', 'quarta', 'qua'],
			TH: ['quinta-feira', 'quinta', 'qui'],
			FR: ['sexta-feira', 'sexta', 'sex'],
			SA: ['sabado', 'sab'],
		},
		namedTimes: [
			{ words: ['de manha'], daily: ['toda manha'], hour: 9, minute: 0 },
			{ words: ['a tarde'], daily: ['toda tarde'], hour: 13, minute: 0 },
			{ words: ['de noite', 'a noite', 'noite'], daily: ['toda noite'], hour: 19, minute: 0, avoidAfter: ['boa'] },
		],
		timeConnectors: ['as', 'a'],
		meridiem: false,
		yearly: ['anualmente', 'todo ano', 'todos os anos'],
		monthlyDayTriggers: ['todo dia', 'todos os dias'],
		intervalPrefixes: ['a cada'],
		intervalUnits: {
			DAILY: ['dias', 'dia'],
			WEEKLY: ['semanas', 'semana'],
			MONTHLY: ['meses', 'mes'],
			YEARLY: ['anos', 'ano'],
		},
		businessDays: {
			first: [
				'todo primeiro dia util do mes',
				'todo primeiro dia util',
				'no primeiro dia util do mes',
				'no primeiro dia util',
				'primeiro dia util do mes',
				'todo primeiro dia de semana do mes',
				'todo primeiro dia de semana',
				'no primeiro dia de semana do mes',
				'no primeiro dia de semana',
				'primeiro dia de semana do mes',
			],
			last: [
				'todo ultimo dia util do mes',
				'todo ultimo dia util',
				'no ultimo dia util do mes',
				'no ultimo dia util',
				'ultimo dia util do mes',
				'todo ultimo dia de semana do mes',
				'todo ultimo dia de semana',
				'no ultimo dia de semana do mes',
				'no ultimo dia de semana',
				'ultimo dia de semana do mes',
			],
		},
		allWeekdays: [
			'todo dia util',
			'todos os dias uteis',
			'todo dia de semana',
			'todos os dias de semana',
		],
		dateOrder: 'DMY',
	},
}

/**
 * Resolves a Nextcloud language code to a supported keyword dictionary.
 *
 * @param {string} [language] The language code, e.g. `pt_BR`
 * @return {string} The dictionary key (`pt` or `en`)
 */
function resolveLocale(language) {
	if (!language) {
		return 'en'
	}
	const normalized = String(language).toLowerCase().replace(/-/g, '_')
	if (normalized === 'pt' || normalized.startsWith('pt_')) {
		return 'pt'
	}
	return 'en'
}

/**
 * Escapes a string for use in a regular expression.
 *
 * @param {string} str The string to escape
 * @return {string}
 */
function escapeRegExp(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Normalizes a string (lowercase, no diacritics) and keeps a map from
 * normalized character positions back to the original string.
 *
 * @param {string} input The original string
 * @return {{normalized: string, map: number[]}}
 */
function normalizeWithMap(input) {
	let normalized = ''
	const map = []
	for (let i = 0; i < input.length; i++) {
		const chars = input[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
		for (const char of chars) {
			normalized += char
			map.push(i)
		}
	}
	return { normalized, map }
}

/**
 * Finds the first match of a phrase in the normalized string.
 *
 * @param {string} normalized The normalized string
 * @param {string} phrase The normalized phrase
 * @return {{start: number, end: number}|null}
 */
function findPhrase(normalized, phrase) {
	const regex = new RegExp(`${BOUNDARY_BEFORE}${escapeRegExp(phrase)}${BOUNDARY_AFTER}`)
	const match = regex.exec(normalized)
	if (!match) {
		return null
	}
	return {
		start: match.index + match[1].length,
		end: match.index + match[0].length,
	}
}

/**
 * Creates a matcher for weekday recurrence expressions like `every mon, fri`
 * or `toda sex, sab, dom`.
 *
 * @param {object} dict The keyword dictionary
 * @return {Function} Matcher function accepting the normalized string
 */
function buildWeekdayMatcher(dict) {
	const triggers = [...dict.weekdayTriggers].sort((a, b) => b.length - a.length).map(escapeRegExp)
	const aliasToDay = new Map()
	const aliases = []
	for (const [day, dayAliases] of Object.entries(dict.weekdays)) {
		for (const alias of dayAliases) {
			aliasToDay.set(alias, day)
			aliases.push(alias)
		}
	}
	aliases.sort((a, b) => b.length - a.length)
	const aliasAlternation = aliases.map(escapeRegExp).join('|')
	const separatorAlternation = dict.weekdaySeparators
		.map(separator => separator === ',' ? ',' : `\\b${escapeRegExp(separator)}\\b`)
		.join('|')
	const listRegex = new RegExp(`\\s*(?:${separatorAlternation})\\s*`)
	const regex = new RegExp(
		`${BOUNDARY_BEFORE}(?:${triggers.join('|')})\\s+`
		+ `((?:${aliasAlternation})(?:\\s*(?:${separatorAlternation})\\s*(?:${aliasAlternation}))*)`
		+ BOUNDARY_AFTER,
	)

	return (normalized) => {
		const match = regex.exec(normalized)
		if (!match) {
			return null
		}
		const days = []
		for (const token of match[2].split(listRegex)) {
			const day = aliasToDay.get(token.trim())
			if (!day) {
				return null
			}
			if (!days.includes(day)) {
				days.push(day)
			}
		}
		return {
			start: match.index + match[1].length,
			end: match.index + match[0].length,
			days,
		}
	}
}

/**
 * Finds a monthly day expression like `todo dia 1` or `every month on day 1`.
 *
 * @param {string} normalized The normalized string
 * @param {object} dict The keyword dictionary
 * @return {{start: number, end: number, day: number}|null}
 */
function findMonthlyDayMatch(normalized, dict) {
	if (!dict.monthlyDayTriggers || dict.monthlyDayTriggers.length === 0) {
		return null
	}
	const triggers = [...dict.monthlyDayTriggers].sort((a, b) => b.length - a.length).map(escapeRegExp)
	const regex = new RegExp(
		`${BOUNDARY_BEFORE}(?:${triggers.join('|')})\\s+(\\d{1,2})(?:o|º)?(?:\\s+(?:de cada|do)\\s+mes)?${BOUNDARY_AFTER}`,
	)
	const match = regex.exec(normalized)
	if (!match) {
		return null
	}
	const day = parseInt(match[2], 10)
	if (day < 1 || day > 31) {
		return null
	}
	return {
		start: match.index + match[1].length,
		end: match.index + match[0].length,
		day,
	}
}

/**
 * Finds an interval expression like `a cada 3 dias` or `every 3 days`.
 *
 * @param {string} normalized The normalized string
 * @param {object} dict The keyword dictionary
 * @return {{start: number, end: number, count: number, frequency: string}|null}
 */
function findIntervalMatch(normalized, dict) {
	if (!dict.intervalPrefixes || dict.intervalPrefixes.length === 0) {
		return null
	}
	const prefixes = [...dict.intervalPrefixes].sort((a, b) => b.length - a.length).map(escapeRegExp)
	const unitMap = new Map()
	for (const [frequency, units] of Object.entries(dict.intervalUnits || {})) {
		for (const unit of units) {
			unitMap.set(unit, frequency)
		}
	}
	const units = [...unitMap.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp)
	const regex = new RegExp(
		`${BOUNDARY_BEFORE}(?:${prefixes.join('|')})\\s+(\\d{1,2})\\s+(${units.join('|')})${BOUNDARY_AFTER}`,
	)
	const match = regex.exec(normalized)
	if (!match) {
		return null
	}
	const count = parseInt(match[2], 10)
	const frequency = unitMap.get(match[3])
	if (!frequency || count < 1) {
		return null
	}
	return {
		start: match.index + match[1].length,
		end: match.index + match[0].length,
		count,
		frequency,
	}
}

/**
 * Builds a moment for the given year, month and day, but only if it is a real date.
 *
 * @param {number} year The full year
 * @param {number} month The month (1-12)
 * @param {number} day The day of the month
 * @return {moment.Moment|null}
 */
function buildDateMoment(year, month, day) {
	if (month < 1 || month > 12 || day < 1 || day > 31) {
		return null
	}
	const date = moment({ year, month: month - 1, day })
	if (date.year() !== year || date.month() !== month - 1 || date.date() !== day) {
		return null
	}
	return date
}

/**
 * Resolves a date without an explicit year, rolling to the next valid year when the
 * date has already passed.
 *
 * @param {moment.Moment} today Start of the current day
 * @param {number} month The month (1-12)
 * @param {number} day The day of the month
 * @param {{hour: number, minute: number}|null} time Optional time
 * @param {moment.Moment} now The current moment
 * @return {moment.Moment|null}
 */
function resolveDateWithoutYear(today, month, day, time, now) {
	for (let year = today.year(); year <= today.year() + 8; year++) {
		const date = buildDateMoment(year, month, day)
		if (!date) {
			continue
		}
		if (date.isBefore(today)) {
			continue
		}
		if (time && !withTime(date, time).isAfter(now)) {
			continue
		}
		return date
	}
	return null
}

/**
 * Finds a numeric date expression, e.g. `04/12`, `04/12/2027`, `12/04` (en) or `2027-01-04`.
 *
 * @param {string} normalized The normalized summary
 * @param {object} dict The keyword dictionary
 * @param {moment.Moment} now The current moment
 * @return {{start: number, end: number, year: number|null, month: number, day: number}|null}
 */
function findNumericDateMatch(normalized, dict, now) {
	const candidates = []

	// ISO 8601 date, accepted in all languages: YYYY-MM-DD
	const isoRegex = new RegExp(`${BOUNDARY_BEFORE}(\\d{4})-(\\d{1,2})-(\\d{1,2})${BOUNDARY_AFTER}`)
	const isoMatch = isoRegex.exec(normalized)
	if (isoMatch) {
		const year = parseInt(isoMatch[2], 10)
		const month = parseInt(isoMatch[3], 10)
		const day = parseInt(isoMatch[4], 10)
		if (buildDateMoment(year, month, day)) {
			candidates.push({
				start: isoMatch.index + isoMatch[1].length,
				end: isoMatch.index + isoMatch[0].length,
				year,
				month,
				day,
			})
		}
	}

	// Locale date with optional year, using the same separator and order per language
	const localRegex = new RegExp(`${BOUNDARY_BEFORE}(\\d{1,2})([\\/-])(\\d{1,2})(?:\\3(\\d{4}))?${BOUNDARY_AFTER}`)
	const localMatch = localRegex.exec(normalized)
	if (localMatch) {
		const first = parseInt(localMatch[2], 10)
		const second = parseInt(localMatch[4], 10)
		const year = localMatch[5] ? parseInt(localMatch[5], 10) : null
		const dateOrder = dict.dateOrder || 'DMY'
		const day = dateOrder === 'MDY' ? second : first
		const month = dateOrder === 'MDY' ? first : second

		let valid = false
		if (year !== null) {
			valid = buildDateMoment(year, month, day) !== null
		} else {
			for (let candidateYear = now.year(); candidateYear <= now.year() + 8; candidateYear++) {
				if (buildDateMoment(candidateYear, month, day)) {
					valid = true
					break
				}
			}
		}
		if (valid) {
			candidates.push({
				start: localMatch.index + localMatch[1].length,
				end: localMatch.index + localMatch[0].length,
				year,
				month,
				day,
			})
		}
	}

	return pickEarliest(candidates)
}

/**
 * Finds an energy keyword like `!2/3` (duration/complexity).
 * Both values must be between 1 and 5.
 *
 * @param {string} normalized The normalized summary
 * @return {{start: number, end: number, time: number, complexity: number}|null}
 */
function findEnergyMatch(normalized) {
	const regex = new RegExp(`${ENERGY_BOUNDARY_BEFORE}!([1-5])/([1-5])${BOUNDARY_AFTER}`)
	const match = regex.exec(normalized)
	if (!match) {
		return null
	}
	return {
		start: match.index + match[1].length,
		end: match.index + match[0].length,
		time: parseInt(match[2], 10),
		complexity: parseInt(match[3], 10),
	}
}

/**
 * Collects all date/recurrence keyword candidates found in the text.
 *
 * @param {string} normalized The normalized summary
 * @param {object} dict The keyword dictionary
 * @param {moment.Moment} now The current moment
 * @return {object[]} List of candidates with `start`, `end` and `type`
 */
function collectDateCandidates(normalized, dict, now) {
	const candidates = []
	const addPhraseCandidates = (phrases, type, extra = {}) => {
		for (const phrase of phrases) {
			const match = findPhrase(normalized, phrase)
			if (match) {
				candidates.push({ ...match, type, ...extra })
			}
		}
	}

	addPhraseCandidates(dict.today, 'today')
	addPhraseCandidates(dict.tomorrow, 'tomorrow')
	addPhraseCandidates(dict.daily, 'daily')
	addPhraseCandidates(dict.weekly, 'weekly')
	addPhraseCandidates(dict.monthly, 'monthly')
	addPhraseCandidates(dict.yearly, 'yearly')
	for (const namedTime of dict.namedTimes) {
		addPhraseCandidates(namedTime.daily, 'dailyTime', { hour: namedTime.hour, minute: namedTime.minute })
	}

	for (const [positionKey, phrases] of Object.entries(dict.businessDays || {})) {
		addPhraseCandidates(phrases, 'businessDay', { position: positionKey === 'last' ? -1 : 1 })
	}

	addPhraseCandidates(dict.allWeekdays || [], 'weekdays', { days: BUSINESS_DAYS })

	const weekdayMatch = buildWeekdayMatcher(dict)(normalized)
	if (weekdayMatch) {
		candidates.push({ ...weekdayMatch, type: 'weekdays' })
	}

	const monthlyDayMatch = findMonthlyDayMatch(normalized, dict)
	if (monthlyDayMatch) {
		candidates.push({ ...monthlyDayMatch, type: 'monthlyDay' })
	}

	const intervalMatch = findIntervalMatch(normalized, dict)
	if (intervalMatch) {
		candidates.push({ ...intervalMatch, type: 'interval' })
	}

	const numericDateMatch = findNumericDateMatch(normalized, dict, now)
	if (numericDateMatch) {
		candidates.push({ ...numericDateMatch, type: 'explicitDate' })
	}

	return candidates
}

/**
 * Finds the earliest candidate, preferring the longest match on ties.
 *
 * @param {object[]} candidates The candidates
 * @return {object|null}
 */
function pickEarliest(candidates) {
	if (candidates.length === 0) {
		return null
	}
	return candidates.reduce((best, candidate) => {
		if (candidate.start < best.start) {
			return candidate
		}
		if (candidate.start === best.start && (candidate.end - candidate.start) > (best.end - best.start)) {
			return candidate
		}
		return best
	})
}

/**
 * Collects explicit and named time candidates found in the text.
 *
 * @param {string} normalized The normalized summary
 * @param {object} dict The keyword dictionary
 * @return {object[]} List of candidates with `start`, `end`, `hour` and `minute`
 */
function collectTimeCandidates(normalized, dict) {
	const candidates = []

	const addRegexCandidate = (regex, extract) => {
		const match = regex.exec(normalized)
		if (!match) {
			return
		}
		const time = extract(match)
		if (!time) {
			return
		}
		candidates.push({
			start: match.index + match[1].length,
			end: match.index + match[0].length,
			...time,
		})
	}

	const hour24 = '(?:[01]?\\d|2[0-3])'
	// 24h clock with colon, e.g. 15:30
	addRegexCandidate(
		new RegExp(`${BOUNDARY_BEFORE}(${hour24}):([0-5]\\d)${BOUNDARY_AFTER}`),
		(match) => ({
			hour: parseInt(match[2], 10),
			minute: parseInt(match[3], 10),
		}),
	)
	// 24h clock with h suffix, e.g. 15h or 15h30
	addRegexCandidate(
		new RegExp(`${BOUNDARY_BEFORE}(${hour24})h([0-5]\\d)?${BOUNDARY_AFTER}`),
		(match) => ({
			hour: parseInt(match[2], 10),
			minute: match[3] ? parseInt(match[3], 10) : 0,
		}),
	)
	// 12h clock with am/pm (English only)
	if (dict.meridiem) {
		addRegexCandidate(
			new RegExp(`${BOUNDARY_BEFORE}(\\d{1,2})(?::([0-5]\\d))?\\s?(am|pm)${BOUNDARY_AFTER}`),
			(match) => {
				const hour = parseInt(match[2], 10)
				if (hour < 1 || hour > 12) {
					return null
				}
				return {
					hour: hour % 12 + (match[4] === 'pm' ? 12 : 0),
					minute: match[3] ? parseInt(match[3], 10) : 0,
				}
			},
		)
	}

	for (const namedTime of dict.namedTimes) {
		for (const phrase of namedTime.words) {
			const match = findPhrase(normalized, phrase)
			if (match && namedTime.avoidAfter) {
				const before = normalized.slice(0, match.start).trimEnd()
				const previousWord = before.split(/\s+/).pop()
				if (namedTime.avoidAfter.includes(previousWord)) {
					continue
				}
			}
			if (match) {
				candidates.push({
					...match,
					hour: namedTime.hour,
					minute: namedTime.minute,
				})
			}
		}
	}

	return candidates
}

/**
 * Applies a time to a moment.
 *
 * @param {moment.Moment} date The date
 * @param {{hour: number, minute: number}} time The time
 * @return {moment.Moment}
 */
function withTime(date, time) {
	return date.clone().hour(time.hour).minute(time.minute).second(0).millisecond(0)
}

/**
 * Finds the next date (from today on) which falls on one of the given weekdays.
 *
 * @param {moment.Moment} now The current moment
 * @param {string[]} days iCalendar weekday codes
 * @param {{hour: number, minute: number}|null} time Optional time
 * @return {moment.Moment}
 */
function findNextWeekday(now, days, time) {
	const targetDays = days.map(day => DAY_TO_JS_DAY[day])
	const today = now.clone().startOf('day')
	for (let offset = 0; offset < 14; offset++) {
		const candidate = today.clone().add(offset, 'days')
		if (!targetDays.includes(candidate.day())) {
			continue
		}
		if (!time || withTime(candidate, time).isAfter(now)) {
			return candidate
		}
	}
	return today
}

/**
 * Finds the next date (from today on) which falls on a given day of the month.
 *
 * @param {moment.Moment} now The current moment
 * @param {number} dayOfMonth The day of the month (1-31)
 * @param {{hour: number, minute: number}|null} time Optional time
 * @return {moment.Moment}
 */
function findNextMonthlyDay(now, dayOfMonth, time) {
	const today = now.clone().startOf('day')
	for (let offset = 0; offset < 24; offset++) {
		const monthStart = today.clone().startOf('month').add(offset, 'month')
		if (dayOfMonth > monthStart.daysInMonth()) {
			continue
		}
		const candidate = monthStart.clone().date(dayOfMonth)
		if (candidate.isBefore(today)) {
			continue
		}
		if (time && !withTime(candidate, time).isAfter(now)) {
			continue
		}
		return candidate
	}
	return today
}

/**
 * Returns the first or last business day (Monday to Friday) of a month.
 *
 * @param {moment.Moment} monthStart The first day of the month
 * @param {number} position `1` for the first, `-1` for the last business day
 * @return {moment.Moment}
 */
function getBusinessDayOfMonth(monthStart, position) {
	const candidate = position === -1
		? monthStart.clone().endOf('month').startOf('day')
		: monthStart.clone().startOf('day')
	const step = position === -1 ? -1 : 1
	while (candidate.isoWeekday() > 5) {
		candidate.add(step, 'day')
	}
	return candidate
}

/**
 * Finds the next first or last business day of a month (from today on).
 *
 * @param {moment.Moment} now The current moment
 * @param {number} position `1` for the first, `-1` for the last business day
 * @param {{hour: number, minute: number}|null} time Optional time
 * @return {moment.Moment}
 */
function findNextBusinessDay(now, position, time) {
	const today = now.clone().startOf('day')
	for (let offset = 0; offset < 24; offset++) {
		const monthStart = today.clone().startOf('month').add(offset, 'month').startOf('month')
		const candidate = getBusinessDayOfMonth(monthStart, position)
		if (candidate.isBefore(today)) {
			continue
		}
		if (time && !withTime(candidate, time).isAfter(now)) {
			continue
		}
		return candidate
	}
	return today
}

/**
 * Creates a recurrence rule object as expected by the task model.
 *
 * @param {object} props Recurrence rule properties
 * @return {object}
 */
function createRecurrenceRule(props) {
	return {
		frequency: 'NONE',
		interval: 1,
		count: null,
		until: null,
		byDay: [],
		byMonth: [],
		byMonthDay: [],
		bySetPosition: null,
		...props,
	}
}

/**
 * Removes the given normalized spans from the original string.
 *
 * @param {string} input The original string
 * @param {number[]} map The normalized-to-original position map
 * @param {{start: number, end: number}[]} spans The spans in normalized coordinates
 * @return {string}
 */
function removeSpans(input, map, spans) {
	const originalSpans = spans
		.map(span => ({
			start: map[span.start],
			end: span.end < map.length ? map[span.end] : input.length,
		}))
		.sort((a, b) => a.start - b.start)

	let result = ''
	let cursor = 0
	for (const span of originalSpans) {
		if (span.start > cursor) {
			result += input.slice(cursor, span.start)
		}
		cursor = Math.max(cursor, span.end)
	}
	result += input.slice(cursor)
	return result.replace(/\s+/g, ' ').trim()
}

/**
 * Parses date, time, recurrence and energy keywords from a task summary.
 *
 * @param {string} summary The task summary
 * @param {object} [options] Parsing options
 * @param {moment.Moment} [options.now] The reference date, defaults to now
 * @param {string} [options.locale] The language code, e.g. `pt_BR`, defaults to `en`
 * @return {{summary: string, due: string|null, allDay: boolean|null, recurrenceRule: object|null, energyTime: number|null, energyComplexity: number|null, hasKeyword: boolean}}
 */
export function parseTaskKeywords(summary, { now = moment(), locale = 'en' } = {}) {
	const dict = DICTIONARIES[resolveLocale(locale)]
	const { normalized, map } = normalizeWithMap(summary)
	const base = moment(now)
	const today = base.clone().startOf('day')

	const dateCandidate = pickEarliest(collectDateCandidates(normalized, dict, base))
	const embeddedTime = dateCandidate?.hour !== undefined
		? { hour: dateCandidate.hour, minute: dateCandidate.minute }
		: null
	const timeCandidate = embeddedTime
		? null
		: pickEarliest(collectTimeCandidates(normalized, dict))
	const energyCandidate = findEnergyMatch(normalized)

	if (!dateCandidate && !timeCandidate && !energyCandidate) {
		return {
			summary,
			due: null,
			allDay: null,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: false,
		}
	}

	const time = embeddedTime || (timeCandidate ? { hour: timeCandidate.hour, minute: timeCandidate.minute } : null)

	let date = today.clone()
	let recurrenceRule = null
	let due = null
	let allDay = null

	if (dateCandidate || timeCandidate) {
		if (dateCandidate) {
			switch (dateCandidate.type) {
			case 'today':
				date = today.clone()
				break
			case 'tomorrow':
				date = today.clone().add(1, 'day')
				break
			case 'explicitDate':
				if (dateCandidate.year !== null) {
					date = buildDateMoment(dateCandidate.year, dateCandidate.month, dateCandidate.day) || today.clone()
				} else {
					date = resolveDateWithoutYear(today, dateCandidate.month, dateCandidate.day, time, base) || today.clone()
				}
				break
			case 'daily':
			case 'dailyTime':
				if (time && !withTime(today, time).isAfter(base)) {
					date = today.clone().add(1, 'day')
				}
				recurrenceRule = createRecurrenceRule({ frequency: 'DAILY' })
				break
			case 'weekly': {
				const byDay = JS_DAY_TO_DAY[today.day()]
				if (time && !withTime(today, time).isAfter(base)) {
					date = today.clone().add(1, 'week')
				}
				recurrenceRule = createRecurrenceRule({ frequency: 'WEEKLY', byDay: [byDay] })
				break
			}
			case 'monthly':
				if (time && !withTime(today, time).isAfter(base)) {
					date = today.clone().add(1, 'month')
				}
				recurrenceRule = createRecurrenceRule({ frequency: 'MONTHLY', byMonthDay: [date.date()] })
				break
			case 'yearly':
				if (time && !withTime(today, time).isAfter(base)) {
					date = today.clone().add(1, 'year')
				}
				recurrenceRule = createRecurrenceRule({
					frequency: 'YEARLY',
					byMonth: [date.month() + 1],
					byMonthDay: [date.date()],
				})
				break
			case 'monthlyDay':
				date = findNextMonthlyDay(base, dateCandidate.day, time)
				recurrenceRule = createRecurrenceRule({
					frequency: 'MONTHLY',
					byMonthDay: [dateCandidate.day],
				})
				break
			case 'businessDay':
				date = findNextBusinessDay(base, dateCandidate.position, time)
				recurrenceRule = createRecurrenceRule({
					frequency: 'MONTHLY',
					byDay: BUSINESS_DAYS,
					bySetPosition: dateCandidate.position,
				})
				break
			case 'weekdays':
				date = findNextWeekday(base, dateCandidate.days, time)
				recurrenceRule = createRecurrenceRule({ frequency: 'WEEKLY', byDay: dateCandidate.days })
				break
			case 'interval': {
				const ruleProps = {
					frequency: dateCandidate.frequency,
					interval: dateCandidate.count,
				}
				const intervalUnits = { DAILY: 'days', WEEKLY: 'weeks', MONTHLY: 'months', YEARLY: 'years' }
				if (dateCandidate.frequency === 'WEEKLY') {
					ruleProps.byDay = [JS_DAY_TO_DAY[today.day()]]
				} else if (dateCandidate.frequency === 'MONTHLY') {
					ruleProps.byMonthDay = [today.date()]
				} else if (dateCandidate.frequency === 'YEARLY') {
					ruleProps.byMonth = [today.month() + 1]
					ruleProps.byMonthDay = [today.date()]
				}
				if (time && !withTime(today, time).isAfter(base)) {
					date = today.clone().add(dateCandidate.count, intervalUnits[dateCandidate.frequency])
				}
				recurrenceRule = createRecurrenceRule(ruleProps)
				break
			}
			}
		}

		const dueMoment = time ? withTime(date, time) : date.clone().startOf('day')
		due = dueMoment.format('YYYY-MM-DDTHH:mm:ss')
		allDay = !time
	}

	const spans = []
	if (dateCandidate) {
		spans.push({ start: dateCandidate.start, end: dateCandidate.end })
	}
	if (timeCandidate) {
		spans.push({ start: timeCandidate.start, end: timeCandidate.end })
	}
	// Merge spans when only whitespace and an optional connector lie between them
	if (spans.length === 2) {
		const [first, second] = spans.slice().sort((a, b) => a.start - b.start)
		const connectors = dict.timeConnectors.map(escapeRegExp).join('|')
		const separator = new RegExp(`^\\s+(?:(?:${connectors})\\s+)?$`)
		if (first.end <= second.start && separator.test(normalized.slice(first.end, second.start))) {
			spans.splice(0, spans.length, { start: first.start, end: second.end })
		}
	}
	if (energyCandidate) {
		spans.push({ start: energyCandidate.start, end: energyCandidate.end })
	}

	const cleanedSummary = removeSpans(summary, map, spans)
	if (cleanedSummary === '') {
		return {
			summary,
			due: null,
			allDay: null,
			recurrenceRule: null,
			energyTime: null,
			energyComplexity: null,
			hasKeyword: false,
		}
	}

	return {
		summary: cleanedSummary,
		due,
		allDay,
		recurrenceRule,
		energyTime: energyCandidate ? energyCandidate.time : null,
		energyComplexity: energyCandidate ? energyCandidate.complexity : null,
		hasKeyword: true,
	}
}

export { resolveLocale }
