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
	<div class="energy-dashboard reactive" :class="{ 'energy-dashboard--dark': isDarkTheme }">
		<div class="energy-dashboard__inner">
			<header class="energy-dashboard__header">
				<div class="energy-dashboard__heading">
					<span class="energy-dashboard__heading-icon" aria-hidden="true">
						<LightningBolt :size="24" />
					</span>
					<div class="energy-dashboard__heading-text">
						<h1>{{ t('tasks', 'Energy dashboard') }}</h1>
						<p class="energy-dashboard__subtitle">
							{{ t('tasks', 'Overview of energy spent and planned for the week') }}
						</p>
					</div>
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
				<h2 class="energy-dashboard__row-title">
					{{ t('tasks', 'Today') }}
				</h2>
				<div class="energy-dashboard__row energy-dashboard__row--kpis">
					<EnergyMetricCard :label="t('tasks', 'Consumed today')"
						:value="todayConsumedLabel"
						:hint="healthyRangeText"
						:tone="todayTone"
						:icon="LightningBolt"
						:sparkline="weekSparkline" />
					<EnergyMetricCard :label="t('tasks', 'Planned for today')"
						:value="todayPlannedLabel"
						:hint="dailyLimitLabel"
						:icon="CalendarClock"
						:progress="todayPlannedProgress"
						:progress-error="energyPlannedToday > dailyEnergy"
						:progress-label="dailyLimitLabel" />
					<EnergyMetricCard :label="t('tasks', 'Remaining today')"
						:value="remainingLabel"
						:hint="dailyLimitLabel"
						:icon="BatteryCharging"
						:progress="todayRemainingProgress"
						:progress-label="dailyLimitLabel" />
					<EnergyMetricCard :label="t('tasks', 'Committed today')"
						:value="committedLabel"
						:hint="dailyLimitLabel"
						:tone="committedTone"
						:icon="Target"
						:progress="todayCommittedProgress"
						:progress-error="committedTotal > dailyEnergy"
						:progress-label="dailyLimitLabel" />
				</div>

				<div class="energy-dashboard__row"
					:class="historyReady ? 'energy-dashboard__row--split' : 'energy-dashboard__row--full'">
					<EnergyWidgetCard :title="t('tasks', 'Weekly summary')"
						:subtitle="t('tasks', 'Daily energy consumed in the selected week')"
						:icon="CalendarWeek">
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
								<div class="energy-dashboard__weekly-head">
									<p class="energy-dashboard__weekly-total">
										<span class="energy-dashboard__summary-label">{{ t('tasks', 'Weekly total') }}: </span>
										<strong>{{ weeklyTotalValueLabel }}</strong>
									</p>
									<NcProgressBar class="energy-dashboard__weekly-progress"
										:value="weeklyTargetProgress"
										:error="weekSummary.total > weeklyTarget"
										:aria-label="weeklyTotalLabel"
										size="medium" />
								</div>
								<EnergyBarChart :items="weeklyChartItems"
									:limit="dailyEnergy"
									:limit-label="dailyLimitLabel"
									:selected-key="weeklySelectedKey"
									:aria-label="t('tasks', 'Daily energy consumed in the selected week')" />
								<p class="energy-dashboard__weekly-average">
									<span class="energy-dashboard__summary-label">{{ t('tasks', 'Daily average') }}: </span>
									<strong>{{ weeklyAverageValueLabel }}</strong>
									<span v-if="weeklyAverageHint" class="energy-dashboard__hint">{{ weeklyAverageHint }}</span>
								</p>
								<p v-if="weeklyTrend" class="energy-dashboard__weekly-trend">
									<span class="energy-dashboard__summary-label">{{ weeklyTrend.label }}: </span>
									<strong>{{ weeklyTrend.value }}</strong>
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
						</template>
					</EnergyWidgetCard>

					<EnergyWidgetCard v-if="historyReady"
						:title="t('tasks', 'Last 4 weeks')"
						:subtitle="t('tasks', 'Weekly totals of the last 4 weeks')"
						:icon="History">
						<template v-if="hasTrendWeeks">
							<EnergyBarChart :items="trendChartItems"
								:limit="weeklyTarget"
								:selected-key="trendSelectedKey"
								:aria-label="t('tasks', 'Weekly totals of the last 4 weeks')" />
							<p class="energy-dashboard__chart-caption">
								<span class="energy-dashboard__summary-label">{{ t('tasks', 'Weekly target') }}: </span>
								<strong>{{ weeklyTargetValueLabel }}</strong>
							</p>
						</template>
						<p v-else class="energy-dashboard__empty">
							{{ t('tasks', 'No energy history recorded yet') }}
						</p>
					</EnergyWidgetCard>
				</div>

				<div class="energy-dashboard__row energy-dashboard__row--split">
					<EnergyWidgetCard :title="t('tasks', 'Planned load for the next 7 days')"
						:subtitle="t('tasks', 'Based on the open tasks scheduled for each day. Days without tasks show zero.')"
						:icon="CalendarRange">
						<EnergyBarChart v-if="hasUpcomingEnergy"
							:items="forecastChartItems"
							:limit="dailyEnergy"
							:limit-label="dailyLimitLabel"
							:selected-key="todayKey"
							:aria-label="t('tasks', 'Planned energy for the next 7 days')" />
						<p v-else class="energy-dashboard__empty">
							{{ t('tasks', 'No tasks planned for the next 7 days') }}
						</p>
					</EnergyWidgetCard>

					<EnergyWidgetCard :title="t('tasks', 'Upcoming days')"
						:icon="FormatListBulleted">
						<ul v-if="hasUpcomingEnergy" class="energy-dashboard__forecast-days">
							<li v-for="day in forecastDays"
								:key="day.key"
								class="energy-dashboard__forecast-day"
								:class="{ 'energy-dashboard__forecast-day--over': day.over }">
								<details v-if="day.items.length > 0">
									<summary class="energy-dashboard__forecast-summary">
										<span class="energy-dashboard__day-name">{{ day.label }}</span>
										<span v-if="day.overdue" class="energy-dashboard__day-overdue">
											{{ t('tasks', 'Overdue') }}
										</span>
										<span class="energy-dashboard__day-tasks">{{ day.countLabel }}</span>
										<strong class="energy-dashboard__day-energy">{{ day.energyLabel }}</strong>
										<ChevronDown :size="18"
											class="energy-dashboard__forecast-chevron"
											aria-hidden="true" />
									</summary>
									<EnergyTaskList class="energy-dashboard__forecast-tasks"
										:items="day.items"
										:empty-text="t('tasks', 'No tasks scheduled for this day')"
										@reschedule="openReschedule" />
								</details>
								<div v-else class="energy-dashboard__forecast-summary energy-dashboard__forecast-summary--static">
									<span class="energy-dashboard__day-name">{{ day.label }}</span>
									<span v-if="day.overdue" class="energy-dashboard__day-overdue">
										{{ t('tasks', 'Overdue') }}
									</span>
									<span class="energy-dashboard__day-tasks">{{ day.countLabel }}</span>
									<strong class="energy-dashboard__day-energy">{{ day.energyLabel }}</strong>
								</div>
							</li>
						</ul>
						<p v-else class="energy-dashboard__empty">
							{{ t('tasks', 'No tasks planned for the next 7 days') }}
						</p>
					</EnergyWidgetCard>
				</div>

				<div v-if="historyReady" class="energy-dashboard__row energy-dashboard__row--halves">
					<EnergyWidgetCard :title="t('tasks', 'Energy by list')"
						:subtitle="t('tasks', 'Energy consumed by list in the selected week')"
						:icon="ChartDonut">
						<EnergyDistribution v-if="listDistributionItems.length"
							type="donut"
							:items="listDistributionItems"
							:center-value="distributionTotalLabel"
							:center-label="t('tasks', 'Total this week')"
							:aria-label="t('tasks', 'Energy consumed by list in the selected week')" />
						<p v-else class="energy-dashboard__empty">
							{{ t('tasks', 'No completed energy recorded in this week') }}
						</p>
					</EnergyWidgetCard>
					<EnergyWidgetCard :title="t('tasks', 'Energy by tag')"
						:subtitle="t('tasks', 'Energy consumed by tag in the selected week')"
						:icon="TagMultipleOutline">
						<EnergyDistribution v-if="tagDistributionItems.length"
							type="bars"
							:items="tagDistributionItems"
							:aria-label="t('tasks', 'Energy consumed by tag in the selected week')" />
						<p v-else class="energy-dashboard__empty">
							{{ t('tasks', 'No completed energy recorded in this week') }}
						</p>
					</EnergyWidgetCard>
				</div>

				<div class="energy-dashboard__row energy-dashboard__row--thirds">
					<EnergyWidgetCard :title="t('tasks', 'Completed today')"
						:icon="CheckCircleOutline"
						icon-tone="success">
						<EnergyTaskList :items="completedTodayItems"
							:icon="CheckCircleOutline"
							icon-tone="success"
							:empty-text="t('tasks', 'No tasks completed today')" />
					</EnergyWidgetCard>
					<EnergyWidgetCard :title="t('tasks', 'Scheduled for today')"
						:icon="CalendarToday">
						<EnergyTaskList :items="scheduledTodayItems"
							:icon="CalendarToday"
							:empty-text="t('tasks', 'No tasks scheduled for today')"
							@reschedule="openReschedule" />
					</EnergyWidgetCard>
					<EnergyWidgetCard :title="fittingTasksTitle"
						:icon="Target">
						<EnergyTaskList :items="fittingTaskItems"
							:icon="Target"
							:empty-text="t('tasks', 'No open tasks fit in the remaining energy today')"
							@reschedule="openReschedule" />
					</EnergyWidgetCard>
				</div>

				<div class="energy-dashboard__row energy-dashboard__row--thirds">
					<EnergyWidgetCard :title="t('tasks', 'Effort patterns')"
						:icon="Gauge">
						<div class="energy-dashboard__mini-cards">
							<EnergyMetricCard compact
								:label="t('tasks', 'Average duration')"
								:value="averageDurationLabel"
								:icon="TimerOutline" />
							<EnergyMetricCard compact
								:label="t('tasks', 'Average complexity')"
								:value="averageComplexityLabel"
								:icon="ScaleBalance" />
							<EnergyMetricCard compact
								:label="t('tasks', 'Busiest day')"
								:value="busiestDayValue"
								:hint="busiestDayHint"
								:icon="CalendarToday" />
						</div>
						<h3 class="energy-dashboard__subheading">
							{{ t('tasks', 'Tasks that used the most energy') }}
						</h3>
						<EnergyTaskList :items="topTaskItems"
							:empty-text="t('tasks', 'No completed energy recorded in this week')" />
					</EnergyWidgetCard>

					<EnergyWidgetCard :title="t('tasks', 'Points of attention')"
						:icon="AlertOutline"
						icon-tone="warning">
						<EnergyDiagnostics :items="diagnosticItems"
							:empty-text="unratedOpenItems.length ? '' : t('tasks', 'No alerts right now')" />
						<template v-if="unratedOpenItems.length">
							<h3 class="energy-dashboard__subheading">
								{{ t('tasks', 'Open tasks without an energy rating') }}
							</h3>
							<EnergyTaskList :items="unratedOpenItems"
								:icon="AlertCircleOutline"
								icon-tone="warning"
								:empty-text="t('tasks', 'No tasks scheduled for this day')"
								@reschedule="openReschedule" />
						</template>
					</EnergyWidgetCard>

					<EnergyWidgetCard :title="t('tasks', 'Daily energy')"
						:icon="BatteryCharging">
						<EnergyLimitCard :daily-energy="dailyEnergy"
							:suggestion="historyReady ? limitSuggestion : null"
							@save="saveDailyEnergy"
							@apply-suggestion="applyLimitSuggestion" />
					</EnergyWidgetCard>
				</div>

				<div class="energy-dashboard__row energy-dashboard__row--full">
					<EnergyGuideCard />
				</div>
			</template>
		</div>

		<NcModal v-if="rescheduleItem"
			:name="t('tasks', 'Reschedule task')"
			size="small"
			@close="closeReschedule">
			<form class="energy-dashboard__reschedule" @submit.prevent="saveReschedule">
				<p class="energy-dashboard__reschedule-task">
					{{ rescheduleItem.summary }}
				</p>
				<NcDateTimePickerNative id="energy-reschedule-date"
					v-model="rescheduleDate"
					type="date"
					:label="t('tasks', 'New date')" />
				<div class="energy-dashboard__reschedule-actions">
					<NcButton type="button" @click="closeReschedule">
						{{ t('tasks', 'Cancel') }}
					</NcButton>
					<NcButton type="submit" variant="primary">
						{{ t('tasks', 'Save') }}
					</NcButton>
				</div>
			</form>
		</NcModal>
	</div>
</template>

<script>
import EnergyBarChart from '../../components/EnergyDashboard/EnergyBarChart.vue'
import EnergyDiagnostics from '../../components/EnergyDashboard/EnergyDiagnostics.vue'
import EnergyDistribution from '../../components/EnergyDashboard/EnergyDistribution.vue'
import EnergyGuideCard from '../../components/EnergyDashboard/EnergyGuideCard.vue'
import EnergyLimitCard from '../../components/EnergyDashboard/EnergyLimitCard.vue'
import EnergyMetricCard from '../../components/EnergyDashboard/EnergyMetricCard.vue'
import EnergyTaskList from '../../components/EnergyDashboard/EnergyTaskList.vue'
import EnergyWidgetCard from '../../components/EnergyDashboard/EnergyWidgetCard.vue'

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
import NcDateTimePickerNative from '@nextcloud/vue/components/NcDateTimePickerNative'
import NcEmptyContent from '@nextcloud/vue/components/NcEmptyContent'
import NcModal from '@nextcloud/vue/components/NcModal'
import NcProgressBar from '@nextcloud/vue/components/NcProgressBar'
import { useIsDarkTheme } from '@nextcloud/vue/composables/useIsDarkTheme'

import AlertCircleOutline from 'vue-material-design-icons/AlertCircleOutline.vue'
import AlertOutline from 'vue-material-design-icons/AlertOutline.vue'
import BatteryCharging from 'vue-material-design-icons/BatteryCharging.vue'
import CalendarClock from 'vue-material-design-icons/CalendarClock.vue'
import CalendarRange from 'vue-material-design-icons/CalendarRange.vue'
import CalendarToday from 'vue-material-design-icons/CalendarToday.vue'
import CalendarWeek from 'vue-material-design-icons/CalendarWeek.vue'
import ChartDonut from 'vue-material-design-icons/ChartDonut.vue'
import CheckCircleOutline from 'vue-material-design-icons/CheckCircleOutline.vue'
import ChevronDown from 'vue-material-design-icons/ChevronDown.vue'
import ChevronLeft from 'vue-material-design-icons/ChevronLeft.vue'
import ChevronRight from 'vue-material-design-icons/ChevronRight.vue'
import FormatListBulleted from 'vue-material-design-icons/FormatListBulleted.vue'
import Gauge from 'vue-material-design-icons/Gauge.vue'
import History from 'vue-material-design-icons/History.vue'
import LightningBolt from 'vue-material-design-icons/LightningBoltOutline.vue'
import ScaleBalance from 'vue-material-design-icons/ScaleBalance.vue'
import TagMultipleOutline from 'vue-material-design-icons/TagMultipleOutline.vue'
import Target from 'vue-material-design-icons/Target.vue'
import TimerOutline from 'vue-material-design-icons/TimerOutline.vue'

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
		EnergyGuideCard,
		EnergyLimitCard,
		EnergyMetricCard,
		EnergyTaskList,
		EnergyWidgetCard,
		ChevronDown,
		ChevronLeft,
		ChevronRight,
		LightningBolt,
		NcButton,
		NcDateTimePickerNative,
		NcEmptyContent,
		NcModal,
		NcProgressBar,
		RouterLink,
	},
	setup() {
		const isDarkTheme = useIsDarkTheme()
		return {
			isDarkTheme,
			AlertCircleOutline,
			AlertOutline,
			BatteryCharging,
			CalendarClock,
			CalendarRange,
			CalendarToday,
			CalendarWeek,
			ChartDonut,
			CheckCircleOutline,
			FormatListBulleted,
			Gauge,
			History,
			LightningBolt,
			ScaleBalance,
			TagMultipleOutline,
			Target,
			TimerOutline,
		}
	},
	data() {
		return {
			rescheduleItem: null,
			rescheduleBase: null,
			rescheduleDate: null,
		}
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
		weeklyTargetValueLabel() {
			return t('tasks', '{energy} points', {
				energy: formatEnergy(this.weeklyTarget),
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
		weekSparkline() {
			return this.weekSummary.days.map(day => day.consumed)
		},
		weeklySelectedKey() {
			const todayKey = moment().format('YYYY-MM-DD')
			if (this.weekSummary.days.some(day => day.dateKey === todayKey)) {
				return todayKey
			}
			return this.busiestDay?.dateKey || ''
		},
		todayKey() {
			return moment().format('YYYY-MM-DD')
		},
		trendSelectedKey() {
			if (this.weeksSummary.length === 0) {
				return ''
			}
			return this.weeksSummary[this.weeksSummary.length - 1].weekStartKey
		},
		todayPlannedProgress() {
			return this.progressPercent(this.energyPlannedToday, this.dailyEnergy)
		},
		todayRemainingProgress() {
			return this.progressPercent(this.energyRemainingToday, this.dailyEnergy)
		},
		todayCommittedProgress() {
			return this.progressPercent(this.committedTotal, this.dailyEnergy)
		},
		weeklyTargetProgress() {
			return this.progressPercent(this.weekSummary.total, this.weeklyTarget)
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
		weeklyTotalValueLabel() {
			return t('tasks', '{total}/{target} points', {
				total: formatEnergy(this.weekSummary.total),
				target: formatEnergy(this.weekSummary.target),
			})
		},
		weeklyAverageValueLabel() {
			const average = this.weekSummary.isCurrentWeek
				? this.weekSummary.elapsedAverage
				: this.weekSummary.average
			return t('tasks', '{energy} points', {
				energy: formatEnergy(average),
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
		weeklyTrend() {
			if (this.weekSummary.isCurrentWeek) {
				if (!this.weekSummary.hasComparison) {
					return null
				}
				const trend = this.weekSummary.comparisonTrend
				const sign = trend > 0 ? '+' : ''
				return {
					label: t('tasks', 'Compared to the same days of the previous week'),
					value: t('tasks', '{energy} points', {
						energy: `${sign}${formatEnergy(trend)}`,
					}),
				}
			}
			if (!this.weekSummary.hasPreviousWeek) {
				return null
			}
			const trend = this.weekSummary.trend
			const sign = trend > 0 ? '+' : ''
			return {
				label: t('tasks', 'Compared to the previous week'),
				value: t('tasks', '{energy} points', {
					energy: `${sign}${formatEnergy(trend)}`,
				}),
			}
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
		distributionTotal() {
			return this.flatContributions.reduce((sum, item) => sum + (Number(item.energy) || 0), 0)
		},
		distributionTotalLabel() {
			return formatEnergy(this.distributionTotal)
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
		busiestDayValue() {
			if (!this.busiestDay) {
				return '—'
			}
			return this.weekdayLabel(this.busiestDay.date)
		},
		busiestDayHint() {
			if (!this.busiestDay) {
				return ''
			}
			return t('tasks', '{energy} points', {
				energy: formatEnergy(this.busiestDay.consumed),
			})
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
			'setDue',
			'setSetting',
			'setStart',
		]),

		weekdayLabel(date) {
			return t('tasks', WEEKDAY_NAMES[date.day()])
		},

		formatPercent(percentage) {
			const numeric = Number(percentage) || 0
			return `${Math.round(numeric)}%`
		},

		progressPercent(value, max) {
			const numericMax = Number(max)
			if (!Number.isFinite(numericMax) || numericMax <= 0) {
				return 0
			}
			const numericValue = Number(value) || 0
			return Math.min(100, Math.max(0, Math.round(numericValue / numericMax * 100)))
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
				task,
			}
		},

		openReschedule(item) {
			const task = item?.task
			if (!task) {
				return
			}
			const base = task.startMoment?.isValid?.()
				? task.startMoment.clone()
				: (task.dueMoment?.isValid?.() ? task.dueMoment.clone() : null)
			if (!base) {
				return
			}
			this.rescheduleItem = item
			this.rescheduleBase = base
			this.rescheduleDate = base.clone().startOf('day').toDate()
		},

		closeReschedule() {
			this.rescheduleItem = null
			this.rescheduleBase = null
			this.rescheduleDate = null
		},

		async saveReschedule() {
			const task = this.rescheduleItem?.task
			if (!task || !this.rescheduleBase || !this.rescheduleDate) {
				return
			}
			const selected = moment(this.rescheduleDate)
			if (!selected.isValid()) {
				return
			}
			const target = this.rescheduleBase.clone().set({
				year: selected.year(),
				month: selected.month(),
				date: selected.date(),
			})
			const allDay = !!task.allDay
			if (task.startMoment?.isValid?.()) {
				await this.setStart({ task, start: target, allDay })
			} else if (task.dueMoment?.isValid?.()) {
				await this.setDue({ task, due: target, allDay })
			}
			this.closeReschedule()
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
$breakpoint-tablet: 1024px;
$breakpoint-mobile: 640px;

.energy-dashboard {
	box-sizing: border-box;
	width: 100%;
	padding: 24px clamp(16px, 3vw, 40px);
	color: var(--color-main-text);

	// Theme-aware tokens consumed by the dashboard components.
	--energy-card-bg: var(--color-main-background);
	--energy-card-border: var(--color-border);
	--energy-card-radius: var(--border-radius-large, 12px);
	--energy-text-muted: var(--color-text-maxcontrast, var(--color-text-lighter));
	--energy-track: var(--color-background-dark);
	--energy-icon-color: var(--color-primary-element);
	--energy-primary-soft: var(--color-primary-element-light, var(--color-background-dark));
	--energy-success-soft: var(--color-background-dark);
	--energy-warning-soft: var(--color-background-dark);
	--energy-error-soft: var(--color-background-dark);
	--energy-success-ink: var(--color-success-text, var(--color-success));
	--energy-warning-ink: var(--color-warning-text, var(--color-warning));
	--energy-error-ink: var(--color-error-text, var(--color-error));
	--energy-series-1: #4271a6;
	--energy-series-2: #00a087;
	--energy-series-3: #e08200;
	--energy-series-4: #a6599d;
	--energy-series-5: #d64545;
	--energy-series-6: #0082c9;
	--energy-series-7: #7a7a7a;
	--energy-series-8: #4a9bd1;
	--energy-segment-mix: 88%;
	--energy-segment-tint: #000000;

	@supports (color: color-mix(in srgb, red 50%, blue)) {
		--energy-card-border: color-mix(in srgb, var(--color-border) 65%, var(--color-main-text) 18%);
		--energy-primary-soft: color-mix(in srgb, var(--color-primary-element) 16%, var(--color-main-background));
		--energy-success-soft: color-mix(in srgb, var(--color-success) 16%, var(--color-main-background));
		--energy-warning-soft: color-mix(in srgb, var(--color-warning, var(--color-error)) 18%, var(--color-main-background));
		--energy-error-soft: color-mix(in srgb, var(--color-error) 16%, var(--color-main-background));
	}

	&--dark {
		--energy-series-1: #7fb2f0;
		--energy-series-2: #63d4b6;
		--energy-series-3: #f2b24c;
		--energy-series-4: #d99bd0;
		--energy-series-5: #f08a8a;
		--energy-series-6: #6cb6ff;
		--energy-series-7: #b3b3b3;
		--energy-series-8: #8cc7ea;
		--energy-segment-mix: 78%;
		--energy-segment-tint: #ffffff;

		@supports (color: color-mix(in srgb, red 50%, blue)) {
			--energy-card-border: color-mix(in srgb, var(--color-border) 55%, var(--color-main-text) 30%);
		}
	}

	&__inner {
		width: 100%;
		max-width: 1320px;
		margin: 0 auto;
	}

	&__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 16px;
		margin-bottom: 20px;
	}

	&__heading {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}

	&__heading-icon {
		flex: 0 0 auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 46px;
		height: 46px;
		border-radius: 13px;
		background-color: var(--energy-primary-soft);
		color: var(--energy-icon-color);
	}

	&__heading-text {
		min-width: 0;

		h1 {
			margin: 0;
			font-size: clamp(1.35rem, 2vw, 1.75rem);
			font-weight: 700;
			line-height: 1.2;
		}
	}

	&__subtitle {
		margin: 2px 0 0 0;
		font-size: 0.82rem;
		color: var(--energy-text-muted);
	}

	&__week-nav {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 2px 4px;
		border: 1px solid var(--energy-card-border);
		border-radius: 999px;
		background-color: var(--energy-card-bg);
	}

	&__week-label {
		font-size: 0.82rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	&__settings-link {
		color: var(--color-primary-element);
	}

	&__row-title {
		margin: 0 0 10px 2px;
		font-size: 0.72rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--energy-text-muted);
	}

	&__row {
		display: grid;
		gap: 16px;
		align-items: stretch;
		margin-bottom: 16px;

		&--full {
			grid-template-columns: minmax(0, 1fr);
		}

		&--kpis {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}

		&--split {
			grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
		}

		&--halves {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		&--thirds {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	&__mini-cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
		gap: 10px;
		margin-bottom: 14px;
	}

	&__subheading {
		margin: 14px 0 6px 0;
		font-size: 0.86rem;
		font-weight: 600;
		color: var(--color-main-text);
	}

	&__status {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 12px;
		color: var(--energy-text-muted);
	}

	&__hint {
		color: var(--energy-text-muted);
		font-size: 0.8rem;
		margin: 4px 0;
	}

	&__empty {
		color: var(--energy-text-muted);
		margin: 4px 0;
	}

	&__weekly {
		display: flex;
		flex-direction: column;
		flex: 1 1 auto;
		min-height: 0;
	}

	&__summary-label {
		color: var(--energy-text-muted);
		font-weight: 400;
	}

	&__weekly-total,
	&__weekly-average,
	&__weekly-trend,
	&__chart-caption {
		strong {
			color: var(--color-main-text);
			font-weight: 700;
		}
	}

	&__weekly-head {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-bottom: 12px;
	}

	&__weekly-total {
		margin: 0;
		font-size: 0.92rem;
	}

	&__weekly-average,
	&__weekly-trend,
	&__weekly-message {
		color: var(--energy-text-muted);
		font-size: 0.82rem;
		margin: 6px 0 0 0;
	}

	&__weekly-average .energy-dashboard__hint {
		margin-left: 6px;
	}

	&__weekly-message {
		margin-top: 4px;
	}

	&__chart-caption {
		flex: 0 0 auto;
		color: var(--energy-text-muted);
		font-size: 0.8rem;
		margin: 8px 0 0 0;
	}

	&__forecast-days {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	&__forecast-day {
		border-bottom: 1px solid var(--energy-card-border);

		&:last-child {
			border-bottom: none;
		}

		&--over .energy-dashboard__day-energy {
			color: var(--energy-error-ink);
			font-weight: 700;
		}
	}

	&__forecast-summary {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 8px 4px;
		border-radius: 8px;
		list-style: none;
		cursor: pointer;

		&::-webkit-details-marker {
			display: none;
		}

		&:hover {
			background-color: var(--color-background-hover);
		}

		&--static {
			cursor: default;

			&:hover {
				background-color: transparent;
			}
		}
	}

	&__forecast-chevron {
		flex: 0 0 auto;
		color: var(--energy-text-muted);
		transition: transform 0.15s ease;
	}

	&__forecast-day details[open] .energy-dashboard__forecast-chevron {
		transform: rotate(180deg);
	}

	&__forecast-tasks {
		margin-left: 16px;
		margin-top: 2px;
		margin-bottom: 8px;
	}

	&__reschedule {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 16px;
	}

	&__reschedule-task {
		margin: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	&__reschedule-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}

	&__day-name {
		flex: 1 1 auto;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
	}

	&__day-overdue {
		padding: 1px 8px;
		border-radius: 999px;
		background-color: var(--energy-error-soft);
		color: var(--energy-error-ink);
		font-size: 0.7rem;
		font-weight: 600;
		white-space: nowrap;
	}

	&__day-tasks,
	&__day-energy {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		font-size: 0.78rem;
	}

	&__day-tasks {
		color: var(--energy-text-muted);
	}

	@media (max-width: $breakpoint-tablet) {
		&__row {
			&--kpis {
				grid-template-columns: repeat(2, minmax(0, 1fr));
			}

			&--split,
			&--halves,
			&--thirds {
				grid-template-columns: minmax(0, 1fr);
			}
		}
	}

	@media (max-width: $breakpoint-mobile) {
		padding: 16px 12px;

		&__header {
			align-items: flex-start;
		}

		&__heading-icon {
			width: 40px;
			height: 40px;
			border-radius: 11px;
		}
	}

	@media (max-width: 420px) {
		&__row--kpis {
			grid-template-columns: minmax(0, 1fr);
		}
	}
}
</style>
