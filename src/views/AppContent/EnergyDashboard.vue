<!--
Nextcloud - Tasks

This library is free software; you can redistribute it and/or
modify it under the terms of the GNU AFFERO GENERAL PUBLIC LICENSE
License as published by the Free Software Foundation; either
version 3 of the License, or any later version.

This library is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU AFFERO GENERAL PUBLIC LICENSE for more details.

You should have received a copy of the GNU Affero General Public
License along with this library. If not, see <http://www.gnu.org/licenses/>.

-->

<template>
	<div class="energy-dashboard reactive">
		<header class="energy-dashboard__header">
			<div class="energy-dashboard__heading">
				<LightningBolt :size="24" />
				<h1>{{ t('tasks', 'Energy dashboard') }}</h1>
			</div>
			<div v-if="energyEnabled" class="energy-dashboard__week-nav">
				<NcButton variant="tertiary"
					:disabled="!canGoPrevious"
					:aria-label="t('tasks', 'Previous week')"
					@click="goToPreviousWeek">
					<template #icon>
						<ChevronLeft :size="20" />
					</template>
				</NcButton>
				<span class="energy-dashboard__week-label">{{ weekRangeLabel }}</span>
				<NcButton variant="tertiary"
					:disabled="!canGoNext"
					:aria-label="t('tasks', 'Next week')"
					@click="goToNextWeek">
					<template #icon>
						<ChevronRight :size="20" />
					</template>
				</NcButton>
			</div>
		</header>

		<NcEmptyContent v-if="!energyEnabled"
			:name="t('tasks', 'Energy management is disabled')"
			:description="t('tasks', 'Enable energy management in the Tasks settings to see the dashboard.')">
			<template #icon>
				<LightningBolt :size="48" />
			</template>
			<template #action>
				<RouterLink :to="{ name: 'settings' }" class="energy-dashboard__settings-link">
					{{ t('tasks', 'Open settings') }}
				</RouterLink>
			</template>
		</NcEmptyContent>

		<template v-else>
			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Today') }}</h2>
				<div class="energy-dashboard__cards">
					<EnergyMetricCard :label="t('tasks', 'Consumed today')"
						:value="todayConsumedLabel"
						:hint="healthyRangeText"
						:tone="todayTone" />
					<EnergyMetricCard :label="t('tasks', 'Planned for today')"
						:value="todayPlannedLabel"
						:hint="dailyLimitLabel" />
					<EnergyMetricCard :label="t('tasks', 'Remaining today')"
						:value="remainingLabel" />
					<EnergyMetricCard :label="t('tasks', 'Committed today')"
						:value="committedLabel"
						:hint="dailyLimitLabel"
						:tone="committedTone" />
				</div>
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Weekly summary') }}</h2>
				<div v-if="!historyReady" class="energy-dashboard__status">
					<p>{{ historyStatusMessage }}</p>
					<NcButton v-if="energyHistoryStatus === 'error' || energyHistoryStatus === 'idle'"
						variant="secondary"
						@click="reloadHistory">
						{{ t('tasks', 'Retry') }}
					</NcButton>
				</div>
				<template v-else>
					<div v-if="weekSummary.trackedDays > 0" class="energy-dashboard__weekly">
						<EnergyBarChart :items="weeklyChartItems"
							:limit="dailyEnergy"
							:limit-label="dailyLimitLabel"
							:aria-label="t('tasks', 'Daily energy consumed in the selected week')" />
						<p class="energy-dashboard__weekly-total">
							{{ weeklyTotalLabel }}
						</p>
						<p class="energy-dashboard__weekly-average">
							{{ weeklyAverageLabel }}
							<span v-if="weeklyAverageHint" class="energy-dashboard__hint">{{ weeklyAverageHint }}</span>
						</p>
						<p v-if="weeklyTrendLabel" class="energy-dashboard__weekly-trend">
							{{ weeklyTrendLabel }}
						</p>
						<p class="energy-dashboard__weekly-message">
							{{ weeklyMessage }}
						</p>
					</div>
					<p v-else class="energy-dashboard__empty">
						{{ noHistoryWeekMessage }}
					</p>
					<p v-if="weekSummary.partial" class="energy-dashboard__hint">
						{{ t('tasks', 'This week is partially outside the loaded history period') }}
					</p>
					<div v-if="hasTrendWeeks" class="energy-dashboard__trend">
						<h3>{{ t('tasks', 'Last 4 weeks') }}</h3>
						<EnergyBarChart :items="trendChartItems"
							:limit="weeklyTarget"
							:limit-label="weeklyTargetLabel"
							:aria-label="t('tasks', 'Weekly totals of the last 4 weeks')" />
					</div>
				</template>
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Planned load for the next 7 days') }}</h2>
				<p class="energy-dashboard__hint">
					{{ t('tasks', 'Based on the open tasks scheduled for each day. Days without tasks show zero.') }}
				</p>
				<EnergyBarChart v-if="hasUpcomingEnergy"
					:items="forecastChartItems"
					:limit="dailyEnergy"
					:limit-label="dailyLimitLabel"
					:aria-label="t('tasks', 'Planned energy for the next 7 days')" />
				<p v-else class="energy-dashboard__empty">
					{{ t('tasks', 'No tasks planned for the next 7 days') }}
				</p>
				<ul v-if="hasUpcomingEnergy" class="energy-dashboard__forecast-days">
					<li v-for="day in forecastDays"
						:key="day.key"
						class="energy-dashboard__forecast-day"
						:class="{ 'energy-dashboard__forecast-day--over': day.over }">
						<details>
							<summary class="energy-dashboard__forecast-summary">
								<span class="energy-dashboard__day-name">{{ day.label }}</span>
								<span v-if="day.overdue" class="energy-dashboard__day-overdue">
									{{ t('tasks', 'Overdue') }}
								</span>
								<span class="energy-dashboard__day-tasks">{{ day.countLabel }}</span>
								<strong class="energy-dashboard__day-energy">{{ day.energyLabel }}</strong>
							</summary>
							<EnergyTaskList :items="day.items"
								:empty-text="t('tasks', 'No tasks scheduled for this day')" />
						</details>
					</li>
				</ul>
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Completed today') }}</h2>
				<EnergyTaskList :items="completedTodayItems"
					:empty-text="t('tasks', 'No tasks completed today')" />
				<h3>{{ t('tasks', 'Scheduled for today') }}</h3>
				<EnergyTaskList :items="scheduledTodayItems"
					:empty-text="t('tasks', 'No tasks scheduled for today')" />
				<h3>{{ fittingTasksTitle }}</h3>
				<EnergyTaskList :items="fittingTaskItems"
					:empty-text="t('tasks', 'No open tasks fit in the remaining energy today')" />
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Where the energy went') }}</h2>
				<div v-if="!historyReady" class="energy-dashboard__status">
					<p>{{ historyStatusMessage }}</p>
				</div>
				<template v-else>
					<div class="energy-dashboard__distribution-grid">
						<div class="energy-dashboard__distribution">
							<h3>{{ t('tasks', 'Energy by list') }}</h3>
							<EnergyDistribution v-if="listDistributionItems.length"
								type="donut"
								:items="listDistributionItems"
								:aria-label="t('tasks', 'Energy consumed by list in the selected week')" />
							<p v-else class="energy-dashboard__empty">
								{{ t('tasks', 'No completed energy recorded in this week') }}
							</p>
						</div>
						<div class="energy-dashboard__distribution">
							<h3>{{ t('tasks', 'Energy by tag') }}</h3>
							<EnergyDistribution v-if="tagDistributionItems.length"
								type="bars"
								:items="tagDistributionItems"
								:aria-label="t('tasks', 'Energy consumed by tag in the selected week')" />
							<p v-else class="energy-dashboard__empty">
								{{ t('tasks', 'No completed energy recorded in this week') }}
							</p>
						</div>
					</div>
				</template>
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Effort patterns') }}</h2>
				<div class="energy-dashboard__cards">
					<EnergyMetricCard :label="t('tasks', 'Average duration')"
						:value="averageDurationLabel" />
					<EnergyMetricCard :label="t('tasks', 'Average complexity')"
						:value="averageComplexityLabel" />
					<EnergyMetricCard :label="t('tasks', 'Busiest day')"
						:value="busiestDayLabel" />
				</div>
				<h3>{{ t('tasks', 'Tasks that used the most energy') }}</h3>
				<EnergyTaskList :items="topTaskItems"
					:empty-text="t('tasks', 'No completed energy recorded in this week')" />
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Alerts and diagnostics') }}</h2>
				<EnergyDiagnostics :items="diagnosticItems"
					:empty-text="t('tasks', 'Nothing needs attention right now')" />
				<template v-if="unratedOpenItems.length">
					<h3>{{ t('tasks', 'Open tasks without an energy rating') }}</h3>
					<EnergyTaskList :items="unratedOpenItems"
						:empty-text="t('tasks', 'No tasks scheduled for this day')" />
				</template>
			</section>

			<section class="energy-dashboard__section">
				<h2>{{ t('tasks', 'Daily energy') }}</h2>
				<EnergyLimitCard :daily-energy="dailyEnergy"
					:suggestion="historyReady ? limitSuggestion : null"
					@save="saveDailyEnergy"
					@apply-suggestion="applyLimitSuggestion" />
			</section>
		</template>
	</div>
</template>

<script>
import EnergyBarChart from '../../components/EnergyDashboard/EnergyBarChart.vue'
import EnergyDiagnostics from '../../components/EnergyDashboard/EnergyDiagnostics.vue'
import EnergyDistribution from '../../components/EnergyDashboard/EnergyDistribution.vue'
import EnergyLimitCard from '../../components/EnergyDashboard/EnergyLimitCard.vue'
import EnergyMetricCard from '../../components/EnergyDashboard/EnergyMetricCard.vue'
import EnergyTaskList from '../../components/EnergyDashboard/EnergyTaskList.vue'

import { dayOfTask } from '../../store/storeHelper.js'
import {
	buildEffortPatterns,
	buildListDistribution,
	buildTagDistribution,
	findUnratedOpenRoots,
	getBusiestDay,
	getWeekContributions,
} from '../../utils/energyDashboard.js'
import { formatEnergy, getHealthyBand, getWeeklyTarget, isInHealthyBand } from '../../utils/energy.js'
import {
	getEnergyHistoryOldestDate,
	getRecentEnergyTotal,
	getWeekStart,
	shouldShowWeeklyAlert,
	suggestDailyEnergyLimit,
	summarizeWeek,
	summarizeWeeks,
} from '../../utils/energyHistory.js'
import { getEffectiveEnergyForDay, getOpenEffectiveEnergy } from '../../utils/energyTree.js'

import { translate as t, translatePlural as n } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcEmptyContent from '@nextcloud/vue/components/NcEmptyContent'

import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import LightningBolt from 'vue-material-design-icons/LightningBoltOutline.vue'

import moment from '@nextcloud/moment'
import { RouterLink } from 'vue-router'
import { mapActions, mapGetters } from 'vuex'

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default {
	name: 'EnergyDashboard',
	components: {
		EnergyBarChart,
		EnergyDiagnostics,
		EnergyDistribution,
		EnergyLimitCard,
		EnergyMetricCard,
		EnergyTaskList,
		ChevronLeft,
		ChevronRight,
		LightningBolt,
		NcButton,
		NcEmptyContent,
		RouterLink,
	},
	computed: {
		...mapGetters([
			'energyEnabled',
			'energyToday',
			'energyTodayTasks',
			'energyPlannedToday',
			'energyPlannedTodayTasks',
			'energyPlannedByDay',
			'energyRemainingToday',
			'energyFittingTasks',
			'energyHistory',
			'energyHistoryStatus',
			'dailyEnergy',
			'completedMonths',
			'getAllTasks',
		]),
		selectedWeekStart() {
			const raw = this.$route?.query?.week
			const query = Array.isArray(raw) ? raw[0] : raw
			if (typeof query === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(query)) {
				const parsed = moment(query, 'YYYY-MM-DD', true)
				if (parsed.isValid()) {
					return getWeekStart(parsed)
				}
			}
			return getWeekStart()
		},
		currentWeekStart() {
			return getWeekStart()
		},
		oldestDate() {
			return getEnergyHistoryOldestDate(this.completedMonths)
		},
		minWeekStart() {
			if (!this.oldestDate) {
				return null
			}
			const parsed = moment(this.oldestDate, 'YYYY-MM-DD', true)
			return parsed.isValid() ? getWeekStart(parsed) : null
		},
		canGoPrevious() {
			if (!this.minWeekStart) {
				return true
			}
			return this.selectedWeekStart.isAfter(this.minWeekStart, 'day')
		},
		canGoNext() {
			return this.selectedWeekStart.isBefore(this.currentWeekStart, 'day')
		},
		weekRangeLabel() {
			const end = this.selectedWeekStart.clone().add(6, 'days')
			return `${this.selectedWeekStart.format('D MMM')} – ${end.format('D MMM YYYY')}`
		},
		historyReady() {
			return this.energyHistoryStatus === 'ready'
		},
		historyStatusMessage() {
			switch (this.energyHistoryStatus) {
			case 'loading':
				return t('tasks', 'Loading energy history')
			case 'error':
				return t('tasks', 'Could not load energy history')
			default:
				return t('tasks', 'Energy history is not loaded yet')
			}
		},
		weekSummary() {
			return summarizeWeek(this.energyHistory, this.dailyEnergy, this.selectedWeekStart, this.oldestDate)
		},
		weeksSummary() {
			return summarizeWeeks(this.energyHistory, this.dailyEnergy, this.selectedWeekStart, 4, this.oldestDate)
		},
		weeklyTarget() {
			return getWeeklyTarget(this.dailyEnergy)
		},
		healthyBandLabel() {
			const band = getHealthyBand(this.dailyEnergy)
			return {
				min: formatEnergy(band.min),
				max: formatEnergy(band.max),
			}
		},
		healthyRangeText() {
			return t('tasks', 'Healthy: {min}–{max}', this.healthyBandLabel)
		},
		dailyLimitLabel() {
			return t('tasks', 'Daily limit: {limit} points', {
				limit: formatEnergy(this.dailyEnergy),
			})
		},
		weeklyTargetLabel() {
			return t('tasks', 'Weekly target: {target} points', {
				target: formatEnergy(this.weeklyTarget),
			})
		},
		todayConsumedLabel() {
			return t('tasks', '{used}/{limit}', {
				used: formatEnergy(this.energyToday),
				limit: formatEnergy(this.dailyEnergy),
			})
		},
		todayPlannedLabel() {
			return t('tasks', '{energy} points', {
				energy: formatEnergy(this.energyPlannedToday),
			})
		},
		remainingLabel() {
			return t('tasks', '{energy} points', {
				energy: formatEnergy(this.energyRemainingToday),
			})
		},
		committedTotal() {
			return this.energyToday + this.energyPlannedToday
		},
		committedLabel() {
			return t('tasks', '{used}/{limit}', {
				used: formatEnergy(this.committedTotal),
				limit: formatEnergy(this.dailyEnergy),
			})
		},
		committedTone() {
			return this.committedTotal > this.dailyEnergy ? 'error' : 'default'
		},
		todayTone() {
			if (this.energyToday > this.dailyEnergy) {
				return 'error'
			}
			if (isInHealthyBand(this.energyToday, this.dailyEnergy)) {
				return 'success'
			}
			return 'default'
		},
		weeklyChartItems() {
			return this.weekSummary.days.map(day => ({
				key: day.dateKey,
				label: this.weekdayLabel(day.date),
				value: day.consumed,
				valueLabel: formatEnergy(day.consumed),
				unavailable: !day.available,
				tone: day.hasData
					? (day.consumed > this.dailyEnergy ? 'over' : (day.inBand ? 'in-band' : 'normal'))
					: 'empty',
			}))
		},
		weeklyTotalLabel() {
			return t('tasks', 'Weekly total: {total}/{target} points', {
				total: formatEnergy(this.weekSummary.total),
				target: formatEnergy(this.weekSummary.target),
			})
		},
		weeklyAverageLabel() {
			const average = this.weekSummary.isCurrentWeek
				? this.weekSummary.elapsedAverage
				: this.weekSummary.average
			return t('tasks', 'Daily average: {average} points', {
				average: formatEnergy(average),
			})
		},
		weeklyAverageHint() {
			if (!this.weekSummary.isCurrentWeek || this.weekSummary.elapsedDays <= 0) {
				return ''
			}
			return t('tasks', 'Based on {days} days so far', {
				days: this.weekSummary.elapsedDays,
			})
		},
		weeklyTrendLabel() {
			if (this.weekSummary.isCurrentWeek) {
				if (!this.weekSummary.hasComparison) {
					return ''
				}
				const trend = this.weekSummary.comparisonTrend
				const sign = trend > 0 ? '+' : ''
				return t('tasks', 'Compared to the same days of the previous week: {change} points', {
					change: `${sign}${formatEnergy(trend)}`,
				})
			}
			if (!this.weekSummary.hasPreviousWeek) {
				return ''
			}
			const trend = this.weekSummary.trend
			const sign = trend > 0 ? '+' : ''
			return t('tasks', 'Compared to the previous week: {change} points', {
				change: `${sign}${formatEnergy(trend)}`,
			})
		},
		weeklyMessage() {
			return t('tasks', 'You stayed in the healthy range on {days} of {tracked} days', {
				days: this.weekSummary.daysInBand,
				tracked: this.weekSummary.trackedDays,
			})
		},
		noHistoryWeekMessage() {
			if (!this.weekSummary.available) {
				return t('tasks', 'This week is outside the loaded history period')
			}
			return t('tasks', 'No energy history recorded for this week')
		},
		hasTrendWeeks() {
			return this.weeksSummary.some(week => week.available && week.trackedDays > 0)
		},
		trendChartItems() {
			return this.weeksSummary.map(week => ({
				key: week.weekStartKey,
				label: week.weekStart.format('D MMM'),
				value: week.total,
				valueLabel: formatEnergy(week.total),
				tone: week.total > this.weeklyTarget ? 'over' : (week.total > 0 ? 'normal' : 'empty'),
			}))
		},
		hasUpcomingEnergy() {
			return this.energyPlannedByDay.some(day => day.tasks.length > 0)
		},
		forecastChartItems() {
			return this.energyPlannedByDay.map(day => ({
				key: day.date.format('YYYY-MM-DD'),
				label: day.date.format('ddd, D'),
				value: day.energy,
				valueLabel: formatEnergy(day.energy),
				tone: day.energy > this.dailyEnergy ? 'over' : 'normal',
			}))
		},
		forecastDays() {
			return this.energyPlannedByDay.map(day => ({
				key: day.date.format('YYYY-MM-DD'),
				label: day.date.format('ddd, D'),
				overdue: day.overdue,
				over: day.energy > this.dailyEnergy,
				countLabel: n('tasks', '{count} task', '{count} tasks', day.tasks.length, {
					count: day.tasks.length,
				}),
				energyLabel: t('tasks', '{energy} points', {
					energy: formatEnergy(day.energy),
				}),
				items: day.tasks.map(task => this.buildTaskItem(task, getOpenEffectiveEnergy(task))),
			}))
		},
		completedTodayItems() {
			const today = moment()
			return this.energyTodayTasks.map(task => {
				return this.buildTaskItem(task, getEffectiveEnergyForDay(task, today))
			})
		},
		scheduledTodayItems() {
			return this.energyPlannedTodayTasks.map(task => this.buildTaskItem(task, getOpenEffectiveEnergy(task)))
		},
		fittingTasksTitle() {
			return t('tasks', 'Fits in what is left today ({remaining} points)', {
				remaining: formatEnergy(this.energyRemainingToday),
			})
		},
		fittingTaskItems() {
			return this.energyFittingTasks.map(task => {
				return this.buildTaskItem(task, getOpenEffectiveEnergy(task), this.relativeDay(task))
			})
		},
		weekContributions() {
			if (!this.historyReady) {
				return []
			}
			return getWeekContributions(this.getAllTasks || [], this.selectedWeekStart)
		},
		flatContributions() {
			return this.weekContributions.flatMap(day => day.contributions)
		},
		listDistribution() {
			return buildListDistribution(this.flatContributions)
		},
		listDistributionItems() {
			return this.listDistribution.map(group => ({
				key: group.id,
				label: group.name || t('tasks', 'Unnamed list'),
				color: group.color,
				value: group.energy,
				valueLabel: t('tasks', '{energy} points', {
					energy: formatEnergy(group.energy),
				}),
				percentage: group.percentage,
				percentageLabel: this.formatPercent(group.percentage),
			}))
		},
		tagDistribution() {
			return buildTagDistribution(this.flatContributions)
		},
		tagDistributionItems() {
			const items = this.tagDistribution.items.map(item => ({
				key: item.tag === null ? '__uncategorized__' : item.tag,
				label: item.tag === null ? t('tasks', 'Uncategorized') : item.tag,
				value: item.energy,
				valueLabel: t('tasks', '{energy} points', {
					energy: formatEnergy(item.energy),
				}),
				percentage: item.percentage,
				percentageLabel: this.formatPercent(item.percentage),
			}))
			if (this.tagDistribution.other) {
				items.push({
					key: '__other__',
					label: t('tasks', 'Other'),
					value: this.tagDistribution.other.energy,
					valueLabel: t('tasks', '{energy} points', {
						energy: formatEnergy(this.tagDistribution.other.energy),
					}),
					percentage: this.tagDistribution.other.percentage,
					percentageLabel: this.formatPercent(this.tagDistribution.other.percentage),
				})
			}
			return items
		},
		effortPatterns() {
			return buildEffortPatterns(this.flatContributions)
		},
		averageDurationLabel() {
			if (this.effortPatterns.averageDuration === null) {
				return '—'
			}
			return `${formatEnergy(this.effortPatterns.averageDuration)}/5`
		},
		averageComplexityLabel() {
			if (this.effortPatterns.averageComplexity === null) {
				return '—'
			}
			return `${formatEnergy(this.effortPatterns.averageComplexity)}/5`
		},
		busiestDay() {
			return getBusiestDay(this.weekSummary)
		},
		busiestDayLabel() {
			if (!this.busiestDay) {
				return '—'
			}
			return t('tasks', '{day}: {energy} points', {
				day: this.weekdayLabel(this.busiestDay.date),
				energy: formatEnergy(this.busiestDay.consumed),
			})
		},
		topTaskItems() {
			return this.effortPatterns.topTasks.map(item => this.buildTaskItem(item.task, item.energy))
		},
		unratedOpenRoots() {
			return findUnratedOpenRoots(this.getAllTasks || [], 5)
		},
		unratedOpenItems() {
			return this.unratedOpenRoots.map(task => {
				return this.buildTaskItem(task, null, t('tasks', 'No rating'))
			})
		},
		diagnosticItems() {
			const items = []
			if (this.committedTotal > this.dailyEnergy) {
				items.push({
					key: 'today-over',
					tone: 'error',
					message: t('tasks', 'Today is above the daily limit: {total}/{limit} points', {
						total: formatEnergy(this.committedTotal),
						limit: formatEnergy(this.dailyEnergy),
					}),
				})
			}
			for (const day of this.energyPlannedByDay.slice(1)) {
				if (day.energy > this.dailyEnergy) {
					items.push({
						key: `future-${day.date.format('YYYY-MM-DD')}`,
						tone: 'warning',
						message: t('tasks', '{day} is above the daily limit: {energy} points planned', {
							day: day.date.format('ddd, D'),
							energy: formatEnergy(day.energy),
						}),
					})
				}
			}
			if (this.energyPlannedByDay[0]?.overdue) {
				items.push({
					key: 'overdue',
					tone: 'warning',
					message: t('tasks', 'There are overdue tasks scheduled for today'),
				})
			}
			if (this.historyReady && shouldShowWeeklyAlert(this.energyHistory, this.dailyEnergy)) {
				items.push({
					key: 'weekly-load',
					tone: 'warning',
					message: t('tasks', 'High load: {total} points in 7 days', {
						total: formatEnergy(getRecentEnergyTotal(this.energyHistory, 7)),
					}),
				})
			}
			return items
		},
		limitSuggestion() {
			return suggestDailyEnergyLimit(this.energyHistory)
		},
	},
	methods: {
		t,
		n,

		...mapActions([
			'setSetting',
		]),

		weekdayLabel(date) {
			return t('tasks', WEEKDAY_NAMES[date.day()])
		},

		formatPercent(percentage) {
			const numeric = Number(percentage) || 0
			return `${Math.round(numeric)}%`
		},

		buildTaskItem(task, energy, meta = null) {
			const calendarId = task.calendar?.id
			const taskId = task.uri
			const to = calendarId && taskId
				? { name: 'calendarsTask', params: { calendarId, taskId } }
				: null
			return {
				key: task.key,
				summary: task.summary,
				energy,
				meta,
				to,
			}
		},

		relativeDay(task) {
			const diff = dayOfTask(task)
			if (!Number.isFinite(diff)) {
				return t('tasks', 'No date')
			}
			if (diff <= 0) {
				return t('tasks', 'Today')
			}
			if (diff === 1) {
				return t('tasks', 'Tomorrow')
			}
			return n('tasks', 'In {count} day', 'In {count} days', diff, { count: diff })
		},

		goToPreviousWeek() {
			this.goToWeek(-1)
		},

		goToNextWeek() {
			this.goToWeek(1)
		},

		goToWeek(offset) {
			const target = this.selectedWeekStart.clone().add(offset * 7, 'days')
			this.$router.push({
				name: 'energy',
				query: { week: target.format('YYYY-MM-DD') },
			})
		},

		reloadHistory() {
			window.location.reload()
		},

		saveDailyEnergy(value) {
			this.setSetting({ type: 'dailyEnergy', value })
		},

		applyLimitSuggestion(value) {
			this.setSetting({ type: 'dailyEnergy', value })
		},
	},
}
</script>

<style lang="scss" scoped>
$breakpoint-mobile: 1024px;

.energy-dashboard {
	box-sizing: border-box;
	width: 100%;
	padding: calc(var(--default-grid-baseline) * 4);
	padding-left: calc(4 * var(--default-grid-baseline) + var(--default-clickable-area));

	@media only screen and (max-width: $breakpoint-mobile) {
		padding-left: calc(2 * var(--default-grid-baseline) + var(--default-clickable-area));
	}

	&__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 16px;
	}

	&__heading {
		display: flex;
		align-items: center;
		gap: 8px;

		h1 {
			margin: 0;
		}
	}

	&__week-nav {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	&__week-label {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	&__settings-link {
		color: var(--color-primary-element);
	}

	&__section {
		box-sizing: border-box;
		width: min(1100px, 100%);
		margin: 0 0 calc(var(--default-grid-baseline) * 4) 0;
		padding: calc(var(--default-grid-baseline) * 4);
		background-color: var(--color-main-background);
		border: 1px solid var(--color-border);
		border-radius: var(--border-radius-large, 12px);

		h2 {
			margin-top: 0;
		}
	}

	&__cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 12px;
	}

	&__status {
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--color-text-lighter);
	}

	&__hint {
		color: var(--color-text-lighter);
		font-size: 0.9em;
		margin: 4px 0;
	}

	&__empty {
		color: var(--color-text-lighter);
		margin: 4px 0;
	}

	&__weekly-total {
		font-weight: bold;
		margin: 12px 0 4px 0;
	}

	&__weekly-average,
	&__weekly-trend,
	&__weekly-message {
		color: var(--color-text-lighter);
		margin: 4px 0;
	}

	&__trend {
		margin-top: 16px;
	}

	&__forecast-days {
		list-style: none;
		margin: 12px 0 0 0;
		padding: 0;
	}

	&__forecast-day {
		border-bottom: 1px solid var(--color-border);

		&--over .energy-dashboard__day-energy {
			color: var(--color-error);
			font-weight: bold;
		}
	}

	&__forecast-summary {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 0;
		cursor: pointer;
	}

	&__day-name {
		flex: 1 1 auto;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__day-overdue {
		padding: 0 6px;
		border-radius: var(--border-radius-pill);
		background-color: var(--color-error);
		color: var(--color-primary-text);
		font-size: 0.8em;
		white-space: nowrap;
	}

	&__day-tasks,
	&__day-energy {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	&__day-tasks {
		color: var(--color-text-lighter);
	}

	&__distribution-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 24px;
	}

	&__distribution {
		min-width: 0;
	}
}
</style>
