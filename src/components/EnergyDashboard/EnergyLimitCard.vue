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
	<div class="energy-limit-card">
		<form class="energy-limit-card__form" @submit.prevent="save">
			<NcTextField v-model="newDailyEnergy"
				type="number"
				:label="t('tasks', 'Daily energy points')"
				:placeholder="t('tasks', 'Daily energy points')" />
			<NcButton type="submit" variant="primary">
				{{ t('tasks', 'Save') }}
			</NcButton>
		</form>
		<div v-if="hasSuggestion" class="energy-limit-card__suggestion">
			<span class="energy-limit-card__suggestion-icon" aria-hidden="true">
				<LightbulbOutline :size="18" />
			</span>
			<div class="energy-limit-card__suggestion-body">
				<p class="energy-limit-card__suggestion-label">
					{{ suggestionLabel }}
				</p>
				<p class="energy-limit-card__hint">
					{{ t('tasks', 'Suggestion based on the 75th percentile of the recorded daily consumption. It is only applied when you confirm.') }}
				</p>
				<NcButton v-if="canApply"
					variant="secondary"
					@click="$emit('applySuggestion', suggestion.suggestion)">
					{{ t('tasks', 'Use suggestion') }}
				</NcButton>
			</div>
		</div>
		<p v-else-if="suggestion" class="energy-limit-card__hint">
			{{ notEnoughDataLabel }}
		</p>
	</div>
</template>

<script>
import { translate as t } from '@nextcloud/l10n'
import NcButton from '@nextcloud/vue/components/NcButton'
import NcTextField from '@nextcloud/vue/components/NcTextField'

import LightbulbOutline from 'vue-material-design-icons/LightbulbOutline.vue'

import { formatEnergy } from '../../utils/energy.js'

export default {
	name: 'EnergyLimitCard',
	components: {
		LightbulbOutline,
		NcButton,
		NcTextField,
	},
	props: {
		dailyEnergy: {
			type: Number,
			default: 15,
		},
		suggestion: {
			type: Object,
			default: null,
		},
	},
	emits: ['save', 'applySuggestion'],
	data() {
		return {
			newDailyEnergy: String(this.dailyEnergy),
		}
	},
	computed: {
		hasSuggestion() {
			return !!this.suggestion && this.suggestion.suggestion !== null && this.suggestion.suggestion !== undefined
		},
		canApply() {
			return this.hasSuggestion && this.suggestion.suggestion !== this.dailyEnergy
		},
		suggestionLabel() {
			return t('tasks', 'Suggested daily limit: {limit} points (from {days} recorded days in the last {window} days)', {
				limit: formatEnergy(this.suggestion.suggestion),
				days: this.suggestion.sampleSize,
				window: this.suggestion.windowDays,
			})
		},
		notEnoughDataLabel() {
			return t('tasks', 'Not enough history to suggest a limit yet: {days} of {required} recorded days.', {
				days: this.suggestion.sampleSize,
				required: this.suggestion.requiredSampleSize,
			})
		},
	},
	watch: {
		dailyEnergy() {
			this.newDailyEnergy = String(this.dailyEnergy)
		},
	},
	methods: {
		t,
		save() {
			const dailyEnergy = Math.max(1, parseInt(this.newDailyEnergy, 10) || 0)
			this.newDailyEnergy = String(dailyEnergy)
			this.$emit('save', dailyEnergy)
		},
	},
}
</script>

<style lang="scss" scoped>
.energy-limit-card {
	display: flex;
	flex-direction: column;
	gap: 12px;

	&__form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 12px;

		:deep(.input-field) {
			margin-block-start: 0;
		}

		> :first-child {
			flex: 1 1 150px;
			min-width: 0;
		}
	}

	&__suggestion {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 12px;
		border-radius: 10px;
		background-color: var(--energy-primary-soft, var(--color-background-dark));
	}

	&__suggestion-icon {
		flex: 0 0 auto;
		display: inline-flex;
		margin-top: 1px;
		color: var(--energy-icon-color, var(--color-primary-element));
	}

	&__suggestion-body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		min-width: 0;
	}

	&__suggestion-label {
		margin: 0;
		font-size: 0.86rem;
		font-weight: 600;
		line-height: 1.35;
		color: var(--color-main-text);
	}

	&__hint {
		margin: 0;
		color: var(--energy-text-muted, var(--color-text-maxcontrast));
		font-size: 0.78rem;
		line-height: 1.35;
	}
}
</style>
