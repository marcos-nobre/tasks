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
	<NcModal size="normal"
		:name="t('tasks', 'Energy spending and productivity management')"
		@close="$emit('close')">
		<div class="energy-modal">
			<h2>{{ t('tasks', 'Energy today') }}</h2>
			<div class="energy-modal__summary">
				<div class="summary__item">
					<span class="summary__label">{{ t('tasks', 'Consumed') }}</span>
					<strong>{{ t('tasks', '{used}/{limit}', { used: formattedEnergyToday, limit: formattedDailyEnergy }) }}</strong>
				</div>
				<div class="summary__item">
					<span class="summary__label">{{ t('tasks', 'Planned') }}</span>
					<strong>{{ t('tasks', '{planned}/{limit}', { planned: formattedEnergyPlannedToday, limit: formattedDailyEnergy }) }}</strong>
				</div>
			</div>
			<p v-if="overLimit" class="energy-modal__warning">
				{{ t('tasks', 'Today\'s energy limit exceeded') }}
			</p>
			<p class="energy-modal__healthy">
				{{ t('tasks', 'Healthy range: {min}–{max} points per day', healthyBandLabel) }}
			</p>

			<h3>{{ t('tasks', 'Completed today') }}</h3>
			<ul v-if="energyTodayTasks.length" class="energy-modal__list">
				<li v-for="task in energyTodayTasks" :key="task.key" class="energy-modal__task">
					<span class="task__summary">{{ task.summary }}</span>
					<span class="task__score">{{ taskScore(task) }}</span>
				</li>
			</ul>
			<p v-else class="energy-modal__empty">
				{{ t('tasks', 'No tasks completed today') }}
			</p>

			<h3>{{ t('tasks', 'Scheduled for today') }}</h3>
			<ul v-if="energyPlannedTodayTasks.length" class="energy-modal__list">
				<li v-for="task in energyPlannedTodayTasks" :key="task.key" class="energy-modal__task">
					<span class="task__summary">{{ task.summary }}</span>
					<span class="task__score">{{ taskScore(task) }}</span>
				</li>
			</ul>
			<p v-else class="energy-modal__empty">
				{{ t('tasks', 'No tasks scheduled for today') }}
			</p>

			<h3>{{ t('tasks', 'Upcoming days') }}</h3>
			<ul v-if="hasUpcomingEnergy" class="energy-modal__days">
				<li v-for="day in energyPlannedByDay"
					:key="day.date.format('YYYY-MM-DD')"
					class="energy-modal__day"
					:class="{ 'energy-modal__day--over': day.energy > dailyEnergy }">
					<span class="day__name">{{ dayLabel(day.date) }}</span>
					<span v-if="day.overdue" class="day__overdue">{{ t('tasks', 'Overdue') }}</span>
					<span class="day__tasks">{{ taskCount(day.tasks.length) }}</span>
					<strong class="day__energy">{{ dayEnergy(day) }}</strong>
				</li>
			</ul>
			<p v-else class="energy-modal__empty">
				{{ t('tasks', 'No tasks planned for the next 7 days') }}
			</p>

			<h3>{{ fittingTasksTitle }}</h3>
			<ul v-if="energyFittingTasks.length" class="energy-modal__list">
				<li v-for="task in energyFittingTasks" :key="task.key" class="energy-modal__task">
					<span class="task__summary">{{ task.summary }}</span>
					<span class="task__meta">{{ relativeDay(task) }}</span>
					<span class="task__score">{{ fittingEnergy(task) }}</span>
				</li>
			</ul>
			<p v-else class="energy-modal__empty">
				{{ t('tasks', 'No open tasks fit in the remaining energy today') }}
			</p>

			<h3>{{ t('tasks', 'Weekly summary') }}</h3>
			<p v-if="energyHistoryStatus === 'loading'" class="energy-modal__empty">
				{{ t('tasks', 'Loading energy history') }}
			</p>
			<p v-else-if="energyHistoryStatus === 'error'" class="energy-modal__empty">
				{{ t('tasks', 'Could not load energy history') }}
			</p>
			<div v-else-if="weeklySummary.trackedDays > 0" class="energy-modal__weekly">
				<p v-if="hasWeeklyLoadAlert" class="energy-modal__weekly-alert">
					{{ weeklyLoadAlertLabel }}
				</p>
				<div class="weekly__days">
					<div v-for="day in weeklySummary.days"
						:key="day.dateKey"
						class="weekly__day"
						:class="{
							'weekly__day--in-band': day.inBand,
							'weekly__day--over': day.consumed > dailyEnergy
						}">
						<span class="weekly__value">{{ formatDayValue(day.consumed) }}</span>
						<div class="weekly__bar-wrap">
							<div class="weekly__bar" :style="weeklyBarStyle(day)" />
						</div>
						<span class="weekly__label">{{ weekdayLabel(day.date) }}</span>
					</div>
				</div>
				<p class="weekly__totals">
					{{ weeklyTotalLabel }}
				</p>
				<p class="weekly__average">
					{{ weeklyAverageLabel }}
				</p>
				<p v-if="weeklyTrend" class="weekly__trend">
					{{ weeklyTrend }}
				</p>
				<p class="weekly__message">
					{{ weeklyMessage }}
				</p>
			</div>
			<p v-else class="energy-modal__empty">
				{{ t('tasks', 'No energy history recorded yet') }}
			</p>

			<h3>{{ t('tasks', 'Daily energy') }}</h3>
			<form class="energy-modal__form" @submit.prevent="saveDailyEnergy">
				<NcTextField v-model="newDailyEnergy"
					type="number"
					:label="t('tasks', 'Daily energy points')"
					:placeholder="t('tasks', 'Daily energy points')" />
				<NcButton type="submit" variant="primary">
					{{ t('tasks', 'Save') }}
				</NcButton>
			</form>
		</div>
	</NcModal>
</template>

<script>
import { translate as t, translatePlural as n } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcModal from '@nextcloud/vue/components/NcModal'
import NcTextField from '@nextcloud/vue/components/NcTextField'

import { dayOfTask } from '../../store/storeHelper.js'
import { formatEnergy, getHealthyBand } from '../../utils/energy.js'
import {
	getRecentEnergyTotal,
	shouldShowWeeklyAlert,
	summarizeWeek,
} from '../../utils/energyHistory.js'
import { getOpenEffectiveEnergy } from '../../utils/energyTree.js'

import { mapGetters, mapActions } from 'vuex'

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default {
	name: 'EnergyModal',
	components: {
		NcButton,
		NcModal,
		NcTextField,
	},
	emits: ['close'],
	data() {
		return {
			newDailyEnergy: '',
		}
	},
	computed: {
		...mapGetters([
			'energyTodayTasks',
			'energyToday',
			'energyPlannedTodayTasks',
			'energyPlannedToday',
			'energyPlannedByDay',
			'energyRemainingToday',
			'energyFittingTasks',
			'energyHistory',
			'energyHistoryStatus',
			'dailyEnergy',
		]),
		fittingTasksTitle() {
			return t('tasks', 'Fits in what is left today ({remaining} points)', {
				remaining: formatEnergy(this.energyRemainingToday),
			})
		},
		hasUpcomingEnergy() {
			return this.energyPlannedByDay.some(day => day.tasks.length > 0)
		},
		formattedEnergyToday() {
			return formatEnergy(this.energyToday)
		},
		formattedEnergyPlannedToday() {
			return formatEnergy(this.energyPlannedToday)
		},
		formattedDailyEnergy() {
			return formatEnergy(this.dailyEnergy)
		},
		healthyBandLabel() {
			const band = getHealthyBand(this.dailyEnergy)
			return {
				min: formatEnergy(band.min),
				max: formatEnergy(band.max),
			}
		},
		overLimit() {
			return this.energyToday > this.dailyEnergy || this.energyPlannedToday > this.dailyEnergy
		},
		weeklySummary() {
			return summarizeWeek(this.energyHistory, this.dailyEnergy)
		},
		hasWeeklyLoadAlert() {
			return this.energyHistoryStatus === 'ready'
				&& shouldShowWeeklyAlert(this.energyHistory, this.dailyEnergy)
		},
		weeklyLoadTotal() {
			return getRecentEnergyTotal(this.energyHistory, 7)
		},
		weeklyLoadAlertLabel() {
			return t('tasks', 'High load: {total} points in 7 days', {
				total: formatEnergy(this.weeklyLoadTotal),
			})
		},
		weeklyTotalLabel() {
			return t('tasks', 'Weekly total: {total}/{target} points', {
				total: formatEnergy(this.weeklySummary.total),
				target: formatEnergy(this.weeklySummary.target),
			})
		},
		weeklyAverageLabel() {
			return t('tasks', 'Daily average: {average} points', {
				average: formatEnergy(this.weeklySummary.average),
			})
		},
		weeklyTrend() {
			if (!this.weeklySummary.hasPreviousWeek) {
				return ''
			}
			const trend = this.weeklySummary.trend
			const sign = trend > 0 ? '+' : ''
			return t('tasks', 'Compared to the previous week: {change} points', {
				change: `${sign}${formatEnergy(trend)}`,
			})
		},
		weeklyMessage() {
			return t('tasks', 'You stayed in the healthy range on {days} of {tracked} days', {
				days: this.weeklySummary.daysInBand,
				tracked: this.weeklySummary.trackedDays,
			})
		},
	},
	created() {
		this.newDailyEnergy = String(this.dailyEnergy)
	},
	methods: {
		t,
		n,

		...mapActions([
			'setSetting',
		]),

		dayLabel(date) {
			return date.format('ddd, D')
		},

		weekdayLabel(date) {
			return t('tasks', WEEKDAY_NAMES[date.day()])
		},

		formatDayValue(value) {
			return formatEnergy(value)
		},

		weeklyBarStyle(day) {
			const limit = Math.max(1, Number(this.dailyEnergy) || 15)
			const percent = Math.min(100, Math.max(0, day.consumed / limit * 100))
			return { height: `${percent}%` }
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

		fittingEnergy(task) {
			return t('tasks', '{energy} points', {
				energy: formatEnergy(getOpenEffectiveEnergy(task)),
			})
		},

		taskCount(count) {
			return n('tasks', '{count} task', '{count} tasks', count, { count })
		},

		dayEnergy(day) {
			return t('tasks', '{energy} points', { energy: formatEnergy(day.energy) })
		},

		taskScore(task) {
			return t('tasks', 'Duration {duration}/5, complexity {complexity}/5, total {energy}', {
				duration: task.energyTime,
				complexity: task.energyComplexity,
				energy: formatEnergy(task.energy),
			})
		},

		saveDailyEnergy() {
			const dailyEnergy = Math.max(1, parseInt(this.newDailyEnergy, 10) || 0)
			this.newDailyEnergy = String(dailyEnergy)
			this.setSetting({ type: 'dailyEnergy', value: dailyEnergy })
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-modal {
	padding: 20px;

	&__summary {
		display: flex;
		gap: 24px;
		margin-bottom: 12px;

		.summary__item {
			display: flex;
			flex-direction: column;
		}

		.summary__label {
			color: var(--color-text-lighter);
		}
	}

	&__warning {
		color: var(--color-error);
		font-weight: bold;
	}

	&__healthy {
		color: var(--color-text-lighter);
		margin-top: 0;
	}

	&__list {
		list-style: none;
		padding: 0;
		margin: 0 0 16px 0;
	}

	&__task {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 6px 0;
		border-bottom: 1px solid var(--color-border);

		.task__summary {
			flex-grow: 1;
			overflow: hidden;
			text-overflow: ellipsis;
		}

		.task__meta,
		.task__score {
			color: var(--color-text-lighter);
			white-space: nowrap;
		}
	}

	&__empty {
		color: var(--color-text-lighter);
		margin: 0 0 16px 0;
	}

	&__days {
		list-style: none;
		padding: 0;
		margin: 0 0 16px 0;
	}

	&__day {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 0;
		border-bottom: 1px solid var(--color-border);

		.day__name {
			flex-grow: 1;
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.day__overdue {
			padding: 0 6px;
			border-radius: var(--border-radius-pill);
			background-color: var(--color-error);
			color: var(--color-primary-text);
			font-size: 0.8em;
			white-space: nowrap;
		}

		.day__tasks {
			color: var(--color-text-lighter);
			white-space: nowrap;
		}

		.day__energy {
			white-space: nowrap;
		}

		&--over .day__energy {
			color: var(--color-error);
			font-weight: bold;
		}
	}

	&__weekly-alert {
		color: var(--color-warning, var(--color-error));
		font-weight: bold;
		margin-top: 0;
	}

	&__weekly {
		margin-bottom: 16px;

		.weekly {
			&__days {
				display: flex;
				align-items: flex-end;
				gap: 8px;
				margin-bottom: 12px;
			}

			&__day {
				flex: 1;
				display: flex;
				flex-direction: column;
				align-items: center;
				gap: 4px;
				min-width: 0;
			}

			&__bar-wrap {
				width: 100%;
				height: 60px;
				display: flex;
				align-items: flex-end;
				background-color: var(--color-background-dark);
				border-radius: var(--border-radius);
				overflow: hidden;
			}

			&__bar {
				width: 100%;
				background-color: var(--color-primary-element);
			}

			&__label,
			&__value {
				color: var(--color-text-lighter);
				font-size: 0.8em;
				white-space: nowrap;
			}

			&__label {
				line-height: 1.1;
				text-align: center;
				white-space: normal;
			}

			&__totals {
				font-weight: bold;
			}

			&__message,
			&__trend,
			&__average {
				color: var(--color-text-lighter);
				margin: 4px 0;
			}
		}

		.weekly__day--in-band .weekly__bar {
			background-color: var(--color-success);
		}

		.weekly__day--over .weekly__bar {
			background-color: var(--color-error);
		}
	}

	&__form {
		display: flex;
		align-items: flex-end;
		gap: 12px;
	}
}
</style>
