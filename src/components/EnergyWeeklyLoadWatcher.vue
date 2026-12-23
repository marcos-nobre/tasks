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
	<span class="energy-weekly-load-watcher" hidden />
</template>

<script>
import {
	getRecentEnergyTotal,
	hasWeeklyAlertBeenShown,
	markWeeklyAlertShown,
	shouldShowWeeklyAlert,
} from '../utils/energyHistory.js'

import { emit } from '@nextcloud/event-bus'

import { mapGetters } from 'vuex'

export default {
	name: 'EnergyWeeklyLoadWatcher',
	computed: {
		...mapGetters([
			'energyEnabled',
			'energyHistory',
			'energyHistoryStatus',
			'dailyEnergy',
		]),
	},
	watch: {
		energyEnabled() {
			this.checkWeeklyLoad()
		},
		energyHistory() {
			this.checkWeeklyLoad()
		},
		energyHistoryStatus() {
			this.checkWeeklyLoad()
		},
		dailyEnergy() {
			this.checkWeeklyLoad()
		},
	},
	mounted() {
		this.checkWeeklyLoad()
	},
	methods: {
		checkWeeklyLoad() {
			if (!this.energyEnabled || this.energyHistoryStatus !== 'ready') {
				return
			}
			if (hasWeeklyAlertBeenShown()) {
				return
			}
			if (!shouldShowWeeklyAlert(this.energyHistory, this.dailyEnergy)) {
				return
			}
			markWeeklyAlertShown()
			const total = getRecentEnergyTotal(this.energyHistory, 7)
			emit('tasks:energy:weekly-load', { total, limit: this.dailyEnergy })
		},
	},
}
</script>
