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

import EnergyDashboard from '../../../../../src/views/AppContent/EnergyDashboard.vue'
import EnergyBarChart from '../../../../../src/components/EnergyDashboard/EnergyBarChart.vue'
import EnergyDiagnostics from '../../../../../src/components/EnergyDashboard/EnergyDiagnostics.vue'
import EnergyDistribution from '../../../../../src/components/EnergyDashboard/EnergyDistribution.vue'
import EnergyGuideCard from '../../../../../src/components/EnergyDashboard/EnergyGuideCard.vue'
import EnergyLimitCard from '../../../../../src/components/EnergyDashboard/EnergyLimitCard.vue'
import EnergyMetricCard from '../../../../../src/components/EnergyDashboard/EnergyMetricCard.vue'
import EnergyTaskList from '../../../../../src/components/EnergyDashboard/EnergyTaskList.vue'
import EnergyWidgetCard from '../../../../../src/components/EnergyDashboard/EnergyWidgetCard.vue'
import { formatEnergy } from '../../../../../src/utils/energy.js'

import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import { shallowMount } from '@vue/test-utils'
import moment from '@nextcloud/moment'
import { createStore } from 'vuex'
import { describe, expect, it, vi } from 'vitest'

const createDay = (offset, energy = 0, tasks = [], overdue = false) => ({
	date: moment().startOf('day').add(offset, 'days'),
	tasks,
	energy,
	overdue,
})

const createTask = (overrides = {}) => ({
	uid: overrides.uid || 'task',
	key: overrides.key || overrides.uid || 'task',
	summary: overrides.summary || 'Task',
	uri: overrides.uri || `${overrides.uid || 'task'}.ics`,
	related: null,
	completed: overrides.completed || false,
	completedDateMoment: overrides.completedDateMoment || moment.invalid(),
	closed: overrides.closed || false,
	energy: overrides.energy || 0,
	energyTime: overrides.energyTime || 0,
	energyComplexity: overrides.energyComplexity || 0,
	tags: overrides.tags || [],
	subTasks: overrides.subTasks || {},
	allDay: overrides.allDay || false,
	calendar: overrides.calendar || { id: 'work', displayName: 'Work', color: '#111111' },
	startMoment: overrides.startMoment || moment.invalid(),
	dueMoment: overrides.dueMoment || moment.invalid(),
})

const createTestStore = (overrides = {}) => {
	const setSetting = vi.fn()
	const setStart = vi.fn()
	const setDue = vi.fn()
	const state = {
		energyEnabled: true,
		energyToday: 0,
		energyTodayTasks: [],
		energyPlannedToday: 0,
		energyPlannedTodayTasks: [],
		energyPlannedByDay: Array.from({ length: 7 }, (_, index) => createDay(index)),
		energyRemainingToday: 15,
		energyFittingTasks: [],
		energyHistory: [],
		energyHistoryStatus: 'ready',
		dailyEnergy: 15,
		completedMonths: 3,
		getAllTasks: [],
		...overrides,
	}
	const store = createStore({
		state,
		getters: {
			energyEnabled: state => state.energyEnabled,
			energyToday: state => state.energyToday,
			energyTodayTasks: state => state.energyTodayTasks,
			energyPlannedToday: state => state.energyPlannedToday,
			energyPlannedTodayTasks: state => state.energyPlannedTodayTasks,
			energyPlannedByDay: state => state.energyPlannedByDay,
			energyRemainingToday: state => state.energyRemainingToday,
			energyFittingTasks: state => state.energyFittingTasks,
			energyHistory: state => state.energyHistory,
			energyHistoryStatus: state => state.energyHistoryStatus,
			dailyEnergy: state => state.dailyEnergy,
			completedMonths: state => state.completedMonths,
			getAllTasks: state => state.getAllTasks,
		},
		actions: {
			setDue,
			setSetting,
			setStart,
		},
	})
	return { store, setSetting, setStart, setDue }
}

const mountPage = ({ store, route = { query: {} } }) => {
	const router = { push: vi.fn() }
	const wrapper = shallowMount(EnergyDashboard, {
		global: {
			plugins: [store],
			renderStubDefaultSlot: true,
			mocks: {
				$route: route,
				$router: router,
			},
		},
	})
	return { wrapper, router }
}

describe('views/AppContent/EnergyDashboard.vue - states', () => {
	it('renders the dashboard shell in the light theme by default', () => {
		const { store } = createTestStore()
		const { wrapper } = mountPage({ store })
		expect(wrapper.classes()).toContain('energy-dashboard')
		expect(wrapper.classes()).not.toContain('energy-dashboard--dark')
		expect(wrapper.find('.energy-dashboard__inner').exists()).toBe(true)
		expect(wrapper.find('.energy-dashboard__heading-icon').exists()).toBe(true)
	})

	it('explains how to enable the dashboard when energy is disabled', () => {
		const { store } = createTestStore({ energyEnabled: false })
		const { wrapper } = mountPage({ store })
		expect(wrapper.findComponent({ name: 'NcEmptyContent' }).exists()).toBe(true)
		expect(wrapper.text()).not.toContain('Weekly summary')
		expect(wrapper.findComponent(EnergyBarChart).exists()).toBe(false)
	})

	it('shows the loading state while the history is fetched', () => {
		const { store } = createTestStore({ energyHistoryStatus: 'loading' })
		const { wrapper } = mountPage({ store })
		expect(wrapper.text()).toContain('Loading energy history')
		expect(wrapper.findAllComponents(EnergyBarChart)).toHaveLength(0)
	})

	it('shows the error state with a retry button when the history fails', () => {
		const { store } = createTestStore({ energyHistoryStatus: 'error' })
		const { wrapper } = mountPage({ store })
		expect(wrapper.text()).toContain('Could not load energy history')
		expect(wrapper.text()).toContain('Retry')
		expect(wrapper.findAllComponents(EnergyBarChart)).toHaveLength(0)
	})

	it('shows the idle state without presenting zero history', () => {
		const { store } = createTestStore({ energyHistoryStatus: 'idle' })
		const { wrapper } = mountPage({ store })
		expect(wrapper.text()).toContain('Energy history is not loaded yet')
		expect(wrapper.text()).toContain('Retry')
	})
})

describe('views/AppContent/EnergyDashboard.vue - weekly summary', () => {
	const history = [
		{ date: '2018-12-30', consumed: 12, completedCount: 2 },
		{ date: '2018-12-31', consumed: 20, completedCount: 3 },
		{ date: '2019-01-01', consumed: 15, completedCount: 2 },
	]

	it('renders the weekly bars, totals, elapsed average and healthy message', () => {
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		const chart = wrapper.findComponent(EnergyBarChart)
		expect(chart.exists()).toBe(true)
		expect(chart.props('items')).toHaveLength(7)
		expect(chart.props('limit')).toBe(15)
		expect(chart.props('items')[1]).toMatchObject({ label: 'Monday', value: 20, tone: 'over' })
		expect(wrapper.text()).toContain('Weekly total: 47/60 points')
		expect(wrapper.text()).toContain(`Daily average: ${formatEnergy(47 / 3)} points`)
		expect(wrapper.text()).toContain('Based on 3 days so far')
		expect(wrapper.text()).toContain('2 of 3 days')
	})

	it('renders the summary values in bold inside their label lines', () => {
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		expect(wrapper.find('.energy-dashboard__weekly-total strong').text()).toBe('47/60 points')
		expect(wrapper.find('.energy-dashboard__weekly-average strong').text()).toBe(`${formatEnergy(47 / 3)} points`)
		expect(wrapper.find('.energy-dashboard__weekly-average .energy-dashboard__summary-label').text()).toContain('Daily average')
		expect(wrapper.find('.energy-dashboard__chart-caption strong').text()).toBe('60 points')
	})

	it('compares the current week with the same days of the previous week in bold', () => {
		const withPrevious = [
			...history,
			{ date: '2018-12-25', consumed: 10, completedCount: 1 },
		]
		const { store } = createTestStore({ energyHistory: withPrevious })
		const { wrapper } = mountPage({ store })
		const trend = wrapper.find('.energy-dashboard__weekly-trend')
		expect(trend.exists()).toBe(true)
		expect(trend.text()).toContain('Compared to the same days of the previous week')
		expect(trend.find('strong').text()).toBe('+37 points')
	})

	it('shows the empty state when the selected week has no history', () => {
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store, route: { query: { week: '2018-12-16' } } })
		expect(wrapper.text()).toContain('No energy history recorded for this week')
	})

	it('marks the bars outside the loaded history period as unavailable', () => {
		const { store } = createTestStore({
			energyHistory: history,
			completedMonths: 1,
		})
		// With a 1 month period the oldest loaded date is 2018-12-01, so the
		// week starting 2018-11-25 is only partially covered.
		const { wrapper } = mountPage({ store, route: { query: { week: '2018-11-25' } } })
		expect(wrapper.vm.weekSummary.partial).toBe(true)
		expect(wrapper.text()).toContain('partially outside the loaded history period')
	})

	it('reports weeks outside the loaded period as unavailable', () => {
		const { store } = createTestStore({
			energyHistory: history,
			completedMonths: 1,
		})
		const { wrapper } = mountPage({ store, route: { query: { week: '2018-11-18' } } })
		expect(wrapper.text()).toContain('This week is outside the loaded history period')
	})
})

describe('views/AppContent/EnergyDashboard.vue - forecast and diagnostics', () => {
	it('forecasts the planned load and flags over-limit and overdue days', () => {
		const taskA = createTask({ uid: 'a', summary: 'Overdue task' })
		const taskB = createTask({ uid: 'b', summary: 'Tomorrow task' })
		const days = Array.from({ length: 7 }, (_, index) => createDay(index))
		days[0] = createDay(0, 10, [taskA], true)
		days[1] = createDay(1, 20, [taskB])
		const { store } = createTestStore({ energyPlannedByDay: days })
		const { wrapper } = mountPage({ store })

		const forecast = wrapper.findAllComponents(EnergyBarChart)
		expect(forecast).toHaveLength(1)
		expect(forecast[0].props('items')).toHaveLength(7)
		expect(forecast[0].props('items')[1].tone).toBe('over')
		expect(wrapper.text()).toContain('Overdue')
		expect(wrapper.vm.forecastDays[0].items[0].summary).toBe('Overdue task')

		const diagnostics = wrapper.findComponent(EnergyDiagnostics)
		const keys = diagnostics.props('items').map(item => item.key)
		expect(keys).toContain('overdue')
		expect(keys).toContain('future-2019-01-02')
	})

	it('flags today when consumed and planned energy exceed the limit', () => {
		const { store } = createTestStore({ energyToday: 10, energyPlannedToday: 8 })
		const { wrapper } = mountPage({ store })
		expect(wrapper.vm.committedTotal).toBe(18)
		const diagnostics = wrapper.findComponent(EnergyDiagnostics)
		expect(diagnostics.props('items').map(item => item.key)).toContain('today-over')
		expect(diagnostics.props('items')[0].message).toContain('18/15')
	})

	it('shows a disclosure arrow and indented task list only for days with tasks', () => {
		const taskA = createTask({ uid: 'a', summary: 'Day task' })
		const days = Array.from({ length: 7 }, (_, index) => createDay(index))
		days[0] = createDay(0, 4, [taskA])
		const { store } = createTestStore({ energyPlannedByDay: days })
		const { wrapper } = mountPage({ store })

		expect(wrapper.findAll('.energy-dashboard__forecast-day details')).toHaveLength(1)
		expect(wrapper.findAll('.energy-dashboard__forecast-summary--static')).toHaveLength(6)
		expect(wrapper.findAllComponents(ChevronDown)).toHaveLength(1)
		const forecastList = wrapper.findAllComponents(EnergyTaskList)
			.find(list => list.props('items').some(item => item.summary === 'Day task'))
		expect(forecastList).toBeDefined()
		expect(forecastList.classes()).toContain('energy-dashboard__forecast-tasks')
	})

	it('includes the weekly high load alert when the history triggers it', () => {
		const history = [
			{ date: '2018-12-30', consumed: 14, completedCount: 2 },
			{ date: '2018-12-31', consumed: 14, completedCount: 2 },
			{ date: '2019-01-01', consumed: 14, completedCount: 2 },
		]
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		const diagnostics = wrapper.findComponent(EnergyDiagnostics)
		expect(diagnostics.props('items').map(item => item.key)).toContain('weekly-load')
	})
})

describe('views/AppContent/EnergyDashboard.vue - distributions and patterns', () => {
	const work = { id: 'work', displayName: 'Work', color: '#111111' }
	const home = { id: 'home', displayName: 'Home', color: '#222222' }
	const tasks = [
		createTask({
			uid: 'workTask',
			completed: true,
			completedDateMoment: moment('2019-01-01T10:00:00'),
			energy: 4,
			energyTime: 4,
			energyComplexity: 2,
			tags: ['work', 'home'],
			calendar: work,
		}),
		createTask({
			uid: 'homeTask',
			completed: true,
			completedDateMoment: moment('2019-01-01T11:00:00'),
			energy: 2,
			energyTime: 2,
			energyComplexity: 2,
			tags: [],
			calendar: home,
		}),
	]

	it('builds the list donut and the tag bars for the selected week', () => {
		const { store } = createTestStore({ getAllTasks: tasks })
		const { wrapper } = mountPage({ store })
		const distributions = wrapper.findAllComponents(EnergyDistribution)
		expect(distributions).toHaveLength(2)
		expect(distributions[0].props('type')).toBe('donut')
		const listItems = distributions[0].props('items')
		expect(listItems.map(item => [item.label, item.value])).toEqual([
			['Work', 4],
			['Home', 2],
		])
		expect(distributions[1].props('type')).toBe('bars')
		const tagItems = distributions[1].props('items')
		expect(tagItems.map(item => [item.label, item.value])).toEqual([
			['work', 2],
			['home', 2],
			['Uncategorized', 2],
		])
		expect(distributions[0].props('centerValue')).toBe(formatEnergy(6))
		expect(distributions[0].props('centerLabel')).toBe('Total this week')
	})

	it('shows the effort patterns and the top tasks', () => {
		const { store } = createTestStore({
			getAllTasks: tasks,
			energyHistory: [{ date: '2019-01-01', consumed: 6, completedCount: 2 }],
		})
		const { wrapper } = mountPage({ store })
		expect(wrapper.vm.averageDurationLabel).toBe(`${formatEnergy(20 / 6)}/5`)
		expect(wrapper.vm.averageComplexityLabel).toBe('2/5')
		expect(wrapper.vm.topTaskItems.map(item => item.summary)).toEqual(['Task', 'Task'])
		expect(wrapper.vm.busiestDayLabel).toContain('Tuesday')
	})

	it('lists open tasks without an energy rating', () => {
		const unrated = createTask({ uid: 'unrated', summary: 'Unrated task' })
		const { store } = createTestStore({ getAllTasks: [unrated] })
		const { wrapper } = mountPage({ store })
		expect(wrapper.vm.unratedOpenItems).toHaveLength(1)
		expect(wrapper.vm.unratedOpenItems[0].summary).toBe('Unrated task')
		expect(wrapper.vm.unratedOpenItems[0].meta).toBe('No rating')
		const diagnostics = wrapper.findComponent(EnergyDiagnostics)
		expect(diagnostics.props('emptyText')).toBe('')
		expect(wrapper.text()).toContain('Open tasks without an energy rating')
		expect(wrapper.text()).not.toContain('No alerts right now')
	})

	it('shows the empty alert message only when there are no unrated tasks', () => {
		const { store } = createTestStore()
		const { wrapper } = mountPage({ store })
		const diagnostics = wrapper.findComponent(EnergyDiagnostics)
		expect(diagnostics.props('items')).toEqual([])
		expect(diagnostics.props('emptyText')).toBe('No alerts right now')
	})
})

describe('views/AppContent/EnergyDashboard.vue - layout and KPI cards', () => {
	const history = [
		{ date: '2018-12-30', consumed: 12, completedCount: 2 },
		{ date: '2018-12-31', consumed: 20, completedCount: 3 },
		{ date: '2019-01-01', consumed: 15, completedCount: 2 },
	]

	it('groups the widgets in rows with multiple blocks per line', () => {
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		expect(wrapper.find('.energy-dashboard__row--kpis').exists()).toBe(true)
		expect(wrapper.find('.energy-dashboard__row--split').exists()).toBe(true)
		expect(wrapper.find('.energy-dashboard__row--halves').exists()).toBe(true)
		expect(wrapper.findAll('.energy-dashboard__row--thirds')).toHaveLength(2)
		expect(wrapper.findComponent(EnergyGuideCard).exists()).toBe(true)
		const titles = wrapper.findAllComponents(EnergyWidgetCard).map(widget => widget.props('title'))
		expect(titles).toEqual(expect.arrayContaining([
			'Weekly summary',
			'Last 4 weeks',
			'Planned load for the next 7 days',
			'Upcoming days',
			'Energy by list',
			'Energy by tag',
			'Completed today',
			'Scheduled for today',
			'Effort patterns',
			'Points of attention',
			'Daily energy',
		]))
	})

	it('feeds the KPI cards with icons, sparkline and progress bars', () => {
		const { store } = createTestStore({
			energyHistory: history,
			energyToday: 6,
			energyPlannedToday: 12,
			energyRemainingToday: 0,
		})
		const { wrapper } = mountPage({ store })
		const cards = wrapper.findAllComponents(EnergyMetricCard)
		const consumed = cards.find(card => card.props('label') === 'Consumed today')
		expect(consumed.props('value')).toBe('6/15')
		expect(consumed.props('icon')).toBeDefined()
		expect(consumed.props('sparkline')).toEqual([12, 20, 15, 0, 0, 0, 0])
		expect(consumed.props('tone')).toBe('default')

		const planned = cards.find(card => card.props('label') === 'Planned for today')
		expect(planned.props('progress')).toBe(80)
		expect(planned.props('progressError')).toBe(false)

		const remaining = cards.find(card => card.props('label') === 'Remaining today')
		expect(remaining.props('progress')).toBe(0)

		const committed = cards.find(card => card.props('label') === 'Committed today')
		expect(committed.props('progress')).toBe(100)
		expect(committed.props('progressError')).toBe(true)
		expect(committed.props('tone')).toBe('error')
	})

	it('renders three compact effort cards and highlights chart periods', () => {
		const { store } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		expect(wrapper.findAllComponents(EnergyMetricCard).filter(card => card.props('compact'))).toHaveLength(3)
		expect(wrapper.vm.weeklySelectedKey).toBe('2019-01-01')
		expect(wrapper.vm.trendSelectedKey).toBe('2018-12-30')
		expect(wrapper.vm.todayKey).toBe('2019-01-01')
		expect(wrapper.findAllComponents(EnergyBarChart)[0].props('selectedKey')).toBe('2019-01-01')
		expect(wrapper.vm.weeklyTargetProgress).toBe(78)
	})
})

describe('views/AppContent/EnergyDashboard.vue - reschedule tasks', () => {
	it('reschedules a task with only a due date, preserving its time', async () => {
		const task = createTask({ uid: 'dueTask', summary: 'Reschedule me', dueMoment: moment('2019-01-02T09:30:00') })
		const { store, setDue, setStart } = createTestStore()
		const { wrapper } = mountPage({ store })
		const item = wrapper.vm.buildTaskItem(task, 2)
		wrapper.vm.openReschedule(item)
		expect(wrapper.vm.rescheduleItem).toMatchObject({ key: item.key, summary: item.summary })

		wrapper.vm.rescheduleDate = new Date(2019, 0, 5)
		await wrapper.vm.saveReschedule()

		expect(setDue).toHaveBeenCalledTimes(1)
		expect(setStart).not.toHaveBeenCalled()
		const payload = setDue.mock.calls[0][1]
		expect(payload.task.uid).toBe('dueTask')
		expect(payload.due.format('YYYY-MM-DD')).toBe('2019-01-05')
		expect(payload.due.format('HH:mm')).toBe('09:30')
		expect(payload.allDay).toBe(false)
		expect(wrapper.vm.rescheduleItem).toBe(null)
	})

	it('reschedules the start date when the task has a start, keeping its time and all-day flag', async () => {
		const task = createTask({
			uid: 'startTask',
			summary: 'Start task',
			startMoment: moment('2019-01-02T08:00:00'),
			dueMoment: moment('2019-01-03T10:00:00'),
			allDay: true,
		})
		const { store, setDue, setStart } = createTestStore()
		const { wrapper } = mountPage({ store })
		wrapper.vm.openReschedule(wrapper.vm.buildTaskItem(task, 2))
		wrapper.vm.rescheduleDate = new Date(2019, 0, 7)
		await wrapper.vm.saveReschedule()

		expect(setStart).toHaveBeenCalledTimes(1)
		expect(setDue).not.toHaveBeenCalled()
		const payload = setStart.mock.calls[0][1]
		expect(payload.start.format('YYYY-MM-DD')).toBe('2019-01-07')
		expect(payload.start.format('HH:mm')).toBe('08:00')
		expect(payload.allDay).toBe(true)
	})

	it('ignores tasks without dates and closes the dialog', () => {
		const task = createTask({ uid: 'undated', summary: 'Undated' })
		const { store } = createTestStore()
		const { wrapper } = mountPage({ store })
		wrapper.vm.openReschedule(wrapper.vm.buildTaskItem(task, 2))
		expect(wrapper.vm.rescheduleItem).toBe(null)

		wrapper.vm.rescheduleItem = { summary: 'Temporary', task }
		wrapper.vm.closeReschedule()
		expect(wrapper.vm.rescheduleItem).toBe(null)
	})
})

describe('views/AppContent/EnergyDashboard.vue - week navigation', () => {
	it('navigates to the previous and next weeks through the route query', () => {
		const { store } = createTestStore()
		const { wrapper, router } = mountPage({ store, route: { query: { week: '2018-12-24' } } })
		expect(wrapper.vm.selectedWeekStart.format('YYYY-MM-DD')).toBe('2018-12-23')
		expect(wrapper.vm.weekRangeLabel).toBe(`${moment('2018-12-23').format('D MMM')} – ${moment('2018-12-29').format('D MMM YYYY')}`)
		expect(wrapper.vm.canGoNext).toBe(true)
		wrapper.vm.goToNextWeek()
		expect(router.push).toHaveBeenCalledWith({
			name: 'energy',
			query: { week: '2018-12-30' },
		})
		wrapper.vm.goToPreviousWeek()
		expect(router.push).toHaveBeenLastCalledWith({
			name: 'energy',
			query: { week: '2018-12-16' },
		})
	})

	it('does not navigate before the oldest loaded week or after the current week', () => {
		const { store } = createTestStore({ completedMonths: 3 })
		const oldest = mountPage({ store, route: { query: { week: '2018-09-30' } } })
		expect(oldest.wrapper.vm.canGoPrevious).toBe(false)
		expect(oldest.wrapper.vm.canGoNext).toBe(true)

		const current = mountPage({ store })
		expect(current.wrapper.vm.canGoNext).toBe(false)
		expect(current.wrapper.vm.selectedWeekStart.format('YYYY-MM-DD')).toBe('2018-12-30')
	})

	it('ignores an invalid week query and falls back to the current week', () => {
		const { store } = createTestStore()
		const { wrapper } = mountPage({ store, route: { query: { week: 'not-a-date' } } })
		expect(wrapper.vm.selectedWeekStart.format('YYYY-MM-DD')).toBe('2018-12-30')
	})
})

describe('views/AppContent/EnergyDashboard.vue - daily limit', () => {
	it('passes the suggestion to the limit card and applies it only on request', () => {
		const history = []
		for (let index = 0; index < 10; index++) {
			history.push({
				date: moment('2018-12-20', 'YYYY-MM-DD').add(index, 'days').format('YYYY-MM-DD'),
				consumed: index + 1,
				completedCount: 1,
			})
		}
		const { store, setSetting } = createTestStore({ energyHistory: history })
		const { wrapper } = mountPage({ store })
		const card = wrapper.findComponent(EnergyLimitCard)
		expect(card.props('suggestion').suggestion).toBe(8)
		wrapper.vm.applyLimitSuggestion(8)
		expect(setSetting).toHaveBeenCalledWith(expect.anything(), { type: 'dailyEnergy', value: 8 })
		wrapper.vm.saveDailyEnergy(20)
		expect(setSetting).toHaveBeenCalledWith(expect.anything(), { type: 'dailyEnergy', value: 20 })
	})
})
