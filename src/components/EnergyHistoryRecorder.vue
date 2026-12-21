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
	<span class="energy-history-recorder" hidden />
</template>

<script>
import {
	hasWeeklyAlertBeenShown,
	markWeeklyAlertShown,
	recordEnergyDay,
	shouldShowWeeklyAlert,
	summarizeWeek,
} from '../utils/energyHistory.js'

import { emit } from '@nextcloud/event-bus'

import { mapGetters } from 'vuex'

const RECORD_THROTTLE_MS = 5000

export default {
	name: 'EnergyHistoryRecorder',
	data() {
		return {
			recordTimer: null,
		}
	},
	computed: {
		...mapGetters([
			'energyToday',
			'energyTodayTasks',
			'energyEnabled',
			'dailyEnergy',
		]),
	},
	watch: {
		energyToday() {
			this.scheduleRecord()
		},
		energyEnabled() {
			this.scheduleRecord()
		},
	},
	mounted() {
		this.scheduleRecord()
	},
	beforeUnmount() {
		if (this.recordTimer) {
			clearTimeout(this.recordTimer)
			this.recordTimer = null
		}
	},
	methods: {
		scheduleRecord() {
			if (!this.energyEnabled) {
				return
			}
			if (this.recordTimer) {
				clearTimeout(this.recordTimer)
			}
			this.recordTimer = setTimeout(() => {
				this.recordTimer = null
				this.recordNow()
			}, RECORD_THROTTLE_MS)
		},

		recordNow() {
			if (!this.energyEnabled) {
				return
			}
			const history = recordEnergyDay({
				consumed: Number(this.energyToday) || 0,
				completedCount: (this.energyTodayTasks || []).length,
			})
			if (!hasWeeklyAlertBeenShown() && shouldShowWeeklyAlert(history, this.dailyEnergy)) {
				markWeeklyAlertShown()
				const summary = summarizeWeek(history, this.dailyEnergy)
				emit('tasks:energy:weekly-load', { total: summary.total, limit: this.dailyEnergy })
			}
		},
	},
}
</script>
