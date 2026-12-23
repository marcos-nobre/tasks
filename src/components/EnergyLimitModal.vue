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
	<NcModal v-if="open"
		size="small"
		:name="modalTitle"
		@close="open = false">
		<div class="energy-limit-modal">
			<LightningBolt :size="48" class="energy-limit-modal__icon" />
			<h3>{{ modalTitle }}</h3>
			<p>{{ modalMessage }}</p>
			<p class="energy-limit-modal__details">
				{{ modalDetails }}
			</p>
			<NcButton variant="primary" @click="open = false">
				{{ variant === 'reached' ? t('tasks', 'Got it') : t('tasks', 'OK') }}
			</NcButton>
		</div>
	</NcModal>
</template>

<script>
import {
	clearEnergyNotifiedToday,
	formatEnergy,
	getEnergyNotifiedDate,
	getEnergyTodayKey,
	markEnergyNotifiedToday,
} from '../utils/energy.js'

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcModal from '@nextcloud/vue/components/NcModal'

import LightningBolt from 'vue-material-design-icons/LightningBoltOutline.vue'

import { mapGetters } from 'vuex'

export default {
	name: 'EnergyLimitModal',
	components: {
		NcButton,
		NcModal,
		LightningBolt,
	},
	data() {
		return {
			open: false,
			variant: 'exceeded',
			total: 0,
			limit: 0,
		}
	},
	computed: {
		...mapGetters([
			'energyToday',
			'energyEnabled',
			'dailyEnergy',
		]),
		modalTitle() {
			return this.variant === 'reached'
				? t('tasks', 'Energy points reached')
				: t('tasks', 'Energy limit exceeded')
		},
		modalMessage() {
			if (this.variant === 'reached') {
				return t('tasks', 'You have reached your {limit} energy points for today. This is a limit designed for a productive and healthy routine — not a goal. Continuing now increases the risk of task overload and burnout.', {
					limit: formatEnergy(this.limit),
				})
			}
			return t('tasks', 'Today\'s energy limit has already been consumed.')
		},
		modalDetails() {
			if (this.variant === 'reached') {
				return t('tasks', '{total}/{limit} energy points used today', {
					total: formatEnergy(this.total),
					limit: formatEnergy(this.limit),
				})
			}
			return t('tasks', '{total}/{limit} energy points planned or consumed today', {
				total: formatEnergy(this.total),
				limit: formatEnergy(this.limit),
			})
		},
	},
	watch: {
		energyToday() {
			this.checkReached()
		},
		dailyEnergy() {
			this.checkReached()
		},
		energyEnabled() {
			this.checkReached()
		},
	},
	mounted() {
		subscribe('tasks:energy:limit-exceeded', this.onLimitExceeded)
	},
	beforeUnmount() {
		unsubscribe('tasks:energy:limit-exceeded', this.onLimitExceeded)
	},
	methods: {
		t,

		onLimitExceeded({ total, limit }) {
			if (this.open) {
				return
			}
			this.variant = 'exceeded'
			this.total = total
			this.limit = limit
			this.open = true
		},

		checkReached() {
			if (this.energyToday < this.dailyEnergy) {
				clearEnergyNotifiedToday()
				return
			}
			if (!this.energyEnabled || this.open) {
				return
			}
			if (getEnergyNotifiedDate() === getEnergyTodayKey()) {
				return
			}
			this.variant = 'reached'
			this.total = this.energyToday
			this.limit = this.dailyEnergy
			this.open = true
			markEnergyNotifiedToday()
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-limit-modal {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 8px;
	padding: 20px;
	text-align: center;

	&__icon {
		color: var(--color-warning, var(--color-primary-element));
	}

	&__details {
		color: var(--color-text-lighter);
		margin-bottom: 12px;
	}
}
</style>
