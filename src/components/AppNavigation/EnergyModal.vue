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
import { getEffectiveEnergy } from '../../utils/energyTree.js'

import { mapGetters, mapActions } from 'vuex'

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
				energy: formatEnergy(getEffectiveEnergy(task)),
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

	&__form {
		display: flex;
		align-items: flex-end;
		gap: 12px;
	}
}
</style>
