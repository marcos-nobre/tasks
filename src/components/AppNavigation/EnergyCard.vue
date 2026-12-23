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
	<li class="energy-card reactive"
		:class="{ 'energy-card--over': overLimit }"
		role="button"
		tabindex="0"
		:aria-label="t('tasks', 'Open energy overview')"
		@click="modalOpen = true"
		@keydown.enter.prevent="modalOpen = true"
		@keydown.space.prevent="modalOpen = true">
		<div class="energy-card__header">
			<LightningBolt :size="20" />
			<span class="energy-card__title">{{ t('tasks', 'Energy today') }}</span>
			<span class="energy-card__value">{{ t('tasks', '{used}/{limit}', { used: formattedEnergyToday, limit: formattedDailyEnergy }) }}</span>
		</div>
		<NcProgressBar class="energy-card__bar"
			:value="consumedPercentage"
			:error="overLimit" />
		<div class="energy-card__forecast">
			{{ t('tasks', 'Planned: {planned}/{limit}', { planned: formattedEnergyPlannedToday, limit: formattedDailyEnergy }) }}
		</div>
		<div class="energy-card__band">
			{{ t('tasks', 'Healthy: {min}–{max}', healthyBandLabel) }}
		</div>
		<div v-if="weeklyAlert" class="energy-card__weekly-alert">
			{{ weeklyAlertLabel }}
		</div>
		<EnergyModal v-if="modalOpen" @close="modalOpen = false" />
	</li>
</template>

<script>
import NcProgressBar from '../NcProgressBar.vue'
import EnergyModal from './EnergyModal.vue'
import { formatEnergy, getHealthyBand } from '../../utils/energy.js'
import { getRecentEnergyTotal, shouldShowWeeklyAlert } from '../../utils/energyHistory.js'

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import LightningBolt from 'vue-material-design-icons/LightningBoltOutline.vue'

import { mapGetters } from 'vuex'

export default {
	name: 'EnergyCard',
	components: {
		EnergyModal,
		NcProgressBar,
		LightningBolt,
	},
	data() {
		return {
			modalOpen: false,
			weeklyAlert: null,
		}
	},
	computed: {
		...mapGetters([
			'energyToday',
			'energyPlannedToday',
			'energyHistory',
			'energyHistoryStatus',
			'dailyEnergy',
		]),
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
		consumedPercentage() {
			return Math.min(100, Math.round(this.energyToday / this.dailyEnergy * 100))
		},
		weeklyAlertLabel() {
			if (!this.weeklyAlert) {
				return ''
			}
			return t('tasks', 'High load: {total} points in 7 days', {
				total: formatEnergy(this.weeklyAlert.total),
			})
		},
	},
	watch: {
		dailyEnergy() {
			this.refreshWeeklyAlert()
		},
		energyHistory() {
			this.refreshWeeklyAlert()
		},
		energyHistoryStatus() {
			this.refreshWeeklyAlert()
		},
	},
	mounted() {
		subscribe('tasks:energy:weekly-load', this.onWeeklyLoad)
		this.refreshWeeklyAlert()
	},
	beforeUnmount() {
		unsubscribe('tasks:energy:weekly-load', this.onWeeklyLoad)
	},
	methods: {
		t,

		onWeeklyLoad({ total, limit }) {
			this.weeklyAlert = { total, limit }
		},

		refreshWeeklyAlert() {
			if (this.energyHistoryStatus !== 'ready') {
				this.weeklyAlert = null
				return
			}
			const history = this.energyHistory
			if (shouldShowWeeklyAlert(history, this.dailyEnergy)) {
				this.weeklyAlert = { total: getRecentEnergyTotal(history, 7), limit: this.dailyEnergy }
			} else {
				this.weeklyAlert = null
			}
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-card {
	display: block;
	padding: 8px 12px;
	margin: 4px 8px;
	border-radius: var(--border-radius-large);
	background-color: var(--color-background-hover);
	cursor: pointer;

	&:hover,
	&:focus {
		background-color: var(--color-background-darker);
	}

	&--over {
		.energy-card__value {
			color: var(--color-error);
			font-weight: bold;
		}
	}

	&__header {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	&__title {
		flex-grow: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	&__value {
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	&__bar {
		margin: 4px 0;
	}

	&__forecast,
	&__band {
		color: var(--color-text-lighter);
		font-size: 0.9em;
	}

	&__weekly-alert {
		color: var(--color-warning, var(--color-error));
		font-size: 0.9em;
		font-weight: bold;
	}
}
</style>
